// Catálogo de los datos de prueba (`pnpm seed:demo`): personas, viviendas, fotos y permutas.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { HEATING_ENERGIES, validateHomeInput } from '../packages/shared/dist/index.js';
import {
  COMMUNITIES,
  compatible,
  EXCHANGES,
  FREE_PEOPLE,
  isDrawing,
  LIKES_PER_DAY,
  likesOf,
  PEOPLE,
  priceRangeOf,
  provincesOf,
} from './demo/catalog.mjs';
import { photoUrl } from './media/pexels.mjs';

const person = (key) => PEOPLE.find((candidate) => candidate.key === key);

const inputOf = ({ home: { type, features } }) => ({
  type,
  address: { placeId: 'x', formatted: 'x' },
  features,
});

const inCommunity = (name) => PEOPLE.filter((p) => p.community === name);

test('hay al menos 40 viviendas en cada una de las 4 comunidades, sin repetir cuenta ni dirección', () => {
  assert.deepEqual(Object.keys(COMMUNITIES), [
    'Comunidad de Madrid',
    'Cataluña',
    'Comunitat Valenciana',
    'Andalucía',
  ]);
  for (const name of Object.keys(COMMUNITIES))
    assert.ok(inCommunity(name).length >= 40, `${name}: ${inCommunity(name).length}`);
  assert.equal(new Set(PEOPLE.map((p) => p.key)).size, PEOPLE.length);
  assert.equal(new Set(PEOPLE.map((p) => p.home.place)).size, PEOPLE.length);
  assert.ok(PEOPLE.every((p) => /^[a-z]+$/.test(p.key)));
});

test('las viviendas de una comunidad se reparten entre sus provincias, con varias en cada una', () => {
  const count = (code) => PEOPLE.filter((p) => p.provinceCode === code).length;
  for (const code of ['28', '08', '17', '25', '43', '03', '12', '46', '29', '41', '18', '11', '14'])
    assert.ok(count(code) >= 4, `${code}: ${count(code)}`);
});

test('cada vivienda está en una provincia de su comunidad', () => {
  for (const p of PEOPLE) assert.ok(COMMUNITIES[p.community].includes(p.provinceCode), p.key);
});

test('cada vivienda tiene cuatro fotos distintas y ninguna combinación se repite', () => {
  assert.ok(PEOPLE.every((p) => p.photos.length === 4 && new Set(p.photos).size === 4));
  assert.equal(new Set(PEOPLE.map((p) => p.photos.join())).size, PEOPLE.length);
  const interiors = PEOPLE.map((p) => p.photos.slice(1).join());
  assert.equal(new Set(interiors).size, PEOPLE.length);
});

test('en cada comunidad hay casas con chimenea, con armarios empotrados y con cada energía de calefacción', () => {
  for (const name of Object.keys(COMMUNITIES)) {
    const features = inCommunity(name).map((p) => p.home.features);
    assert.ok(features.filter((f) => f.fireplace).length >= 3, `${name}: chimenea`);
    assert.ok(features.filter((f) => f.builtInWardrobes).length >= 3, `${name}: armarios`);
    assert.deepEqual(
      new Set(features.map((f) => f.heatingEnergy)),
      new Set(HEATING_ENERGIES),
      name,
    );
  }
  assert.ok(PEOPLE.every((p) => validateHomeInput(inputOf(p)).success));
});

test('solo se usan las 144 fotos ya elegidas, cada una en su sitio: exterior, salón, cocina o dormitorio', () => {
  const ids = [0, 1, 2, 3].map((index) => new Set(PEOPLE.map((p) => p.photos[index])));
  assert.deepEqual(
    ids.map((set) => set.size),
    [36, 36, 36, 36],
  );
  assert.equal(new Set(ids.flatMap((set) => [...set])).size, 144);
});

test('los exteriores se reparten por igual entre las viviendas del mismo tipo', () => {
  for (const type of new Set(PEOPLE.map((p) => p.home.type))) {
    const uses = new Map();
    for (const p of PEOPLE.filter((candidate) => candidate.home.type === type))
      uses.set(p.photos[0], (uses.get(p.photos[0]) ?? 0) + 1);
    const counts = [...uses.values()];
    assert.ok(Math.max(...counts) - Math.min(...counts) <= 1, `${type}: ${counts.join()}`);
  }
});

test('las fotos se piden a Pexels al tamaño que se sube', () => {
  assert.equal(
    photoUrl(123, 1600),
    'https://images.pexels.com/photos/123/pexels-photo-123.jpeg?auto=compress&cs=tinysrgb&w=1600',
  );
});

test('todas buscan en su comunidad entera y en al menos otra', () => {
  for (const p of PEOPLE) {
    assert.ok(p.wants.includes(p.community), p.key);
    assert.ok(p.wants.length >= 2, p.key);
    assert.ok(
      COMMUNITIES[p.community].every((code) => provincesOf(p).includes(code)),
      p.key,
    );
  }
});

test('todas tienen viviendas compatibles, también de otra comunidad', () => {
  for (const p of PEOPLE) {
    const options = PEOPLE.filter((other) => other !== p && compatible(p, other));
    assert.ok(options.length >= 5, `${p.key}: ${options.length}`);
    assert.ok(
      options.some((other) => other.community !== p.community),
      p.key,
    );
  }
});

test('cada persona busca a un precio de 150.000 € más o menos que el de su casa, sin bajar de 0', () => {
  assert.deepEqual(priceRangeOf({ home: { euros: 200_000 } }), { min: 50_000, max: 350_000 });
  assert.deepEqual(priceRangeOf({ home: { euros: 100_000 } }), { min: 0, max: 250_000 });
});

test('en cada comunidad hay dueños de al menos cinco tipos de vivienda que buscan en Madrid a cualquier precio', () => {
  const mansion = { community: 'Comunidad de Madrid', home: { euros: 900_000 } };
  for (const name of Object.keys(COMMUNITIES)) {
    const open = FREE_PEOPLE.filter((p) => p.community === name && p.anyPrice);
    assert.ok(open.every((p) => priceRangeOf(p) === null && p.wants.includes(mansion.community)));
    const types = new Set(open.map((p) => p.home.type));
    assert.ok(types.size >= 5, `${name}: ${[...types].join()}`);
  }
});

test('la mayoría sigue buscando con límite de precio, para probar también el aviso', () => {
  assert.ok(PEOPLE.filter((p) => !p.anyPrice).length > PEOPLE.length / 2);
});

test('las permutas preparadas son compatibles y cruzan comunidades', () => {
  for (const { people } of EXCHANGES)
    people.forEach((key, index) => {
      const next = people[(index + 1) % people.length];
      assert.ok(compatible(person(key), person(next)), `${key} → ${next}`);
    });
  const communities = EXCHANGES.map(
    ({ people }) => new Set(people.map((key) => person(key).community)).size,
  );
  assert.ok(communities.filter((count) => count > 1).length >= 4);
  assert.ok(EXCHANGES.some(({ people }) => people.length === 3));
  assert.ok(EXCHANGES.some(({ people }) => people.includes('yo')));
});

test('nadie supera el límite diario de me gusta ni se lo da a sí mismo o dos veces', () => {
  const likes = likesOf();
  assert.equal(new Set(likes.map(({ from, to }) => `${from}>${to}`)).size, likes.length);
  for (const p of PEOPLE)
    assert.ok(likes.filter(({ from }) => from === p.key).length <= LIKES_PER_DAY / 2, p.key);
  assert.ok(likes.every(({ from, to }) => from !== to));
});

test('la cadena de tres no se adelanta con un match directo entre dos de sus personas', () => {
  const likes = new Set(likesOf().map(({ from, to }) => `${from}>${to}`));
  for (const { people } of EXCHANGES.filter((exchange) => exchange.people.length === 3))
    people.forEach((key, index) => {
      const next = people[(index + 1) % 3];
      assert.ok(!likes.has(`${next}>${key}`), `${next} → ${key}`);
    });
});

test('en cada comunidad quedan al menos 30 personas sin ningún me gusta, dado o recibido, para probar a mano', () => {
  const used = new Set(likesOf().flatMap(({ from, to }) => [from, to]));
  assert.ok(FREE_PEOPLE.every(({ key }) => !used.has(key)));
  for (const name of Object.keys(COMMUNITIES))
    assert.ok(FREE_PEOPLE.filter((p) => p.community === name).length >= 30, name);
});

test('reconoce por su fecha las fotos de las versiones con dibujos', () => {
  // El identificador (UUID v7) empieza por el instante de creación en milisegundos
  const idAt = (date) => {
    const hex = Date.parse(date).toString(16).padStart(12, '0');
    return `${hex.slice(0, 8)}-${hex.slice(8)}-7000-8000-000000000000`;
  };
  assert.equal(isDrawing({ id: idAt('2026-11-02T10:39:00Z') }), true);
  assert.equal(isDrawing({ id: idAt('2026-12-25T07:00:00Z') }), false);
});
