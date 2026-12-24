// Fotografías del recorrido de la portada (change add-landing-photo-journey).
import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { test } from 'node:test';

import sharp from 'sharp';

import {
  JOURNEY_DIR,
  JOURNEY_PHOTOS,
  JOURNEY_WIDTHS,
  journeyFile,
  journeyWebp,
} from './media/journey.mjs';

const KB = 1000;
const sizeOf = async (name, width) =>
  (await stat(join(JOURNEY_DIR, journeyFile(name, width)))).size;

test('existen los dos anchos de cada foto, en WebP y con la misma proporción', async () => {
  assert.deepEqual(
    JOURNEY_PHOTOS.map(({ name }) => name),
    ['salon', 'chimenea', 'jardin', 'enfrente', 'salon2'],
  );
  assert.deepEqual([...JOURNEY_WIDTHS], [1600, 1920]);
  for (const { name } of JOURNEY_PHOTOS)
    for (const width of JOURNEY_WIDTHS) {
      const meta = await sharp(join(JOURNEY_DIR, journeyFile(name, width))).metadata();
      assert.equal(meta.format, 'webp', name);
      assert.equal(meta.width, width, name);
      assert.ok(Math.abs(meta.width / meta.height - 1.4981) < 0.01, `${name}: proporción`);
    }
});

test('Scenario: Peso limitado - la primera foto no supera 150 KB', async () => {
  for (const width of JOURNEY_WIDTHS) {
    const size = await sizeOf('salon', width);
    assert.ok(size <= 150 * KB, `${width} px: ${size} bytes`);
  }
});

for (const [width, max] of [
  [1600, 900],
  [1920, 1300],
]) {
  test(`Scenario: Peso limitado - las cinco fotos de ${width} px no superan ${max} KB`, async () => {
    const sizes = await Promise.all(JOURNEY_PHOTOS.map(({ name }) => sizeOf(name, width)));
    const total = sizes.reduce((sum, size) => sum + size, 0);
    assert.ok(total <= max * KB, `${total} bytes`);
  });
}

test('journeyWebp produce el ancho pedido y no guarda metadatos de la cámara', async () => {
  const original = await sharp({
    create: { width: 900, height: 600, channels: 3, background: '#c0a080' },
  })
    .withExif({ IFD0: { Copyright: 'prueba' } })
    .jpeg()
    .toBuffer();
  const meta = await sharp(await journeyWebp(original, 300)).metadata();
  assert.equal(meta.format, 'webp');
  assert.equal(meta.width, 300);
  assert.equal(meta.height, 200);
  assert.equal(meta.exif, undefined);
});

test('Scenario: Origen documentado - cada foto tiene su página de origen y su licencia', async () => {
  const doc = await readFile(new URL('../docs/desarrollo-local.md', import.meta.url), 'utf8');
  assert.match(doc, /https:\/\/www\.pexels\.com\/license\//);
  for (const { name, source } of JOURNEY_PHOTOS) {
    assert.match(source, /^https:\/\/www\.pexels\.com\/photo\/\d+\/$/);
    const row = doc.split('\n').find((line) => line.includes(`\`${name}\``));
    assert.ok(row?.includes(source), name);
  }
});
