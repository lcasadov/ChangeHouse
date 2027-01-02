// Publica las fotos de las personas escritas a mano en el bucket de un entorno de Google Cloud, procesadas
// igual que las de la API. Cada foto se sube una vez, aunque la usen varias viviendas.
import { SharpImageProcessor } from '../../services/api/dist/infrastructure/images/sharp-image-processor.js';
import { photoJpeg } from '../media/pexels.mjs';

const PARALLEL = 4;
const pathOf = (photoId) => `homes/demo/${photoId}.webp`;

async function upload(photoId, { bucket, accessToken, width }) {
  const { data, contentType } = await new SharpImageProcessor().process(
    await photoJpeg(photoId, width),
  );
  const boundary = 'changehouse-demo';
  const metadata = {
    name: pathOf(photoId),
    contentType,
    cacheControl: 'public, max-age=31536000, immutable',
  };
  const body = Buffer.concat([
    Buffer.from(
      `--${boundary}\r\ncontent-type: application/json\r\n\r\n${JSON.stringify(metadata)}\r\n--${boundary}\r\ncontent-type: ${contentType}\r\n\r\n`,
    ),
    data,
    Buffer.from(`\r\n--${boundary}--`),
  ]);
  const response = await fetch(
    `https://storage.googleapis.com/upload/storage/v1/b/${bucket}/o?uploadType=multipart`,
    {
      method: 'POST',
      headers: {
        authorization: `Bearer ${accessToken}`,
        'content-type': `multipart/related; boundary=${boundary}`,
      },
      body,
    },
  );
  if (!response.ok)
    throw new Error(
      `No se pudo subir la foto ${photoId}: ${response.status} ${await response.text()}`,
    );
}

/** Las rutas de las fotos de cada persona, en orden, ya publicadas. */
export async function publishPhotos(people, options) {
  const pending = [...new Set(people.flatMap(({ photos }) => photos))];
  await Promise.all(
    Array.from({ length: PARALLEL }, async () => {
      for (let id = pending.pop(); id !== undefined; id = pending.pop()) await upload(id, options);
    }),
  );
  return new Map(
    people.map(({ key, photos }) => [key, photos.map((id) => ({ storage_path: pathOf(id) }))]),
  );
}
