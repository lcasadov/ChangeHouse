// Juego de datos para probar la app a mano: al menos 40 personas en cada una
// de cuatro comunidades (Madrid, Cataluña, Comunitat Valenciana y Andalucía) con su vivienda publicada y
// fotos reales, permutas ya formadas y un administrador. Quién es quién, en `demo/catalog.mjs`.
//
// Requisitos: `pnpm infra:up`, `pnpm db:migrate`, `pnpm emulators` y `pnpm dev` (la API en 8080), y la
// primera vez conexión a internet: las fotos se descargan de Pexels a `.demo-photos/`.
// Uso: pnpm seed:demo
//
// Pasa por la API real: alta en el emulador de Auth, perfil, vivienda, subida de fotos con URL firmada
// (fake-gcs), publicación, «me gusta», chats y confirmaciones. Se puede repetir: lo que ya existe se
// conserva y solo se completa lo que falta. A las viviendas de una versión anterior, con dibujos en vez
// de fotos, les cambia los datos y las imágenes.
//
// Al final completa cada ciudad hasta 40 viviendas (`demo/cities.mjs`), en bloque y sin pasar por la API.
//
// En un proyecto de Google Cloud (`infra/gcp/seed-demo.sh`) todas las viviendas van en bloque: allí la API
// resuelve las direcciones con Google y no conoce los lugares de prueba.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { setTimeout } from 'node:timers/promises';

const log = (text) =>
  process.stdout.write(`${text}
`);
const fail = (text) =>
  process.stderr.write(`${text}
`);

import postgres from 'postgres';

import {
  COMMUNITIES,
  EXCHANGES,
  FREE_PEOPLE,
  isDrawing,
  likesOf,
  PEOPLE,
  PLACES,
  priceRangeOf,
  provincesOf,
} from './demo/catalog.mjs';
import { asBulk, CITY_PEOPLE, HOMES_PER_CITY } from './demo/cities.mjs';
import { publishPhotos } from './demo/cloud-photos.mjs';
import { loadCities } from './demo/load-cities.mjs';
import { targetOf } from './demo/target.mjs';
import { photoJpeg } from './media/pexels.mjs';

const ROOT = new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const { PRIVACY_VERSION, TERMS_VERSION } = await import(
  new URL('../packages/shared/dist/index.js', import.meta.url).href
);

function readEnv(file) {
  try {
    return Object.fromEntries(
      readFileSync(file, 'utf8')
        .split(/\r?\n/)
        .filter((line) => /^[A-Z_]+=/.test(line))
        .map((line) => [line.slice(0, line.indexOf('=')), line.slice(line.indexOf('=') + 1)]),
    );
  } catch {
    return {};
  }
}

const apiEnv = readEnv(join(ROOT, 'services/api/.env'));
const target = targetOf(process.env, apiEnv);
const { api: API, auth: AUTH, databaseUrl: DATABASE_URL } = target;
const ACCOUNTS = `${AUTH}/projects/${target.project}/accounts`;
const DOMAIN = 'demo.changehouse.test';

const PHOTO_WIDTH = 1600;
const CHAT_ATTEMPTS = 20;
const CHAT_WAIT_MS = 500;

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

async function send(url, method, headers, body) {
  const response = await fetch(url, {
    method,
    headers: {
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
      ...headers,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await response.text();
  if (!response.ok)
    throw new HttpError(response.status, `${method} ${url} -> ${response.status}: ${text}`);
  return text ? JSON.parse(text) : undefined;
}

const api = (person, method, path, body) =>
  send(`${API}${path}`, method, { authorization: `Bearer ${person.idToken}` }, body);

const keyOfEmail = (email) => email.split('@')[0];

/** Cuenta con el email ya verificado, por la API administrativa. Si ya existe, no cambia nada. */
async function createAccount(email, localId) {
  try {
    await send(ACCOUNTS, 'POST', target.adminHeaders, {
      ...(localId && { localId }),
      email,
      password: target.passwordOf(keyOfEmail(email)),
      emailVerified: true,
    });
    return true;
  } catch (error) {
    if (!(error instanceof HttpError && /DUPLICATE_LOCAL_ID|EMAIL_EXISTS/.test(error.message)))
      throw error;
    return false;
  }
}

/** Cuenta de Auth y sesión iniciada. Usa el token del inicio de sesión, no el del alta (#386). */
async function account(email) {
  await createAccount(email);
  const session = await send(
    `${AUTH}/accounts:signInWithPassword?key=${target.apiKey}`,
    'POST',
    {},
    { email, password: target.passwordOf(keyOfEmail(email)), returnSecureToken: true },
  );
  return { uid: session.localId, idToken: session.idToken };
}

/**
 * Si los emuladores se reiniciaron sin sus datos, el usuario sigue en PostgreSQL con el uid de una
 * cuenta de Auth que ya no existe: se enlaza con la cuenta nueva (solo en local).
 */
async function relink(email, uid) {
  const sql = postgres(DATABASE_URL, { max: 1, onnotice: () => undefined });
  try {
    await sql`UPDATE users SET firebase_uid = ${uid} WHERE email = ${email}`;
  } finally {
    await sql.end();
  }
}

async function register(key, displayName) {
  const email = `${key}@${DOMAIN}`;
  const { uid, idToken } = await account(email);
  const person = { email, displayName, idToken };
  const profile = {
    displayName,
    acceptedTermsVersion: TERMS_VERSION,
    acceptedPrivacyVersion: PRIVACY_VERSION,
  };
  try {
    await api(person, 'PUT', '/me', profile);
  } catch (error) {
    if (!(error instanceof HttpError && error.message.includes('EMAIL_ALREADY_REGISTERED')))
      throw error;
    await relink(email, uid);
    await api(person, 'PUT', '/me', profile);
  }
  return person;
}

async function uploadPhoto(person, homeId, photoId) {
  const upload = await api(person, 'POST', `/homes/${homeId}/photos`, {
    contentType: 'image/jpeg',
  });
  const response = await fetch(upload.uploadUrl, {
    method: 'PUT',
    // El rango de tamaño va firmado en la URL: sin esta cabecera Cloud Storage rechaza la subida
    headers: { 'content-type': 'image/jpeg', 'x-goog-content-length-range': '0,26214400' },
    body: await photoJpeg(photoId, PHOTO_WIDTH),
  });
  if (!response.ok)
    throw new Error(`La subida de la foto falló: ${response.status} ${await response.text()}`);
  await api(person, 'POST', `/homes/${homeId}/photos/${upload.photoId}/complete`);
}

/** Sube las fotos en orden, a partir de las que ya tiene la vivienda. */
async function uploadPhotos(person, homeId, photos) {
  for (const photoId of photos) await uploadPhoto(person, homeId, photoId);
}

/** Los datos de la vivienda tal como los pide la API. */
function homeInput({ euros, place, ...details }) {
  const address = PLACES.get(place);
  if (!address) throw new Error(`Lugar de prueba desconocido: ${place}. Ejecuta antes pnpm build.`);
  return {
    ...details,
    address: { placeId: place, formatted: address.formatted },
    garage: details.garage ?? false,
    storageRoom: details.storageRoom ?? false,
    isPrimaryResidence: true,
    valueMinCents: euros * 100,
    valueMaxCents: euros * 100,
  };
}

/** Lleva dibujos de una versión anterior. Si está en una operación, ya no se puede cambiar. */
const isOutdated = (home) =>
  (home.photos ?? []).some(isDrawing) && ['published', 'paused'].includes(home.status);

/** Le faltan características que el catálogo ha añadido después de crearla. */
const lacksFeatures = (home, config) =>
  Object.entries(config.home.features).some(([key, value]) => home.features[key] !== value) &&
  ['published', 'paused'].includes(home.status);

/** Primero suben las fotos nuevas: una vivienda publicada no puede quedarse con menos de tres. */
async function renewHome(person, home, config) {
  const old = home.photos.filter(isDrawing);
  await uploadPhotos(person, home.id, config.photos);
  for (const { id } of old) await api(person, 'DELETE', `/homes/${home.id}/photos/${id}`);
  return api(person, 'PATCH', `/homes/${home.id}`, homeInput(config.home));
}

/** La vivienda de la persona, publicada. Si ya tiene una, la reutiliza y solo completa lo que falta. */
async function publishedHome(person, admin, config) {
  const [existing] = await api(person, 'GET', '/me/homes');
  let home = existing ?? (await api(person, 'POST', '/homes', homeInput(config.home)));
  if (isOutdated(home)) home = await renewHome(person, home, config);
  if (lacksFeatures(home, config)) {
    home = await api(person, 'PATCH', `/homes/${home.id}`, { features: config.home.features });
  }
  if (home.status === 'draft') {
    await uploadPhotos(person, home.id, config.photos.slice((home.photos ?? []).length));
    home = await api(person, 'POST', `/homes/${home.id}/submit`);
  }
  if (home.status === 'in_review') {
    await api(admin, 'POST', `/admin/homes/${home.id}/moderation`, { decision: 'approve' });
  }
  return home.id;
}

async function grantAdmin(email) {
  const sql = postgres(DATABASE_URL, { max: 1, onnotice: () => undefined });
  try {
    const rows =
      await sql`UPDATE users SET assigned_role = 'admin' WHERE email = ${email} RETURNING id`;
    if (rows.length !== 1) throw new Error(`No existe la cuenta ${email}`);
  } finally {
    await sql.end();
  }
}

/** El match que forma el «me gusta», si lo hay. */
async function like(person, fromHomeId, targetHomeId) {
  try {
    const { match } = await api(person, 'POST', '/me/likes', { fromHomeId, targetHomeId });
    return match ?? undefined;
  } catch (error) {
    // Ya dado en una ejecución anterior, o una de las dos viviendas ya no está publicada
    if (error instanceof HttpError && [404, 409].includes(error.status)) return undefined;
    throw error;
  }
}

/** El chat se crea poco después del match: se reintenta mientras no esté listo. */
async function sendMessage(person, matchId, text) {
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await api(person, 'POST', `/matches/${matchId}/messages`, { text });
    } catch (error) {
      const waiting = error instanceof HttpError && error.message.includes('CHAT_NOT_READY');
      if (!waiting || attempt === CHAT_ATTEMPTS) throw error;
      await setTimeout(CHAT_WAIT_MS);
    }
  }
}

/** Mensajes y confirmaciones de una permuta recién formada. */
async function startExchange(people, matchId, { messages, confirmedBy = [] }) {
  for (const [key, text] of messages) await sendMessage(people[key].person, matchId, text);
  for (const key of confirmedBy)
    await api(people[key].person, 'POST', `/matches/${matchId}/confirm`);
}

try {
  await fetch(`${API}/me`);
} catch {
  fail(`La API no responde en ${API}. Arranca antes pnpm infra:up, pnpm emulators y pnpm dev.`);
  process.exit(1);
}

const adminEmail = `admin@${DOMAIN}`;
let admin = await register('admin', 'Admin de prueba');
await grantAdmin(adminEmail);
// El rol se lee de la base de datos en cada petición, pero se renueva la sesión por si acaso
admin = { ...admin, idToken: (await account(adminEmail)).idToken };

/** Cuenta con el uid pedido. Devuelve el que tiene: si el email ya tenía cuenta, el de esa. */
async function accountWithUid(localId, email) {
  if (await createAccount(email, localId)) return localId;
  const { users = [] } = await send(`${ACCOUNTS}:lookup`, 'POST', target.adminHeaders, {
    email: [email],
  });
  if (users.length !== 1) throw new Error(`La cuenta ${email} no tiene el uid esperado`);
  return users[0].localId;
}

/** Carga en bloque. Con `ownPhotos`, cada vivienda usa sus propios ficheros, ya publicados. */
async function load(list, { ownPhotos }) {
  const sql = postgres(DATABASE_URL, { max: 1, onnotice: () => undefined });
  try {
    await loadCities({
      sql,
      people: list,
      ownPhotos,
      domain: DOMAIN,
      addressKey: target.addressKey,
      versions: { terms: TERMS_VERSION, privacy: PRIVACY_VERSION },
      account: accountWithUid,
      progress: (done) => log(`  ${done} de ${list.length} viviendas en bloque`),
    });
  } finally {
    await sql.end();
  }
}

const people = {};

/** En local, cada persona publica su vivienda por la API. */
async function publishThroughApi() {
  for (const config of PEOPLE) {
    const person = await register(config.key, config.name);
    const homeId = await publishedHome(person, admin, config);
    const price = priceRangeOf(config);
    await api(person, 'PUT', '/me/search-preferences', {
      provinces: provincesOf(config),
      filters: {},
      ...(price && { minPriceCents: price.min * 100, maxPriceCents: price.max * 100 }),
    });
    people[config.key] = { person, homeId };
    log(`✓ ${config.name} (${config.community}): ${config.home.type} publicado`);
  }
}

/** En la nube, en bloque; solo inician sesión quienes dan algún «me gusta» o están en una permuta. */
async function publishInBulk() {
  const all = [...PEOPLE.map(asBulk), ...CITY_PEOPLE];
  await publishPhotos(all, {
    bucket: target.publicBucket,
    accessToken: target.accessToken,
    width: PHOTO_WIDTH,
  });
  log('✓ Fotos publicadas');
  await load(all, { ownPhotos: true });
  const active = new Set(likesOf().flatMap(({ from, to }) => [from, to]));
  for (const { key, name } of PEOPLE.filter((person) => active.has(person.key))) {
    const person = await register(key, name);
    // La que tenga: si la dio de alta desde la app, su identificador no es el calculado
    const [home] = await api(person, 'GET', '/me/homes');
    if (!home) throw new Error(`La cuenta ${key} no tiene vivienda`);
    people[key] = { person, homeId: home.id };
  }
}

await (target.cloud ? publishInBulk() : publishThroughApi());

let matches = 0;
for (const { from, to, exchange } of likesOf()) {
  const match = await like(people[from].person, people[from].homeId, people[to].homeId);
  if (match && exchange) {
    await startExchange(people, match.id, exchange);
    matches += 1;
  }
}
log(`✓ ${matches} permutas nuevas de ${EXCHANGES.length} preparadas`);

if (!target.cloud) await load(CITY_PEOPLE, { ownPhotos: false });
log(`✓ ${HOMES_PER_CITY} viviendas en cada ciudad`);

const inCommunity = (list, name) =>
  list
    .filter(({ community }) => community === name)
    .map(({ key }) => key)
    .join(', ');
const byCommunity = (list) =>
  Object.keys(COMMUNITIES)
    .map((name) => `    ${name}: ${inCommunity(list, name)}`)
    .join('\n');
log(`
Listo. Entra con <nombre>@${DOMAIN} y la contraseña ${target.cloud ? 'de Secret Manager (demo-password; la de admin, demo-admin-password)' : target.passwordOf()}

  Administrador: admin  (pestaña «Administración»)
  Tu cuenta:     yo
  Ya te han dado «me gusta»:
${byCommunity(PEOPLE.filter(({ likesYou }) => likesYou))}
  Sin ningún «me gusta», para que los des tú:
${byCommunity(FREE_PEOPLE)}
  Por ciudad: el municipio sin espacios ni tildes y un número (gandia1, gandia2…)
  Escritas a mano y en serie:
${byCommunity(PEOPLE)}
`);
