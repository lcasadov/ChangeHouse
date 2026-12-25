// Genera las imágenes de ambiente de la landing y la app a partir de las escenas de `scenes.mjs`.
// Los resultados se versionan: solo hace falta ejecutarlo al cambiar una escena.
// Uso: `pnpm media:generate`. Las fotografías de la portada van aparte, en `journey.mjs`.
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { sceneJpeg } from './scenes.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const LANDING = join(ROOT, 'apps', 'landing', 'public', 'media');
const APP = join(ROOT, 'apps', 'mobile', 'assets', 'ambient');

/** Imágenes fijas: destino, escena y tamaño. */
const IMAGES = [
  [LANDING, 'paso-publicar.jpg', 'clasico', { time: 'dia', palette: 'ocre', seed: 5 }, 800, 600],
  [LANDING, 'paso-me-gusta.jpg', 'salon', { time: 'dia', palette: 'salvia', seed: 5 }, 800, 600],
  [
    LANDING,
    'paso-cambio.jpg',
    'atico',
    { time: 'atardecer', palette: 'terracota', seed: 5 },
    800,
    600,
  ],
  [LANDING, 'cadenas.jpg', 'moderna', { time: 'noche', palette: 'blanco', seed: 8 }, 1920, 1080],
  [LANDING, 'lista-espera.jpg', 'atico', { time: 'noche', palette: 'azul', seed: 11 }, 1920, 1080],
  [
    APP,
    'bienvenida-1.jpg',
    'mediterranea',
    { time: 'atardecer', palette: 'arena', seed: 3 },
    1600,
    1600,
  ],
  [
    APP,
    'bienvenida-2.jpg',
    'atico',
    { time: 'atardecer', palette: 'terracota', seed: 5 },
    1600,
    1600,
  ],
  [APP, 'bienvenida-3.jpg', 'moderna', { time: 'noche', palette: 'blanco', seed: 8 }, 1600, 1600],
  [APP, 'acceso.jpg', 'salon', { time: 'dia', palette: 'salvia', seed: 5 }, 1200, 1200],
  [APP, 'vacio-explorar.jpg', 'clasico', { time: 'atardecer', palette: 'ocre', seed: 2 }, 480, 480],
  [APP, 'vacio-matches.jpg', 'salon', { time: 'atardecer', palette: 'arena', seed: 2 }, 480, 480],
  [APP, 'vacio-casas.jpg', 'moderna', { time: 'dia', palette: 'salvia', seed: 2 }, 480, 480],
];

async function images() {
  for (const [dir, file, scene, options, width, height] of IMAGES) {
    await mkdir(dir, { recursive: true });
    const quality = width >= 1920 || height >= 1920 ? 72 : 78;
    await writeFile(
      join(dir, file),
      await sceneJpeg(scene, { ...options, width, height, quality }),
    );
    process.stdout.write(`${file}\n`);
  }
}

await images();
