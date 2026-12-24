import type { FastifyRateLimitStore, FastifyRateLimitStoreCtor } from '@fastify/rate-limit';

import type { RateLimiter } from '../../application/rate-limit/rate-limiter.js';

const MS_PER_SECOND = 1000;
const DEFAULT_SCOPE = 'http';

/** Crea el limitador de un ámbito con el límite y la ventana que el plugin pide en cada llamada. */
export type LimiterFactory = (scope: string, limit: number, windowMs: number) => RateLimiter;

/** Lo único que usamos de los parámetros con los que el plugin pide un almacén por ruta. */
interface RouteParams {
  routeInfo?: { method?: string | string[]; url?: string };
}

type Callback = (error: Error | null, result?: { current: number; ttl: number }) => void;

function scopeOf(params: RouteParams): string {
  const { method, url } = params.routeInfo ?? {};
  if (method === undefined || url === undefined) return DEFAULT_SCOPE;
  return `${DEFAULT_SCOPE}:${String(method)}:${url}`;
}

/**
 * Almacén de `@fastify/rate-limit` sobre un `RateLimiter` compartido entre instancias. El plugin
 * recibe la clase (`store`) y pide un almacén por ruta con `child`; cada ruta cuenta en su ámbito.
 */
export function postgresRateLimitStore(
  limiterFor: LimiterFactory,
  now: () => Date = () => new Date(),
): FastifyRateLimitStoreCtor {
  class PostgresRateLimitStore implements FastifyRateLimitStore {
    constructor(
      _options: unknown,
      private readonly scope: string = DEFAULT_SCOPE,
    ) {}

    incr(key: string, callback: Callback, timeWindow: number, max: number): void {
      limiterFor(this.scope, max, timeWindow)
        .hit(key, now())
        .then(
          (decision) => {
            // El plugin rechaza cuando `current > max`; `ttl` es lo que informa en `Retry-After`
            if (decision.allowed) {
              callback(null, { current: max - decision.remaining, ttl: timeWindow });
            } else {
              callback(null, {
                current: max + 1,
                ttl: decision.retryAfterSeconds * MS_PER_SECOND,
              });
            }
          },
          (error: unknown) => {
            callback(error instanceof Error ? error : new Error('Fallo del límite de peticiones'));
          },
        );
    }

    child(routeOptions: unknown): FastifyRateLimitStore {
      return new PostgresRateLimitStore({}, scopeOf(routeOptions as RouteParams));
    }
  }
  return PostgresRateLimitStore;
}
