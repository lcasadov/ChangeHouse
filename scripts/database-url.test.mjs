import assert from 'node:assert/strict';
import { test } from 'node:test';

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
