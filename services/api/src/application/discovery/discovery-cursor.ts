import { decodeCursor } from '../moderation/cursor.js';
import type { DiscoveryCandidate, DiscoveryPosition } from './discovery-repository.js';

/** Posición de una candidata en el orden de las tarjetas; sin vivienda propia el encaje no cuenta. */
export function positionOf({
  home,
  publishedAt,
  fitsOwner,
}: DiscoveryCandidate): DiscoveryPosition {
  return { fits: fitsOwner !== false, at: publishedAt, id: home.id };
}

/** Cursor opaco para el cliente: base64url de `{ fits, at, id }`. */
export function encodePosition({ fits, at, id }: DiscoveryPosition): string {
  return Buffer.from(JSON.stringify({ fits, at: at.toISOString(), id })).toString('base64url');
}

/** La posición tal como la emitió `encodePosition`; `null` si no lo es. */
export function decodePosition(raw: string): DiscoveryPosition | null {
  const position = decodeCursor(raw);
  if (position === null) return null;
  const { fits } = JSON.parse(Buffer.from(raw, 'base64url').toString('utf8')) as { fits?: unknown };
  return typeof fits === 'boolean' ? { fits, ...position } : null;
}
