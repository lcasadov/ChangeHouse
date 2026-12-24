import { createHash } from 'node:crypto';

import { and, count, eq, gt, lte, min, sql } from 'drizzle-orm';

import type { RateLimitDecision, RateLimiter } from '../../application/rate-limit/rate-limiter.js';
import type { Database } from '../persistence/drizzle/database.js';
import { rateLimitHits } from '../persistence/drizzle/schema.js';

const MS_PER_SECOND = 1000;

export interface PostgresRateLimiterOptions {
  /** Ámbito de los límites (p. ej. `chat-upload`): la misma clave en otro ámbito cuenta aparte. */
  scope: string;
  /** Peticiones admitidas por clave dentro de la ventana. */
  limit: number;
  windowMs: number;
}

/** SHA-256 de `<ámbito>:<clave>`: la tabla nunca guarda la IP ni el identificador en claro. */
function hashKey(scope: string, key: string): string {
  return createHash('sha256').update(`${scope}:${key}`).digest('hex');
}

/**
 * Límite de ventana deslizante en PostgreSQL, compartido por todas las instancias. Cada petición
 * se cuenta en una transacción que toma un bloqueo consultivo de la clave, de modo que las
 * peticiones de una misma clave se serializan entre instancias. Una petición rechazada no inserta,
 * así que no consume cupo.
 */
export class PostgresRateLimiter implements RateLimiter {
  constructor(
    private readonly db: Database,
    private readonly options: PostgresRateLimiterOptions,
  ) {}

  hit(key: string, at: Date): Promise<RateLimitDecision> {
    const keyHash = hashKey(this.options.scope, key);
    const windowStart = new Date(at.getTime() - this.options.windowMs);
    return this.db.transaction(async (tx) => {
      await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${keyHash}))`);
      await tx
        .delete(rateLimitHits)
        .where(and(eq(rateLimitHits.keyHash, keyHash), lte(rateLimitHits.at, windowStart)));
      const [stats] = await tx
        .select({ total: count(), oldest: min(rateLimitHits.at) })
        .from(rateLimitHits)
        .where(and(eq(rateLimitHits.keyHash, keyHash), gt(rateLimitHits.at, windowStart)));
      const total = stats?.total ?? 0;
      if (total >= this.options.limit) {
        return this.rejection(stats?.oldest ?? undefined, at);
      }
      await tx.insert(rateLimitHits).values({ keyHash, at });
      return { allowed: true, remaining: this.options.limit - total - 1 } as const;
    });
  }

  private rejection(oldest: Date | undefined, now: Date): RateLimitDecision {
    const releaseAt = (oldest?.getTime() ?? now.getTime()) + this.options.windowMs;
    const waitMs = releaseAt - now.getTime();
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil(waitMs / MS_PER_SECOND)),
    };
  }
}
