import assert from 'node:assert/strict';
import { test } from 'node:test';

import { LOCAL_PASSWORD, targetOf } from './demo/target.mjs';

const CLOUD = {
  DEMO_PROJECT: 'changehouse-des',
  DEMO_API_URL: 'https://api.example.run.app/v1',
  DEMO_FIREBASE_API_KEY: 'clave-publica',
  DEMO_ACCESS_TOKEN: 'token',
  DEMO_PASSWORD: 'una-contraseña-larga',
  DEMO_ADMIN_PASSWORD: 'otra-contraseña-larga',
  DATABASE_URL: 'postgres://u:p@203.0.113.7/changehouse?sslmode=require',
  ADDRESS_ENCRYPTION_KEY: 'clave',
  STORAGE_PUBLIC_BUCKET: 'changehouse-des-photos-public',
};

test('sin proyecto, la carga va al entorno local con los valores de services/api/.env', () => {
  const target = targetOf({}, { PORT: '9090', ADDRESS_ENCRYPTION_KEY: 'local' });
  assert.equal(target.cloud, false);
  assert.equal(target.project, 'demo-changehouse');
  assert.equal(target.api, 'http://localhost:9090/v1');
  assert.equal(target.auth, 'http://localhost:9099/identitytoolkit.googleapis.com/v1');
  assert.equal(target.adminHeaders.authorization, 'Bearer owner');
  assert.equal(target.addressKey, 'local');
  assert.equal(target.passwordOf('admin'), LOCAL_PASSWORD);
});

test('una DATABASE_URL suelta en la sesión no cambia el destino local', () => {
  const target = targetOf({ DATABASE_URL: CLOUD.DATABASE_URL }, {});
  assert.match(target.databaseUrl, /@localhost:5432\//);
});

test('en la nube usa el Identity Toolkit real, con la credencial de quien carga', () => {
  const target = targetOf(CLOUD, { ADDRESS_ENCRYPTION_KEY: 'local' });
  assert.equal(target.cloud, true);
  assert.equal(target.auth, 'https://identitytoolkit.googleapis.com/v1');
  assert.deepEqual(target.adminHeaders, {
    authorization: 'Bearer token',
    'x-goog-user-project': 'changehouse-des',
  });
  assert.equal(target.addressKey, 'clave');
  assert.equal(target.passwordOf('admin'), CLOUD.DEMO_ADMIN_PASSWORD);
  assert.equal(target.passwordOf('lucia'), CLOUD.DEMO_PASSWORD);
});

test('Scenario: Contraseña local rechazada en la nube', () => {
  const bad = (values) => () => targetOf({ ...CLOUD, ...values }, {});
  assert.throws(bad({ DEMO_PASSWORD: LOCAL_PASSWORD }), /contraseña/);
  assert.throws(bad({ DEMO_ADMIN_PASSWORD: LOCAL_PASSWORD }), /contraseña/);
  assert.throws(bad({ DEMO_ADMIN_PASSWORD: CLOUD.DEMO_PASSWORD }), /distinta/);
  assert.throws(bad({ DEMO_PASSWORD: 'corta' }), /contraseña/);
});

test('en la nube exige todos los datos del entorno, y nunca PROD', () => {
  for (const name of Object.keys(CLOUD).filter((key) => key !== 'DEMO_PROJECT'))
    assert.throws(() => targetOf({ ...CLOUD, [name]: '' }, {}), new RegExp(name));
  assert.throws(() => targetOf({ ...CLOUD, DEMO_PROJECT: 'changehouse-prod' }, {}), /PROD/);
});
