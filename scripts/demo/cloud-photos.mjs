// Publica las fotos de las personas escritas a mano en el bucket de un entorno de Google Cloud, procesadas
// igual que las de la API. Cada vivienda tiene sus propios ficheros: si su dueño borra una foto, las de las
// demás personas escritas a mano siguen ahí.
import { SharpImageProcessor } from '../../services/api/dist/infrastructure/images/sharp-image-processor.js';
import { photoJpeg } from '../media/pexels.mjs';
import { photoPathOf } from './cities.mjs';

const PARALLEL = 4;
const BOUNDARY = 'changehouse-demo';

async function upload(path, { data, contentType }, { bucket, accessToken }) {
  const metadata = {
    name: path,
    contentType,
    cacheControl: 'public, max-age=31536000, immutable',
  };
  const body = Buffer.concat([
    Buffer.from(
      `--${BOUNDARY}\r\ncontent-type: application/json\r\n\r\n${JSON.stringify(metadata)}\r\n--${BOUNDARY}\r\ncontent-type: ${contentType}\r\n\r\n`,
    ),
    data,
    Buffer.from(`\r\n--${BOUNDARY}--`),
  ]);
  const response = await fetch(
    `https://storage.googleapis.com/upload/storage/v1/b/${bucket}/o?uploadType=multipart`,
    {
      method: 'POST',
      headers: {
        authorization: `Bearer ${accessToken}`,
        'content-type': `multipart/related; boundary=${BOUNDARY}`,
      },
      body,
    },
  );
  if (!response.ok)
    throw new Error(`No se pudo subir ${path}: ${response.status} ${await response.text()}`);
}

/** Las rutas de las fotos de cada persona, en orden, ya publicadas. Cada original se procesa una vez. */
export async function publishPhotos(people, options) {
  const all = people.flatMap(({ key, photos }) =>
    photos.map((photoId, index) => ({ photoId, path: photoPathOf(key, index) })),
  );
  const pending = [...Map.groupBy(all, ({ photoId }) => photoId)];
  const processor = new SharpImageProcessor();
  await Promise.all(
    Array.from({ length: PARALLEL }, async () => {
      for (let next = pending.pop(); next !== undefined; next = pending.pop()) {
        const [photoId, uses] = next;
        const image = await processor.process(await photoJpeg(photoId, options.width));
        for (const { path } of uses) await upload(path, image, options);
      }
    }),
  );
  return new Map(
    people.map(({ key, photos }) => [
      key,
      photos.map((_, index) => ({ storage_path: photoPathOf(key, index) })),
    ]),
  );
}
