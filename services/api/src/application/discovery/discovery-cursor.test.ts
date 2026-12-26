import { describe, expect, it } from 'vitest';

import { encodeCursor } from '../moderation/cursor.js';
import { decodePosition, encodePosition } from './discovery-cursor.js';

const POSITION = { fits: false, at: new Date('2026-10-19T10:00:00.000Z'), id: 'home-1' };
const raw = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url');

describe('cursor del descubrimiento', () => {
  it.each([true, false])('recupera la posición emitida (encaja: %s)', (fits) => {
    expect(decodePosition(encodePosition({ ...POSITION, fits }))).toEqual({ ...POSITION, fits });
  });

  it.each([
    ['texto que no es un cursor', 'inventado'],
    ['un cursor de otro listado, sin el encaje', encodeCursor(POSITION)],
    ['un encaje que no es booleano', raw({ ...POSITION, fits: 'sí' })],
    ['una fecha no válida', raw({ ...POSITION, at: 'ayer' })],
    ['JSON que no es un objeto', raw(null)],
  ])('%s no es una posición', (_label, cursor) => {
    expect(decodePosition(cursor)).toBeNull();
  });
});
