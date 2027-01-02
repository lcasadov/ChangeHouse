// Viviendas de prueba en serie: las que faltan para que cada ciudad de `catalog.mjs` tenga 40. Usan las
// fotos ya subidas de las personas escritas a mano y no tienen ningún «me gusta».
import { createHash } from 'node:crypto';

import {
  COMMUNITIES,
  communityOf,
  FIRST_PEOPLE,
  home,
  keyOf,
  MORE_NAMES,
  PEOPLE,
  PLACES,
  TEMPLATES,
  withComforts,
} from './catalog.mjs';

export const HOMES_PER_CITY = 40;

/** Provincia y municipio: hay municipios con el mismo nombre en dos provincias. */
export const cityOf = ({ provinceCode, home: { place } }) =>
  `${provinceCode} ${PLACES.get(place).municipality}`;

const HASH_DIGITS = { time: 12, a: 15, b: 18, end: 30 };

/** Identificador fijo de una fila, con forma de UUID: al repetir la carga, la fila ya existe. */
export function idOf(kind, key) {
  const hex = createHash('sha256').update(`${kind}:${key}`).digest('hex');
  const { time, a, b, end } = HASH_DIGITS;
  return `${hex.slice(0, 8)}-${hex.slice(8, time)}-7${hex.slice(time, a)}-8${hex.slice(a, b)}-${hex.slice(b, end)}`;
}

const SURNAMES =
  'García Martín Ruiz Serra Navarro Molina Vidal Ortega Ferrer Castro Soler Prieto Reyes'.split(
    ' ',
  );
const PRICE_STEP = 9_000;
const PRICE_STEPS = 11;
const SIZE_STEP = 3;
const SIZE_STEPS = 7;
const FIRST_YEAR = 1958;
const YEAR_STEP = 4;
const YEAR_STEPS = 16;
/** Uno de cada cuatro dueños busca en las cuatro comunidades y a cualquier precio. */
const OPEN_EVERY = 4;
/** Números de portal que no usa ninguna dirección escrita a mano. */
const FIRST_NUMBER = 301;

/** Entre 100 y 300 metros del centro de la zona, en todas direcciones. */
const GOLDEN_ANGLE = 2.4;
const MIN_DEGREES = 0.0009;
const DEGREES_STEP = 0.0003;
const DISTANCES = 6;
const DECIMALS = 5;
const round = (degrees) => Number(degrees.toFixed(DECIMALS));
const around = ({ lat, lng }, order) => {
  const distance = MIN_DEGREES + (order % DISTANCES) * DEGREES_STEP;
  const angle = order * GOLDEN_ANGLE;
  return {
    lat: round(lat + distance * Math.sin(angle)),
    lng: round(lng + distance * Math.cos(angle)),
  };
};

/** Anteriores a las escritas a mano, que siguen saliendo primero. */
const LAST_PUBLISHED_AT = Date.parse('2026-12-20T12:00:00Z');
const MINUTE_MS = 60_000;

/** De quién es cada foto: la fachada, de una vivienda del mismo tipo; el interior, de tres distintas. */
const photosFrom = (type, index) => {
  const sameType = FIRST_PEOPLE.filter((person) => person.home.type === type);
  const shift = Math.floor(index / FIRST_PEOPLE.length);
  const at = (position) => FIRST_PEOPLE[position % FIRST_PEOPLE.length].key;
  return [
    sameType[Math.floor(index / TEMPLATES.length) % sameType.length].key,
    at(index + 5),
    at(index * 5 + 11 + shift),
    at(index * 7 + 17 + shift * 2),
  ];
};

const wantsOf = (community, order) => {
  const others = Object.keys(COMMUNITIES).filter((name) => name !== community);
  return order % OPEN_EVERY === 0
    ? [community, ...others]
    : [community, others[order % others.length]];
};

const cities = [...Map.groupBy(PEOPLE, cityOf).values()];

const cityPeople = cities.flatMap((people, cityIndex) => {
  const places = people.map((person) => PLACES.get(person.home.place));
  const { provinceCode } = people[0];
  const community = communityOf(places[0]);
  const names = MORE_NAMES[community].split(' ');
  return Array.from({ length: HOMES_PER_CITY - people.length }, (_, order) => {
    // Cada ciudad empieza por otra combinación, para que no se parezcan entre sí
    const index = cityIndex * TEMPLATES.length + order;
    const place = places[order % places.length];
    const { type, euros, size, base, extra } = TEMPLATES[order % TEMPLATES.length];
    const [usefulM2, ...rooms] = size;
    return {
      key: `${keyOf(place.municipality).replaceAll(/[^a-z]/g, '')}${order + 1}`,
      name: `${names[index % names.length]} ${SURNAMES[index % SURNAMES.length]}`,
      community,
      provinceCode,
      wants: wantsOf(community, order),
      anyPrice: order % OPEN_EVERY === 0,
      home: home(
        type,
        place.placeId.replace('fixture-', ''),
        euros + (index % PRICE_STEPS) * PRICE_STEP,
        [usefulM2 + (index % SIZE_STEPS) * SIZE_STEP, ...rooms],
        FIRST_YEAR + (index % YEAR_STEPS) * YEAR_STEP,
        base,
        extra,
      ),
      address: place.formatted.replace(/, \d+,/, `, ${FIRST_NUMBER + order},`),
      exact: around(place.areaCenter, order),
      photosFrom: photosFrom(type, index),
      publishedAt: LAST_PUBLISHED_AT - (order * cities.length + cityIndex) * MINUTE_MS,
    };
  });
});

export const CITY_PEOPLE = Object.freeze(cityPeople.map(withComforts));

/** Una persona escrita a mano con lo que necesita la carga en bloque: sus propias fotos y su dirección. */
export function asBulk(person, order) {
  const place = PLACES.get(person.home.place);
  return {
    ...person,
    address: place.formatted,
    exact: place.exact,
    photosFrom: person.photos.map(() => person.key),
    publishedAt: LAST_PUBLISHED_AT + (PEOPLE.length - order) * MINUTE_MS,
  };
}

/** Dónde va la foto de una vivienda cargada en bloque: la misma ruta que le daría la API. */
export const photoPathOf = (key, index) =>
  `homes/${idOf('home', key)}/${idOf(`photo-${index}`, key)}.webp`;

const PHOTOS = new Map(PEOPLE.map(({ key, photos }) => [key, photos]));

/** Cada foto de cada vivienda: la imagen de Pexels y el fichero propio en que se publica. */
export const photoFilesOf = (people) =>
  people.flatMap(({ key, photosFrom }) =>
    photosFrom.map((from, index) => ({
      photoId: PHOTOS.get(from)[index],
      path: photoPathOf(key, index),
    })),
  );
