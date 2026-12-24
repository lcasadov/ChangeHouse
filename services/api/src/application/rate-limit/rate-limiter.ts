/** Resultado de contar una petición contra el límite. */
export type RateLimitDecision =
  | { allowed: true; /** Peticiones que aún caben en la ventana. */ remaining: number }
  | { allowed: false; retryAfterSeconds: number };

/**
 * Puerto de salida: límite de peticiones por clave en una ventana deslizante, compartido entre
 * instancias. `hit` cuenta la petición si cabe; si no cabe, no consume cupo e indica cuánto esperar.
 */
export interface RateLimiter {
  hit(key: string, at: Date): Promise<RateLimitDecision>;
}
