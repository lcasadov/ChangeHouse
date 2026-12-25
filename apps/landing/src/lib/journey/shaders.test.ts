import { describe, expect, it } from 'vitest';

import { FRAGMENT_SHADER } from './shaders';

describe('Sombreadores del recorrido', () => {
  it('«smoothstep» recibe los límites en orden: al revés, cada tarjeta gráfica decide', () => {
    const limits = [...FRAGMENT_SHADER.matchAll(/smoothstep\((-?[\d.]+), (-?[\d.]+),/g)];
    expect(limits.length).toBeGreaterThan(5);
    for (const [call, from, to] of limits) expect(Number(from), call).toBeLessThan(Number(to));
  });
});
