// Fotografías de ambiente de la landing y de la app: las que se versionan.
import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import sharp from 'sharp';

import { AMBIENT_IMAGES, ambientJpeg } from './media/generate.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const MAX_BYTES = 300_000;

test('hay 5 fotos de la landing y 7 de la app, sin repetir', () => {
  assert.equal(AMBIENT_IMAGES.filter(({ file }) => file.startsWith('apps/landing/')).length, 5);
  assert.equal(AMBIENT_IMAGES.filter(({ file }) => file.startsWith('apps/mobile/')).length, 7);
  assert.equal(new Set(AMBIENT_IMAGES.map(({ id }) => id)).size, 12);
});

test('cada foto versionada tiene su tamaño, no pesa de más y no lleva metadatos', async () => {
  for (const { file, width, height } of AMBIENT_IMAGES) {
    const path = join(ROOT, file);
    const meta = await sharp(await readFile(path)).metadata();
    assert.deepEqual([meta.format, meta.width, meta.height], ['jpeg', width, height], file);
    assert.equal(meta.exif, undefined, file);
    assert.ok((await stat(path)).size <= MAX_BYTES, file);
  }
});

test('recorta la foto al tamaño pedido y quita los metadatos', async () => {
  const original = await sharp({
    create: { width: 60, height: 40, channels: 3, background: '#888' },
  })
    .withExif({ IFD0: { Copyright: 'prueba' } })
    .jpeg()
    .toBuffer();
  const meta = await sharp(await ambientJpeg(original, { width: 20, height: 20 })).metadata();
  assert.deepEqual([meta.width, meta.height, meta.exif], [20, 20, undefined]);
});

test('la guía local anota el origen de cada foto', async () => {
  const guide = await readFile(join(ROOT, 'docs/desarrollo-local.md'), 'utf8');
  for (const { file, id } of AMBIENT_IMAGES)
    assert.ok(guide.includes(`https://www.pexels.com/photo/${id}/`), file);
});
