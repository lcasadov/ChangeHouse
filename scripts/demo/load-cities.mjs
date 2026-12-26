// Carga en bloque las viviendas en serie de `cities.mjs`: son miles, así que van directas a PostgreSQL en
// vez de pasar por la API, y comparten los ficheros de las fotos ya subidas. Solo para el entorno local.
import { normalizeMunicipality } from '../../services/api/dist/domain/search-preferences/search-preferences.js';
import { AddressCipher } from '../../services/api/dist/infrastructure/crypto/address-cipher.js';
import { PLACES, priceRangeOf, provincesOf } from './catalog.mjs';
import { idOf } from './cities.mjs';

const BATCH = 200;
const PARALLEL_ACCOUNTS = 20;
const CENTS = 100;
const PHOTOS_PER_HOME = 4;

const batches = (list, size) =>
  Array.from({ length: Math.ceil(list.length / size) }, (_, index) =>
    list.slice(index * size, (index + 1) * size),
  );

/** Las fotos publicadas de cada persona de prueba, en orden. */
async function photosByKey(sql, domain, keys) {
  const emails = keys.map((key) => `${key}@${domain}`);
  const rows = await sql`
    SELECT split_part(u.email::text, '@', 1) AS key, p.storage_path
    FROM home_photos p JOIN homes h ON h.id = p.home_id JOIN users u ON u.id = h.owner_id
    WHERE p.status = 'ready' AND u.email::text = ANY(${emails})
    ORDER BY u.email, p.position`;
  return Map.groupBy(rows, ({ key }) => key);
}

const point = (sql, { lat, lng }) => sql`ST_SetSRID(ST_MakePoint(${lng}, ${lat}), 4326)::geography`;

async function insertHome(sql, person, cipher) {
  const { key, home, provinceCode } = person;
  const place = PLACES.get(home.place);
  const publishedAt = new Date(person.publishedAt);
  const cents = home.euros * CENTS;
  await sql`
    INSERT INTO homes (id, owner_id, type, status, useful_m2, built_m2, bedrooms, bathrooms, floor,
      has_lift, garage, storage_room, features, year_built, value_min_cents, value_max_cents,
      is_primary_residence, exact_address, exact_location, approx_location, area_name, municipality,
      municipality_normalized, province_code, created_at, submitted_at, published_at)
    VALUES (${idOf('home', key)}, ${idOf('user', key)}, ${home.type}, 'published', ${home.usefulM2},
      ${home.builtM2}, ${home.bedrooms}, ${home.bathrooms}, ${home.floor ?? null}, ${home.hasLift},
      ${home.garage ?? false}, ${home.storageRoom ?? false}, ${sql.json(home.features)},
      ${home.yearBuilt}, ${cents}, ${cents}, true, ${cipher.encrypt(person.address)},
      ${point(sql, person.exact)}, ${point(sql, place.areaCenter)}, ${place.areaName},
      ${place.municipality}, ${normalizeMunicipality(place.municipality)}, ${provinceCode},
      ${publishedAt}, ${publishedAt}, ${publishedAt})`;
}

/** Filas que dependen de la persona o de su vivienda. */
const rowsOf = (person, photos, versions) => {
  const { key, photosFrom } = person;
  const [userId, homeId] = [idOf('user', key), idOf('home', key)];
  const price = priceRangeOf(person);
  const createdAt = new Date(person.publishedAt);
  return {
    consents: Object.entries(versions).map(([type, version]) => ({
      user_id: userId,
      type,
      version,
      accepted_at: createdAt,
    })),
    photos: photosFrom.map((from, index) => ({
      id: idOf(`photo-${index}`, key),
      home_id: homeId,
      status: 'ready',
      storage_path: photos.get(from)[index].storage_path,
      position: index + 1,
      created_at: createdAt,
    })),
    preferences: {
      id: idOf('search', key),
      user_id: userId,
      municipalities: [],
      municipalities_normalized: [],
      provinces: provincesOf(person),
      min_price_cents: price && price.min * CENTS,
      max_price_cents: price && price.max * CENTS,
    },
  };
};

/** Los que ya tienen usuario, por su email: pueden haberse dado de alta desde la app, con otro id. */
async function uidsByEmail(sql, emails) {
  const rows = await sql`
    SELECT email::text AS email, firebase_uid FROM users WHERE email::text = ANY(${emails})`;
  return new Map(rows.map((row) => [row.email, row.firebase_uid]));
}

async function insertPeople(sql, people, { photos, versions, cipher, emailOf, uids }) {
  const rows = people.map((person) => rowsOf(person, photos, versions));
  await sql.begin(async (tx) => {
    await tx`INSERT INTO users ${tx(
      people.map((person) => ({
        id: idOf('user', person.key),
        firebase_uid: uids.get(person.key),
        email: emailOf(person),
        display_name: person.name,
        created_at: new Date(person.publishedAt),
      })),
    )}`;
    await tx`INSERT INTO consents ${tx(rows.flatMap(({ consents }) => consents))}`;
    for (const person of people) await insertHome(tx, person, cipher);
    await tx`INSERT INTO home_photos ${tx(rows.flatMap((row) => row.photos))}`;
    for (const { preferences } of rows) await tx`INSERT INTO search_preferences ${tx(preferences)}`;
  });
}

/**
 * Crea las cuentas y viviendas que falten. `account(uid, email)` da de alta la cuenta en el emulador de
 * Auth y devuelve su uid: el pedido o, si el email ya tenía cuenta, el suyo. Quien ya está en
 * PostgreSQL se queda como esté, porque puede haber cambiado su casa o su búsqueda a mano; solo se
 * enlaza con su cuenta de Auth si es otra.
 */
export async function loadCities({ sql, people, domain, addressKey, versions, account, progress }) {
  const emailOf = ({ key }) => `${key}@${domain}`;
  const uids = new Map();
  for (const group of batches(people, PARALLEL_ACCOUNTS))
    await Promise.all(
      group.map(async (person) => {
        uids.set(person.key, await account(idOf('user', person.key), emailOf(person)));
      }),
    );

  const known = await uidsByEmail(sql, people.map(emailOf));
  for (const person of people) {
    const [email, uid] = [emailOf(person), uids.get(person.key)];
    if (known.has(email) && known.get(email) !== uid)
      await sql`UPDATE users SET firebase_uid = ${uid} WHERE email = ${email}`;
  }

  const missing = people.filter((person) => !known.has(emailOf(person)));
  const sources = [...new Set(missing.flatMap(({ photosFrom }) => photosFrom))];
  const photos = await photosByKey(sql, domain, sources);
  for (const key of sources)
    if ((photos.get(key)?.length ?? 0) < PHOTOS_PER_HOME)
      throw new Error(`Faltan fotos de la cuenta ${key}`);

  const cipher = AddressCipher.fromBase64(addressKey);
  let done = people.length - missing.length;
  progress(done);
  for (const group of batches(missing, BATCH)) {
    await insertPeople(sql, group, { photos, versions, cipher, emailOf, uids });
    done += group.length;
    progress(done);
  }
}
