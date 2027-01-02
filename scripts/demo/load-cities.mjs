// Carga en bloque las viviendas en serie de `cities.mjs`: son miles, así que van directas a PostgreSQL en
// vez de pasar por la API. En local comparten los ficheros de las fotos ya subidas; en la nube, cada una
// tiene los suyos.
import { normalizeMunicipality } from '../../services/api/dist/domain/search-preferences/search-preferences.js';
import { AddressCipher } from '../../services/api/dist/infrastructure/crypto/address-cipher.js';
import { PLACES, priceRangeOf, provincesOf } from './catalog.mjs';
import { idOf, photoPathOf } from './cities.mjs';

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

/** Las fotos de las que tiran esas viviendas; falla si alguna persona no las tiene todas. */
async function sharedPhotos(sql, domain, people) {
  const sources = [...new Set(people.flatMap(({ photosFrom }) => photosFrom))];
  const photos = await photosByKey(sql, domain, sources);
  for (const key of sources)
    if ((photos.get(key)?.length ?? 0) < PHOTOS_PER_HOME)
      throw new Error(`Faltan fotos de la cuenta ${key}`);
  return photos;
}

const point = (sql, { lat, lng }) => sql`ST_SetSRID(ST_MakePoint(${lng}, ${lat}), 4326)::geography`;

async function insertHome(sql, person, ownerId, cipher) {
  const { key, home, provinceCode } = person;
  const place = PLACES.get(home.place);
  const publishedAt = new Date(person.publishedAt);
  const cents = home.euros * CENTS;
  await sql`
    INSERT INTO homes (id, owner_id, type, status, useful_m2, built_m2, bedrooms, bathrooms, floor,
      has_lift, garage, storage_room, features, year_built, value_min_cents, value_max_cents,
      is_primary_residence, exact_address, exact_location, approx_location, area_name, municipality,
      municipality_normalized, province_code, created_at, submitted_at, published_at)
    VALUES (${idOf('home', key)}, ${ownerId}, ${home.type}, 'published', ${home.usefulM2},
      ${home.builtM2}, ${home.bedrooms}, ${home.bathrooms}, ${home.floor ?? null}, ${home.hasLift},
      ${home.garage ?? false}, ${home.storageRoom ?? false}, ${sql.json(home.features)},
      ${home.yearBuilt}, ${cents}, ${cents}, true, ${cipher.encrypt(person.address)},
      ${point(sql, person.exact)}, ${point(sql, place.areaCenter)}, ${place.areaName},
      ${place.municipality}, ${normalizeMunicipality(place.municipality)}, ${provinceCode},
      ${publishedAt}, ${publishedAt}, ${publishedAt})`;
}

/** Filas que dependen de la persona o de su vivienda. */
const rowsOf = (person, userId, photos, versions) => {
  const { key, photosFrom } = person;
  const homeId = idOf('home', key);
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
      storage_path: photos ? photos.get(from)[index].storage_path : photoPathOf(key, index),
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

/**
 * Los usuarios que ya existen, por su email. Si alguien se dio de alta desde la app, su id no es el
 * calculado; si eliminó la cuenta, el email ya no es el suyo pero el id sigue ahí.
 */
async function knownUsers(sql, people, emailOf) {
  const rows = await sql`
    SELECT u.id, u.email::text AS email, u.firebase_uid, u.deleted_at,
      EXISTS (SELECT 1 FROM homes h WHERE h.owner_id = u.id) AS has_home
    FROM users u
    WHERE u.email::text = ANY(${people.map(emailOf)})
      OR u.id = ANY(${people.map(({ key }) => idOf('user', key))}::uuid[])`;
  const byEmail = new Map(rows.map((row) => [row.email, row]));
  const byId = new Map(rows.map((row) => [row.id, row]));
  return new Map(
    people.map((person) => [
      person.key,
      byEmail.get(emailOf(person)) ?? byId.get(idOf('user', person.key)),
    ]),
  );
}

async function insertPeople(sql, people, { photos, versions, cipher, emailOf, uids, known }) {
  const ownerOf = ({ key }) => known.get(key)?.id ?? idOf('user', key);
  const isNew = ({ key }) => known.get(key) === undefined;
  const rows = people.map((person) => ({
    isNew: isNew(person),
    ...rowsOf(person, ownerOf(person), photos, versions),
  }));
  const users = people.filter(isNew).map((person) => ({
    id: ownerOf(person),
    firebase_uid: uids.get(person.key),
    email: emailOf(person),
    display_name: person.name,
    created_at: new Date(person.publishedAt),
  }));
  await sql.begin(async (tx) => {
    if (users.length > 0) {
      await tx`INSERT INTO users ${tx(users)}`;
      await tx`INSERT INTO consents ${tx(rows.filter((row) => row.isNew).flatMap(({ consents }) => consents))}`;
    }
    for (const person of people) await insertHome(tx, person, ownerOf(person), cipher);
    await tx`INSERT INTO home_photos ${tx(rows.flatMap((row) => row.photos))}`;
    // Si ya eligió qué busca, se respeta
    for (const { preferences } of rows)
      await tx`INSERT INTO search_preferences ${tx(preferences)} ON CONFLICT DO NOTHING`;
  });
}

/**
 * Crea las cuentas y viviendas que falten. `account(uid, email)` da de alta la cuenta en Firebase
 * Auth y devuelve su uid: el pedido o, si el email ya tenía cuenta, el suyo. Quien ya tiene
 * vivienda se queda como esté, porque puede haberla cambiado a mano, y quien eliminó su cuenta no
 * vuelve; a los demás se les enlaza con su cuenta de Auth y se les crea la vivienda. Con `ownPhotos`,
 * cada vivienda usa sus propios ficheros, ya publicados; sin él, los de las personas escritas a mano.
 */
export async function loadCities(options) {
  const { sql, people, ownPhotos, domain, addressKey, versions, account, progress } = options;
  const emailOf = ({ key }) => `${key}@${domain}`;
  const uids = new Map();
  for (const group of batches(people, PARALLEL_ACCOUNTS))
    await Promise.all(
      group.map(async (person) => {
        uids.set(person.key, await account(idOf('user', person.key), emailOf(person)));
      }),
    );

  const known = await knownUsers(sql, people, emailOf);
  for (const { key } of people) {
    const user = known.get(key);
    if (user && user.deleted_at === null && user.firebase_uid !== uids.get(key))
      await sql`UPDATE users SET firebase_uid = ${uids.get(key)} WHERE id = ${user.id}`;
  }

  const missing = people.filter(({ key }) => {
    const user = known.get(key);
    return user === undefined || (user.deleted_at === null && !user.has_home);
  });
  const photos = ownPhotos ? undefined : await sharedPhotos(sql, domain, missing);

  const cipher = AddressCipher.fromBase64(addressKey);
  let done = people.length - missing.length;
  progress(done);
  for (const group of batches(missing, BATCH)) {
    await insertPeople(sql, group, { photos, versions, cipher, emailOf, uids, known });
    done += group.length;
    progress(done);
  }
}
