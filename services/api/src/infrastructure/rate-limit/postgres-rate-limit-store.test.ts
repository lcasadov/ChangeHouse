import { describe, expect, it } from 'vitest';

import type { RateLimitDecision, RateLimiter } from '../../application/rate-limit/rate-limiter.js';
import { postgresRateLimitStore } from './postgres-rate-limit-store.js';

interface Call {
  scope: string;
  limit: number;
  windowMs: number;
  key: string;
  at: Date;
}

const NOW = new Date('2026-11-01T10:00:00.000Z');

function setup(decision: RateLimitDecision | Error) {
  const calls: Call[] = [];
  const Store = postgresRateLimitStore(
    (scope, limit, windowMs): RateLimiter => ({
      hit: (key, at) => {
        calls.push({ scope, limit, windowMs, key, at });
        return decision instanceof Error ? Promise.reject(decision) : Promise.resolve(decision);
      },
    }),
    () => NOW,
  );
  // El plugin construye el almacén con sus opciones y pide uno por ruta con `child`
  const root = new Store({});
  const child = root.child({
    routeInfo: { method: 'GET', url: '/v1/me/export' },
  } as unknown as Parameters<typeof root.child>[0]);
  return { calls, root, child };
}

const incr = (
  store: { incr: (...args: never[]) => void },
  key: string,
  timeWindow: number,
  max: number,
) =>
  new Promise<{ error: Error | null; result?: { current: number; ttl: number } }>((resolve) => {
    (store.incr as (...args: unknown[]) => void)(
      key,
      (error: Error | null, result?: { current: number; ttl: number }) => {
        resolve({ error, ...(result ? { result } : {}) });
      },
      timeWindow,
      max,
    );
  });

describe('postgresRateLimitStore', () => {
  it('cuenta en el ámbito de la ruta con el límite y la ventana de cada llamada', async () => {
    const { calls, child } = setup({ allowed: true, remaining: 3 });

    await incr(child, '203.0.113.7', 3_600_000, 5);

    expect(calls).toEqual([
      {
        scope: 'http:GET:/v1/me/export',
        limit: 5,
        windowMs: 3_600_000,
        key: '203.0.113.7',
        at: NOW,
      },
    ]);
  });

  it('una petición admitida devuelve el recuento actual y la ventana entera', async () => {
    const { child } = setup({ allowed: true, remaining: 3 });

    const { error, result } = await incr(child, 'k', 60_000, 5);

    expect(error).toBeNull();
    expect(result).toEqual({ current: 2, ttl: 60_000 });
  });

  it('una petición rechazada supera el máximo y devuelve la espera en milisegundos', async () => {
    const { child } = setup({ allowed: false, retryAfterSeconds: 42 });

    const { error, result } = await incr(child, 'k', 60_000, 5);

    expect(error).toBeNull();
    expect(result).toEqual({ current: 6, ttl: 42_000 });
  });

  it('un fallo del limitador llega al plugin como error', async () => {
    const failure = new Error('base de datos caída');
    const { child } = setup(failure);

    const { error, result } = await incr(child, 'k', 60_000, 5);

    expect(error).toBe(failure);
    expect(result).toBeUndefined();
  });

  it('cada ruta tiene su propio ámbito; sin información de ruta usa el general', async () => {
    const { calls, root } = setup({ allowed: true, remaining: 0 });
    const other = root.child({
      routeInfo: { method: ['POST', 'PUT'], url: '/v1/reports' },
    } as unknown as Parameters<typeof root.child>[0]);
    const bare = root.child({} as unknown as Parameters<typeof root.child>[0]);

    await incr(other, 'k', 1000, 1);
    await incr(bare, 'k', 1000, 1);

    expect(calls.map((call) => call.scope)).toEqual(['http:POST,PUT:/v1/reports', 'http']);
  });

  it('usa el reloj del sistema si no se inyecta otro', async () => {
    const calls: Date[] = [];
    const Store = postgresRateLimitStore((): RateLimiter => ({
      hit: (_key, at) => {
        calls.push(at);
        return Promise.resolve({ allowed: true, remaining: 0 });
      },
    }));
    const before = Date.now();

    await incr(new Store({}), 'k', 1000, 1);

    expect(calls[0]?.getTime()).toBeGreaterThanOrEqual(before);
  });
});
