import { describe, expect, it } from 'vitest';

import { adaptiveQuality, renderScale } from './quality';

const feed = (quality: ReturnType<typeof adaptiveQuality>, seconds: number, frames: number) =>
  Array.from({ length: frames }, () => quality.frame(seconds)).filter(Boolean).length;

describe('Resolución del dibujo', () => {
  it('no pasa de 2 megapíxeles ni de dos píxeles por punto', () => {
    const big = { width: 2560, height: 1440 };
    const scale = renderScale(big, 2, 1);
    expect(big.width * big.height * scale ** 2).toBeLessThanOrEqual(2_000_001);
    expect(renderScale({ width: 390, height: 844 }, 3, 1)).toBe(2);
    expect(renderScale({ width: 1280, height: 760 }, 1, 1)).toBe(1);
  });

  it('baja con la calidad', () => {
    expect(renderScale({ width: 390, height: 844 }, 1, 0.7)).toBeCloseTo(0.7);
  });

  it('baja la calidad si el equipo va lento de forma sostenida, hasta un mínimo', () => {
    const quality = adaptiveQuality();
    expect(feed(quality, 0.06, 39)).toBe(0);
    expect(quality.frame(0.06)).toBe(true);
    expect(quality.value).toBeCloseTo(0.85);
    feed(quality, 0.06, 500);
    expect(quality.value).toBeGreaterThanOrEqual(0.55);
  });

  it('un tirón suelto o una pausa larga no la bajan', () => {
    const quality = adaptiveQuality();
    for (let index = 0; index < 100; index += 1) {
      quality.frame(0.06);
      quality.frame(0.016);
      quality.frame(2);
    }
    expect(quality.value).toBe(1);
  });

  it('también cuenta como lento un equipo que tarda décimas de segundo por fotograma', () => {
    const quality = adaptiveQuality();
    feed(quality, 0.4, 40);
    expect(quality.value).toBeCloseTo(0.85);
  });

  it('se da por vencido si ni con la calidad mínima llega a dibujar con fluidez', () => {
    const quality = adaptiveQuality();
    feed(quality, 0.3, 120);
    expect(quality.value).toBeCloseTo(0.6);
    expect(quality.exhausted).toBe(false);
    feed(quality, 0.3, 40);
    expect(quality.exhausted).toBe(true);
  });

  it('se da por vencido si cada fotograma tarda más de un segundo', () => {
    const quality = adaptiveQuality();
    feed(quality, 1.1, 4);
    expect(quality.exhausted).toBe(false);
    feed(quality, 1.1, 4);
    expect(quality.exhausted).toBe(true);
  });

  it('con la calidad mínima y una fluidez aceptable no se da por vencido', () => {
    const quality = adaptiveQuality();
    feed(quality, 0.06, 1000);
    expect(quality.value).toBeCloseTo(0.6);
    expect(quality.exhausted).toBe(false);
  });
});
