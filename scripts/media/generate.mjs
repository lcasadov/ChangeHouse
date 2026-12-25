// Prepara las fotografías de ambiente de la landing y la app a partir de fotos de Pexels: las recorta
// a su tamaño y quita los metadatos. Los resultados se versionan; los originales no (se descargan una
// vez a `.demo-photos/`). Uso: `pnpm media:generate`. Las de la portada van aparte, en `journey.mjs`.
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import sharp from 'sharp';

import { photoJpeg } from './pexels.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const LANDING = 'apps/landing/public/media';
const APP = 'apps/mobile/assets/ambient';
const ORIGINAL_WIDTH = 2400;
const QUALITY = 74;
/** Las fotos grandes van bajo un velo: aguantan más compresión. */
const LARGE_QUALITY = 58;
const LARGE_WIDTH = 1600;

const image = (file, id, width, height) => ({ file, id, width, height });

/** Destino, identificador de la foto en Pexels y tamaño. */
export const AMBIENT_IMAGES = Object.freeze([
  image(`${LANDING}/paso-publicar.jpg`, 19866628, 800, 600),
  image(`${LANDING}/paso-me-gusta.jpg`, 4846097, 800, 600),
  image(`${LANDING}/paso-cambio.jpg`, 14286287, 800, 600),
  image(`${LANDING}/cadenas.jpg`, 26859066, 1920, 1080),
  image(`${LANDING}/lista-espera.jpg`, 16934110, 1920, 1080),
  image(`${APP}/bienvenida-1.jpg`, 28586234, 1600, 1600),
  image(`${APP}/bienvenida-2.jpg`, 30268473, 1600, 1600),
  image(`${APP}/bienvenida-3.jpg`, 19075389, 1600, 1600),
  image(`${APP}/acceso.jpg`, 8082242, 1200, 1200),
  image(`${APP}/vacio-explorar.jpg`, 27397579, 480, 480),
  image(`${APP}/vacio-matches.jpg`, 5490356, 480, 480),
  image(`${APP}/vacio-casas.jpg`, 27935721, 480, 480),
]);

/** Recorta la foto al tamaño pedido; sharp descarta los metadatos de la cámara. */
export const ambientJpeg = (input, { width, height }) =>
  sharp(input)
    .resize({ width, height, fit: 'cover' })
    .jpeg({ quality: width >= LARGE_WIDTH ? LARGE_QUALITY : QUALITY, mozjpeg: true })
    .toBuffer();

async function main() {
  for (const entry of AMBIENT_IMAGES) {
    const jpeg = await ambientJpeg(await photoJpeg(entry.id, ORIGINAL_WIDTH), entry);
    const target = join(ROOT, entry.file);
    await mkdir(dirname(target), { recursive: true });
    await writeFile(target, jpeg);
    process.stdout.write(`${entry.file} ${Math.round(jpeg.length / 1000)} KB\n`);
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
