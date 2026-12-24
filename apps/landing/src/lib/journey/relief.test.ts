import { describe, expect, it } from 'vitest';

import { JOURNEY_PHOTOS } from './photos';
import { contains, depthAt, reliefMesh } from './relief';

const SQUARE = [
  [0.2, 0.2],
  [0.6, 0.2],
  [0.6, 0.6],
  [0.2, 0.6],
] as const;

describe('Relieve de una foto', () => {
  it('distingue los puntos de dentro y de fuera de un polígono', () => {
    expect(contains(SQUARE, 0.4, 0.4)).toBe(true);
    expect(contains(SQUARE, 0.7, 0.4)).toBe(false);
    expect(contains(SQUARE, 0.4, 0.1)).toBe(false);
  });

  it('manda la última capa que cubre el punto y la profundidad queda entre 0,05 y 1', () => {
    const relief = [
      { area: null, depth: () => 0.3 },
      { area: SQUARE, depth: () => 0.7 },
      { area: SQUARE, depth: (x: number) => (x > 0.5 ? 9 : -9) },
    ];
    expect(depthAt(relief, 0.9, 0.9)).toBe(0.3);
    expect(depthAt(relief, 0.55, 0.4)).toBe(1);
    expect(depthAt(relief, 0.3, 0.4)).toBe(0.05);
    expect(depthAt([], 0.5, 0.5)).toBe(0.05);
  });

  it.each(Object.entries(JOURNEY_PHOTOS))(
    'la foto «%s» tiene profundidades entre 0,05 y 1 en toda la malla',
    (_, photo) => {
      const { vertices } = reliefMesh(photo.relief, 60, 40);
      const depths = vertices.filter((_value, index) => index % 3 === 2);
      expect(depths).toHaveLength(61 * 41);
      expect(Math.min(...depths)).toBeGreaterThanOrEqual(0.0499);
      expect(Math.max(...depths)).toBeLessThanOrEqual(1.0001);
      // Con todo a la misma distancia no habría relieve
      expect(Math.max(...depths) - Math.min(...depths)).toBeGreaterThan(0.4);
    },
  );

  it('la malla cubre la foto entera con dos triángulos por celda', () => {
    const { vertices, indices } = reliefMesh([{ area: null, depth: () => 0.5 }], 4, 3);
    expect(indices).toHaveLength(4 * 3 * 6);
    expect(Math.max(...indices)).toBe(5 * 4 - 1);
    expect([...vertices.slice(0, 3)]).toEqual([0, 0, 0.5]);
    expect([...vertices.slice(-3)]).toEqual([1, 1, 0.5]);
  });

  it('recorre cada polígono una vez por fila, no por cada punto: la página no se queda parada', () => {
    let reads = 0;
    const area = new Proxy(SQUARE, {
      get(target, key, receiver) {
        if (typeof key === 'string' && /^\d+$/.test(key)) reads += 1;
        return Reflect.get(target, key, receiver) as unknown;
      },
    });
    reliefMesh([{ area, depth: () => 0.5 }], 60, 40);
    expect(reads).toBeLessThanOrEqual(41 * SQUARE.length * 2);
  });

  it('suaviza los escalones entre capas vecinas', () => {
    const half = [
      [0.5, 0],
      [1, 0],
      [1, 1],
      [0.5, 1],
    ] as const;
    const { vertices } = reliefMesh(
      [
        { area: null, depth: () => 0.2 },
        { area: half, depth: () => 0.8 },
      ],
      10,
      4,
    );
    const row = [...vertices].filter((_, index) => index % 3 === 2).slice(0, 11);
    expect(row.some((depth) => depth > 0.25 && depth < 0.75)).toBe(true);
  });
});
