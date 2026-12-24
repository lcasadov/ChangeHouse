// Prepara las fotografías del recorrido de la portada: de los originales a los dos anchos en WebP
// que sirve la landing. Los resultados se versionan; los originales no, y este script no descarga
// nada. Uso: `pnpm media:journey <carpeta con salon.jpg, chimenea.jpg, …>`.
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import sharp from 'sharp';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

export const JOURNEY_DIR = join(ROOT, 'apps', 'landing', 'public', 'media', 'viaje');

/** Fotos del recorrido, en orden, con su página de origen (licencia de Pexels). */
export const JOURNEY_PHOTOS = Object.freeze([
  { name: 'salon', source: 'https://www.pexels.com/photo/8134818/' },
  { name: 'chimenea', source: 'https://www.pexels.com/photo/8134753/' },
  { name: 'jardin', source: 'https://www.pexels.com/photo/8134849/' },
  { name: 'enfrente', source: 'https://www.pexels.com/photo/7587882/' },
  { name: 'salon2', source: 'https://www.pexels.com/photo/36710315/' },
]);

/** Móviles y pantallas anchas. */
export const JOURNEY_WIDTHS = Object.freeze([1600, 1920]);

const QUALITY = 72;

export const journeyFile = (name, width) => `${name}-${width}.webp`;

/** Convierte una foto a WebP con el ancho pedido; sharp descarta los metadatos de la cámara. */
export const journeyWebp = (input, width) =>
  sharp(input).resize({ width }).webp({ quality: QUALITY, effort: 6 }).toBuffer();

async function main(source) {
  if (!source) throw new Error('Indica la carpeta de los originales: pnpm media:journey <carpeta>');
  await mkdir(JOURNEY_DIR, { recursive: true });
  for (const { name } of JOURNEY_PHOTOS)
    for (const width of JOURNEY_WIDTHS) {
      const file = journeyFile(name, width);
      const webp = await journeyWebp(join(resolve(source), `${name}.jpg`), width);
      await writeFile(join(JOURNEY_DIR, file), webp);
      process.stdout.write(`${file} ${Math.round(webp.length / 1000)} KB\n`);
    }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url))
  await main(process.argv[2]);
