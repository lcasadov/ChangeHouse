// Publica las fotos de las viviendas de prueba en el bucket de un entorno de Google Cloud, procesadas igual
// que las de la API. Cada vivienda tiene sus propios ficheros, porque la API borra el fichero al borrar la
// foto o la cuenta. Cada imagen se sube una vez; las demás son copias que hace Cloud Storage.
import { SharpImageProcessor } from '../../services/api/dist/infrastructure/images/sharp-image-processor.js';
import { photoJpeg } from '../media/pexels.mjs';
import { photoFilesOf } from './cities.mjs';

const PARALLEL_UPLOADS = 4;
const PARALLEL_COPIES = 20;
const STORAGE = 'https://storage.googleapis.com';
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
  const response = await fetch(`${STORAGE}/upload/storage/v1/b/${bucket}/o?uploadType=multipart`, {
    method: 'POST',
    headers: {
      authorization: `Bearer ${accessToken}`,
      'content-type': `multipart/related; boundary=${BOUNDARY}`,
    },
    body,
  });
  if (!response.ok)
    throw new Error(`No se pudo subir ${path}: ${response.status} ${await response.text()}`);
}

const objectUrl = (bucket, path) => `/b/${bucket}/o/${encodeURIComponent(path)}`;

async function copy(from, to, { bucket, accessToken }) {
  const response = await fetch(
    `${STORAGE}/storage/v1${objectUrl(bucket, from)}/rewriteTo${objectUrl(bucket, to)}`,
    { method: 'POST', headers: { authorization: `Bearer ${accessToken}` } },
  );
  if (!response.ok)
    throw new Error(`No se pudo copiar ${to}: ${response.status} ${await response.text()}`);
  if (!(await response.json()).done) throw new Error(`La copia de ${to} no ha terminado`);
}

/** Los ficheros que ya están en el bucket: al repetir la carga no se vuelven a publicar. */
async function published({ bucket, accessToken }) {
  const names = new Set();
  let pageToken = '';
  do {
    const query = new URLSearchParams({ prefix: 'homes/', fields: 'items(name),nextPageToken' });
    if (pageToken) query.set('pageToken', pageToken);
    const response = await fetch(`${STORAGE}/storage/v1/b/${bucket}/o?${query}`, {
      headers: { authorization: `Bearer ${accessToken}` },
    });
    if (!response.ok)
      throw new Error(`No se pudo leer el bucket: ${response.status} ${await response.text()}`);
    const page = await response.json();
    for (const { name } of page.items ?? []) names.add(name);
    pageToken = page.nextPageToken;
  } while (pageToken);
  return names;
}

async function inParallel(items, workers, task) {
  const pending = [...items];
  await Promise.all(
    Array.from({ length: workers }, async () => {
      while (pending.length > 0) await task(pending.pop());
    }),
  );
}

/** Publica las fotos que falten de esas personas, cada una en la ruta que da `photoPathOf`. */
export async function publishPhotos(people, options) {
  const ready = await published(options);
  const groups = [...Map.groupBy(photoFilesOf(people), ({ photoId }) => photoId)];
  const processor = new SharpImageProcessor();
  const copies = [];
  await inParallel(groups, PARALLEL_UPLOADS, async ([photoId, files]) => {
    const missing = files.map(({ path }) => path).filter((path) => !ready.has(path));
    let source = files.find(({ path }) => ready.has(path))?.path;
    if (source === undefined) {
      source = missing.shift();
      const image = await processor.process(await photoJpeg(photoId, options.width));
      await upload(source, image, options);
    }
    copies.push(...missing.map((path) => [source, path]));
  });
  await inParallel(copies, PARALLEL_COPIES, ([from, to]) => copy(from, to, options));
}
