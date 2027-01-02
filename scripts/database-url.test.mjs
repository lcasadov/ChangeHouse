import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { createSecureContext, TLSSocket } from 'node:tls';

import postgres from 'postgres';

import { secureDatabaseUrl } from './database-url.mjs';

const NEON =
  'postgresql://demo:npg_x%2Fy@ep-uno-dos-123-pooler.eu-central-1.aws.neon.tech/changehouse?sslmode=require&channel_binding=require';

test('Scenario: Conexión a la base de datos autenticada', () => {
  const url = new URL(secureDatabaseUrl(NEON));
  assert.equal(url.searchParams.get('sslmode'), 'verify-full');
  // Conexión directa: la API usa bloqueos consultivos, que el agrupador de Neon no conserva
  assert.equal(url.hostname, 'ep-uno-dos-123.eu-central-1.aws.neon.tech');
  // postgres.js lo enviaría al servidor como un parámetro desconocido
  assert.equal(url.searchParams.has('channel_binding'), false);
  assert.equal(url.searchParams.get('idle_timeout'), '60');
  assert.equal(url.username, 'demo');
  assert.equal(url.password, 'npg_x%2Fy');
  assert.equal(url.pathname, '/changehouse');
});

test('corrige también una cadena sin cifrado, y repetirlo no cambia nada', () => {
  const secure = secureDatabaseUrl(NEON.split('?')[0]);
  assert.equal(secure, secureDatabaseUrl(NEON));
  assert.equal(secureDatabaseUrl(`${secure}\n`), secure);
  // La API rechaza cualquier `ssl`, porque podría contradecir a `sslmode`
  assert.equal(secureDatabaseUrl(`${NEON}&ssl=false`), secure);
});

test('rechaza lo que no es una cadena de conexión completa, sin mostrarla', () => {
  for (const bad of [
    '',
    'psql',
    'https://neon.tech/db',
    'postgres://ep.neon.tech/db',
    NEON.replace('/changehouse', ''),
  ]) {
    assert.throws(
      () => secureDatabaseUrl(bad),
      (error) => /cadena de conexión/.test(error.message) && !error.message.includes('npg_x'),
    );
  }
});

/** Un certificado autofirmado para `localhost`, como el que presentaría quien suplantara a la base. */
function selfSigned() {
  const dir = mkdtempSync(join(tmpdir(), 'changehouse-tls-'));
  try {
    const args = ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '1'];
    const files = ['-keyout', 'key.pem', '-out', 'cert.pem'];
    execFileSync(
      'openssl',
      [...args, ...files, '-subj', '//CN=localhost'.slice(process.platform === 'win32' ? 0 : 1)],
      {
        cwd: dir,
        stdio: 'ignore',
      },
    );
    return createSecureContext({
      key: readFileSync(join(dir, 'key.pem')),
      cert: readFileSync(join(dir, 'cert.pem')),
    });
  } finally {
    rmSync(dir, { recursive: true });
  }
}

/** Acepta TLS como PostgreSQL y guarda lo que el cliente le confía una vez cifrado. */
async function impostor() {
  const secureContext = selfSigned();
  const seen = { text: '' };
  const { promise: received, resolve: notify } = Promise.withResolvers();
  const server = createServer((socket) => {
    socket.on('error', () => undefined);
    socket.once('data', () => {
      socket.write('S');
      const secure = new TLSSocket(socket, { isServer: true, secureContext });
      secure.on('error', () => undefined);
      secure.on('data', (data) => {
        seen.text += data.toString('latin1');
        notify();
      });
    });
  });
  await new Promise((resolve) => server.listen(0, 'localhost', resolve));
  return {
    seen,
    server,
    received,
    url: `postgres://demo:clave@localhost:${server.address().port}/demo`,
  };
}

test('Scenario: Conexión a la base de datos autenticada - rechaza un certificado falso', async () => {
  const { seen, server, received, url } = await impostor();
  const trusting = postgres(`${url}?sslmode=require`, { max: 1 });
  const strict = postgres(secureDatabaseUrl(url), { max: 1 });
  try {
    // Con `require`, que solo cifra, el impostor recibe los datos de la conexión
    trusting`SELECT 1`.catch(() => undefined);
    await received;
    assert.match(seen.text, /user\0demo/);
    await trusting.end({ timeout: 0 });
    seen.text = '';
    await assert.rejects(strict`SELECT 1`, { code: 'DEPTH_ZERO_SELF_SIGNED_CERT' });
    // Ni usuario ni clave: como mucho, el aviso de cierre de la conexión anterior
    assert.ok(['', 'X\0\0\0\x04'].includes(seen.text), JSON.stringify(seen.text));
  } finally {
    await Promise.all([trusting.end({ timeout: 0 }), strict.end({ timeout: 0 })]);
    server.close();
  }
});
