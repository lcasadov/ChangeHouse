// Catálogo de los datos de prueba (`pnpm seed:demo`): personas, viviendas, fotos y permutas.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';

import {
  compatible,
  EXCHANGES,
  FREE_PEOPLE,
  isDrawing,
  LIKES_PER_DAY,
  likesOf,
  municipalitiesOf,
  PEOPLE,
  priceRangeOf,
  PROVINCES,
} from './demo/catalog.mjs';
import { photoUrl } from './media/pexels.mjs';

const person = (key) => PEOPLE.find((candidate) => candidate.key === key);

test('hay 36 personas, 9 en cada una de las 4 provincias, sin repetir cuenta ni dirección', () => {
  assert.equal(PEOPLE.length, 36);
  assert.deepEqual(Object.keys(PROVINCES), ['Madrid', 'Barcelona', 'Valencia', 'Málaga']);
  for (const province of Object.keys(PROVINCES))
    assert.equal(PEOPLE.filter((p) => p.province === province).length, 9, province);
  assert.equal(new Set(PEOPLE.map((p) => p.key)).size, 36);
  assert.equal(new Set(PEOPLE.map((p) => p.home.place)).size, 36);
  assert.ok(PEOPLE.every((p) => /^[a-z]+$/.test(p.key)));
});

test('cada vivienda está en un lugar de prueba de un municipio de su provincia', async () => {
  const source = await readFile(
    new URL('../packages/shared/src/fixture-places.ts', import.meta.url),
    'utf8',
  );
  const places = new Map(
    [...source.matchAll(/placeId: '([^']+)'[\s\S]*?municipality: (?:'([^']+)'|"([^"]+)")/g)].map(
      ([, id, plain, quoted]) => [id, plain ?? quoted],
    ),
  );
  for (const p of PEOPLE)
    assert.ok(PROVINCES[p.province].includes(places.get(p.home.place)), p.key);
});

test('cada vivienda tiene cuatro fotos y ninguna foto se repite', () => {
  const ids = PEOPLE.flatMap((p) => p.photos);
  assert.ok(PEOPLE.every((p) => p.photos.length === 4));
  assert.equal(new Set(ids).size, 144);
  assert.ok(ids.every((id) => Number.isInteger(id)));
});

test('las fotos se piden a Pexels al tamaño que se sube', () => {
  assert.equal(
    photoUrl(123, 1600),
    'https://images.pexels.com/photos/123/pexels-photo-123.jpeg?auto=compress&cs=tinysrgb&w=1600',
  );
});

test('todas buscan en su provincia y en al menos otra', () => {
  for (const p of PEOPLE) {
    assert.ok(p.wants.includes(p.province), p.key);
    assert.ok(p.wants.length >= 2, p.key);
    assert.ok(municipalitiesOf(p).length > 0, p.key);
  }
});

test('todas tienen viviendas compatibles, también de otra provincia', () => {
  for (const p of PEOPLE) {
    const options = PEOPLE.filter((other) => other !== p && compatible(p, other));
    assert.ok(options.length >= 5, `${p.key}: ${options.length}`);
    assert.ok(
      options.some((other) => other.province !== p.province),
      p.key,
    );
  }
});

test('cada persona busca a un precio de 150.000 € más o menos que el de su casa, sin bajar de 0', () => {
  assert.deepEqual(priceRangeOf({ home: { euros: 200_000 } }), { min: 50_000, max: 350_000 });
  assert.deepEqual(priceRangeOf({ home: { euros: 100_000 } }), { min: 0, max: 250_000 });
});

test('las permutas preparadas son compatibles y cruzan provincias', () => {
  for (const { people } of EXCHANGES)
    people.forEach((key, index) => {
      const next = people[(index + 1) % people.length];
      assert.ok(compatible(person(key), person(next)), `${key} → ${next}`);
    });
  const provinces = EXCHANGES.map(
    ({ people }) => new Set(people.map((key) => person(key).province)).size,
  );
  assert.ok(provinces.filter((count) => count > 1).length >= 4);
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

test('en cada provincia quedan personas sin ningún me gusta, dado o recibido, para probar a mano', () => {
  const used = new Set(likesOf().flatMap(({ from, to }) => [from, to]));
  assert.ok(FREE_PEOPLE.length >= 12);
  assert.ok(FREE_PEOPLE.every(({ key }) => !used.has(key)));
  for (const province of Object.keys(PROVINCES))
    assert.ok(FREE_PEOPLE.filter((p) => p.province === province).length >= 3, province);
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
