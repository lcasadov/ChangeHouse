// Viviendas de prueba en serie: 40 en cada ciudad (`pnpm seed:demo`).
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { validateHomeInput } from '../packages/shared/dist/index.js';
import { COMMUNITIES, PEOPLE, PLACES, priceRangeOf } from './demo/catalog.mjs';
import { asBulk, CITY_PEOPLE, cityOf, HOMES_PER_CITY, idOf, photoFilesOf } from './demo/cities.mjs';

const byCity = (people) => Map.groupBy(people, cityOf);
const unique = (values) => new Set(values).size;
const METERS_PER_DEGREE = 111_000;

test('cada ciudad de los datos de prueba llega a 40 viviendas', () => {
  const cities = byCity([...PEOPLE, ...CITY_PEOPLE]);
  assert.equal(HOMES_PER_CITY, 40);
  assert.deepEqual(new Set(cities.keys()), new Set(byCity(PEOPLE).keys()));
  for (const [city, people] of cities) assert.equal(people.length, 40, city);
});

test('ninguna repite cuenta, identificador ni dirección, tampoco con las que ya había', () => {
  const all = [...PEOPLE, ...CITY_PEOPLE];
  assert.equal(unique(all.map(({ key }) => key)), all.length);
  assert.ok(CITY_PEOPLE.every(({ key }) => /^[a-z]+\d+$/.test(key)));
  assert.equal(unique(CITY_PEOPLE.map(({ key }) => idOf('home', key))), CITY_PEOPLE.length);
  const addresses = [
    ...PEOPLE.map(({ home }) => PLACES.get(home.place).formatted),
    ...CITY_PEOPLE.map(({ address }) => address),
  ];
  assert.equal(unique(addresses), all.length);
});

test('el identificador es un UUID y siempre el mismo, para no duplicar al repetir', () => {
  assert.match(
    idOf('home', 'gandia1'),
    /^[\da-f]{8}-[\da-f]{4}-7[\da-f]{3}-8[\da-f]{3}-[\da-f]{12}$/,
  );
  assert.equal(idOf('home', 'gandia1'), idOf('home', 'gandia1'));
  assert.notEqual(idOf('home', 'gandia1'), idOf('user', 'gandia1'));
});

test('cada una está en su ciudad, a menos de 500 metros del centro de su zona', () => {
  for (const { key, community, provinceCode, home, address, exact } of CITY_PEOPLE) {
    const { municipality, areaCenter } = PLACES.get(home.place);
    assert.ok(address.includes(municipality), key);
    assert.ok(COMMUNITIES[community].includes(provinceCode), key);
    const meters =
      Math.hypot(exact.lat - areaCenter.lat, exact.lng - areaCenter.lng) * METERS_PER_DEGREE;
    assert.ok(meters > 0 && meters < 500, `${key}: ${meters}`);
  }
});

test('cada ciudad tiene todos los tipos de vivienda, precios variados y datos válidos', () => {
  for (const [city, people] of byCity(CITY_PEOPLE)) {
    assert.ok(unique(people.map(({ home }) => home.type)) >= 7, city);
    assert.ok(unique(people.map(({ home }) => home.euros)) >= 10, city);
  }
  for (const { key, home } of CITY_PEOPLE) {
    const input = {
      type: home.type,
      address: { placeId: 'x', formatted: 'x' },
      features: home.features,
    };
    assert.ok(validateHomeInput(input).success, key);
  }
});

test('las fotos salen de otras viviendas de prueba y no se repite combinación en una ciudad', () => {
  const keys = new Set(PEOPLE.map(({ key }) => key));
  for (const [city, people] of byCity(CITY_PEOPLE)) {
    assert.ok(
      people.every(
        ({ photosFrom }) => photosFrom.length === 4 && photosFrom.every((k) => keys.has(k)),
      ),
      city,
    );
    assert.equal(unique(people.map(({ photosFrom }) => photosFrom.join())), people.length, city);
  }
});

test('la fachada es la de una vivienda del mismo tipo', () => {
  const typeOf = new Map(PEOPLE.map(({ key, home }) => [key, home.type]));
  for (const { key, home, photosFrom } of CITY_PEOPLE)
    assert.equal(typeOf.get(photosFrom[0]), home.type, key);
});

test('en cada ciudad hay al menos cinco dueños que aceptan cualquier precio y zona', () => {
  for (const [city, people] of byCity(CITY_PEOPLE)) {
    const open = people.filter((person) => priceRangeOf(person) === null);
    assert.ok(open.length >= 5, `${city}: ${open.length}`);
    assert.ok(open.every(({ wants }) => wants.length === Object.keys(COMMUNITIES).length));
  }
});

test('las ciudades se alternan por fecha: en la lista no salen 40 seguidas de la misma', () => {
  const newest = CITY_PEOPLE.toSorted((a, b) => b.publishedAt - a.publishedAt).slice(0, 40);
  assert.ok(byCity(newest).size >= 35);
});

test('en bloque, las personas escritas a mano conservan sus fotos y su dirección y salen primero', () => {
  const bulk = PEOPLE.map(asBulk);
  const newest = Math.max(...CITY_PEOPLE.map(({ publishedAt }) => publishedAt));
  for (const [index, person] of bulk.entries()) {
    assert.deepEqual(person.photosFrom, [person.key, person.key, person.key, person.key]);
    assert.equal(person.address, PLACES.get(PEOPLE[index].home.place).formatted);
    assert.ok(person.publishedAt > newest);
  }
  assert.equal(unique(bulk.map(({ publishedAt }) => publishedAt)), bulk.length);
});

test('en la nube, ninguna vivienda comparte ficheros de fotos: borrar una no afecta a las demás', () => {
  const people = [...PEOPLE.map(asBulk), ...CITY_PEOPLE];
  const files = photoFilesOf(people);
  assert.equal(files.length, people.length * 4);
  assert.equal(unique(files.map(({ path }) => path)), files.length);
  assert.ok(files.every(({ path }) => /^homes\/[0-9a-f-]{36}\/[0-9a-f-]{36}\.webp$/.test(path)));
  // Las mismas imágenes que en local, aunque cada una en su fichero
  assert.deepEqual(
    new Set(files.map(({ photoId }) => photoId)),
    new Set(PEOPLE.flatMap(({ photos }) => photos)),
  );
});
