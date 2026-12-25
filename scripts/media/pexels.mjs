// Fotografías de Pexels (https://www.pexels.com/license/): se descargan una vez a una carpeta local
// que no se versiona y se reutilizan.
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

/** Carpeta local de las fotos descargadas; está en `.gitignore`. */
export const PHOTO_CACHE = join(ROOT, '.demo-photos');

export const photoUrl = (id, width) =>
  `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&w=${width}`;

/** La foto en JPEG al ancho pedido, de la carpeta local o, si falta, de Pexels. */
export async function photoJpeg(id, width) {
  const file = join(PHOTO_CACHE, `${id}-${width}.jpg`);
  try {
    return await readFile(file);
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
  const response = await fetch(photoUrl(id, width));
  if (!response.ok || !response.headers.get('content-type')?.startsWith('image/jpeg'))
    throw new Error(`No se pudo descargar la foto ${id} de Pexels: ${response.status}`);
  const jpeg = Buffer.from(await response.arrayBuffer());
  await mkdir(PHOTO_CACHE, { recursive: true });
  // Con otro nombre hasta que está entera: una descarga cortada no deja una foto a medias
  await writeFile(`${file}.parcial`, jpeg);
  await rename(`${file}.parcial`, file);
  return jpeg;
}
