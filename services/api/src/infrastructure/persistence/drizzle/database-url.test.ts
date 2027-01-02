import { describe, expect, it } from 'vitest';

import { createDatabase } from './database.js';
import { assertAuthenticatedServer } from './database-url.js';
import { runMigrations } from './migrate.js';

const REMOTE = 'postgresql://demo:clave-secreta@ep-uno.eu-central-1.aws.neon.tech/changehouse';

describe('assertAuthenticatedServer', () => {
  it.each([
    `${REMOTE}?sslmode=verify-full`,
    'postgres://u:p@localhost:5432/db',
    'postgres://u:p@127.0.0.1:5432/db',
    'postgres://u:p@[::1]:5432/db',
    // Cloud SQL en PROD: el servidor es el socket del entorno (PGHOST)
    'postgres:///changehouse',
  ])('acepta %s', (url) => {
    expect(() => {
      assertAuthenticatedServer(url);
    }).not.toThrow();
  });

  it.each([
    REMOTE,
    `${REMOTE}?sslmode=require`,
    `${REMOTE}?sslmode=disable`,
    `${REMOTE}?sslmode=verify-full&sslmode=require`,
    `${REMOTE}?sslmode=verify-full&ssl=false`,
    'no es una dirección clave-secreta',
  ])('rechaza una conexión sin certificado comprobado, sin mostrar la clave (%#)', (url) => {
    expect(() => {
      assertAuthenticatedServer(url);
    }).toThrow(/^DATABASE_URL (?!.*clave-secreta)/);
  });

  it('se comprueba al abrir la base de datos y al migrar', async () => {
    expect(() => createDatabase(REMOTE)).toThrow(/verify-full/);
    await expect(runMigrations(REMOTE, 'no-existe')).rejects.toThrow(/verify-full/);
  });
});
