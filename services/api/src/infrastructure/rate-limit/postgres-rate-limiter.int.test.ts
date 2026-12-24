import { createHash } from 'node:crypto';

import { afterAll, beforeAll, beforeEach, describe, expect, inject, it } from 'vitest';

import { openSql } from '../../../test/fixtures.js';
import { createDatabase, type DatabaseConnection } from '../persistence/drizzle/database.js';
import { DrizzleRateLimitPurge } from '../persistence/drizzle/drizzle-retention.js';
import { PostgresRateLimiter } from './postgres-rate-limiter.js';

const HOUR_MS = 3_600_000;
const START = new Date('2026-10-30T10:00:00.000Z');
const at = (offsetMs: number) => new Date(START.getTime() + offsetMs);
const sha256 = (text: string) => createHash('sha256').update(text).digest('hex');

const sql = openSql();
let first: DatabaseConnection;
let second: DatabaseConnection;

const limiter = (
  connection: DatabaseConnection,
  options: { scope?: string; limit?: number; windowMs?: number } = {},
) =>
  new PostgresRateLimiter(connection.db, {
    scope: options.scope ?? 'chat-upload',
    limit: options.limit ?? 3,
    windowMs: options.windowMs ?? HOUR_MS,
  });

beforeAll(() => {
  first = createDatabase(inject('databaseUrl'));
  second = createDatabase(inject('databaseUrl'));
});

beforeEach(async () => {
  await sql`TRUNCATE rate_limit_hits`;
});

afterAll(async () => {
  await first.close();
  await second.close();
  await sql.end();
});

describe('PostgresRateLimiter', () => {
  it('Scenario: Dos instancias comparten el límite - el cupo se reparte entre las dos', async () => {
    const a = limiter(first);
    const b = limiter(second);

    const decisions = [
      await a.hit('ana', at(0)),
      await b.hit('ana', at(1000)),
      await a.hit('ana', at(2000)),
      await b.hit('ana', at(3000)),
    ];

    expect(decisions.map((decision) => decision.allowed)).toEqual([true, true, true, false]);
    // La primera sale de la ventana a la hora exacta: faltan 3597 s desde el cuarto intento
    expect(decisions[3]).toEqual({ allowed: false, retryAfterSeconds: 3597 });
  });

  it('peticiones simultáneas de dos instancias nunca superan el límite', async () => {
    const a = limiter(first, { limit: 5 });
    const b = limiter(second, { limit: 5 });

    const decisions = await Promise.all(
      Array.from({ length: 20 }, (_, index) => (index % 2 === 0 ? a : b).hit('ana', at(index))),
    );

    expect(decisions.filter((decision) => decision.allowed)).toHaveLength(5);
  });

  it('Scenario: Una petición rechazada no consume cupo - pasada la hora de la primera, vuelve a admitir', async () => {
    const a = limiter(first, { limit: 2 });
    await a.hit('ana', at(0));
    await a.hit('ana', at(10_000));
    await a.hit('ana', at(20_000));

    expect((await a.hit('ana', at(HOUR_MS - 1))).allowed).toBe(false);
    expect((await a.hit('ana', at(HOUR_MS))).allowed).toBe(true);
    expect((await a.hit('ana', at(HOUR_MS + 5000))).allowed).toBe(false);
    expect((await a.hit('ana', at(HOUR_MS + 10_000))).allowed).toBe(true);
    const [row] = await sql<
      { total: number }[]
    >`SELECT count(*)::int AS total FROM rate_limit_hits`;
    expect(row?.total).toBe(2);
  });

  it('cuenta por clave y por ámbito: un usuario o un ámbito no agotan el cupo de otro', async () => {
    const chat = limiter(first, { limit: 1 });
    const other = limiter(first, { limit: 1, scope: 'otro' });

    expect((await chat.hit('ana', at(0))).allowed).toBe(true);
    expect((await chat.hit('ana', at(1))).allowed).toBe(false);
    expect((await chat.hit('beto', at(2))).allowed).toBe(true);
    expect((await other.hit('ana', at(3))).allowed).toBe(true);
  });

  it('el reintento es de al menos 1 segundo y se redondea por exceso', async () => {
    const a = limiter(first, { limit: 1, windowMs: 1500 });
    await a.hit('ana', at(0));

    expect(await a.hit('ana', at(1))).toEqual({ allowed: false, retryAfterSeconds: 2 });
    expect(await a.hit('ana', at(1499))).toEqual({ allowed: false, retryAfterSeconds: 1 });
  });

  it('con límite 0 rechaza siempre indicando la ventana entera', async () => {
    const a = limiter(first, { limit: 0, windowMs: 60_000 });

    expect(await a.hit('ana', at(0))).toEqual({ allowed: false, retryAfterSeconds: 60 });
  });

  it('indica cuánto cupo queda tras admitir', async () => {
    const a = limiter(first, { limit: 3 });

    expect(await a.hit('ana', at(0))).toEqual({ allowed: true, remaining: 2 });
    expect(await a.hit('ana', at(1))).toEqual({ allowed: true, remaining: 1 });
  });

  it('Scenario: Sin datos personales en claro - solo guarda el hash SHA-256 de ámbito y clave, y la fecha', async () => {
    const a = limiter(first, { scope: 'waitlist' });

    await a.hit('203.0.113.7', at(0));

    const rows = await sql<
      { key_hash: string; at: Date }[]
    >`SELECT key_hash, at FROM rate_limit_hits`;
    expect(rows).toHaveLength(1);
    expect(rows[0]?.key_hash).toBe(sha256('waitlist:203.0.113.7'));
    expect(rows[0]?.at.toISOString()).toBe(START.toISOString());
    expect(JSON.stringify(rows)).not.toContain('203.0.113.7');
  });
});

describe('DrizzleRateLimitPurge', () => {
  it('Scenario: Purga de entradas caducadas - borra las de más de 24 horas y conserva el resto', async () => {
    const day = 24 * HOUR_MS;
    await sql`INSERT INTO rate_limit_hits (key_hash, at) VALUES
      ('viejo', ${at(-day - 1000)}), ('limite', ${at(-day)}), ('reciente', ${at(-HOUR_MS)})`;

    const deleted = await new DrizzleRateLimitPurge(first.db).deleteOlderThan(at(-day));

    const rows = await sql<
      { key_hash: string }[]
    >`SELECT key_hash FROM rate_limit_hits ORDER BY key_hash`;
    expect(deleted).toBe(1);
    expect(rows.map((row) => row.key_hash)).toEqual(['limite', 'reciente']);
  });
});
