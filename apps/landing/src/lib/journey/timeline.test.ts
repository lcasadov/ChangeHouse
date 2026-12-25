import { describe, expect, it } from 'vitest';

import { captionOpacity, nearestStop, progressOf, stopOffset, STOPS } from './timeline';

describe('Paradas del recorrido', () => {
  it('son seis, en orden, de principio a fin', () => {
    expect(STOPS).toHaveLength(6);
    expect(STOPS[0]).toBe(0);
    expect(STOPS.at(-1)).toBe(1);
    expect([...STOPS].sort((a, b) => a - b)).toEqual([...STOPS]);
  });

  it('el avance sale del desplazamiento y nunca se sale del recorrido', () => {
    expect(progressOf(-200, 1000)).toBe(0);
    expect(progressOf(0, 1000)).toBe(0);
    expect(progressOf(420, 1000)).toBeCloseTo(0.42);
    expect(progressOf(5000, 1000)).toBe(1);
  });

  it('sin espacio que recorrer, el avance es cero', () => {
    expect(progressOf(50, 0)).toBe(0);
  });

  it('ir a una parada y volver a leer el avance da la misma parada', () => {
    for (const index of STOPS.keys()) {
      expect(nearestStop(progressOf(stopOffset(index, 6080), 6080))).toBe(index);
    }
  });

  it('una parada fuera de rango se queda en la primera o en la última', () => {
    expect(stopOffset(-1, 1000)).toBe(0);
    expect(stopOffset(9, 1000)).toBe(1000);
  });

  it('la parada más cercana cambia a mitad de camino', () => {
    expect(nearestStop(0.09)).toBe(0);
    expect(nearestStop(0.11)).toBe(1);
    expect(nearestStop(0.95)).toBe(5);
  });
});

describe('Visibilidad de los textos', () => {
  it('en cada parada se ve su texto y ningún otro', () => {
    for (const [stop, progress] of STOPS.entries()) {
      const opacities = STOPS.map((_, index) => captionOpacity(index, progress));
      expect(opacities).toEqual(STOPS.map((_, index) => (index === stop ? 1 : 0)));
    }
  });

  it('nunca se ven dos textos a la vez', () => {
    for (let progress = 0; progress <= 1; progress += 0.004) {
      const visible = STOPS.filter((_, index) => captionOpacity(index, progress) > 0);
      expect(visible.length, String(progress)).toBeLessThanOrEqual(1);
    }
  });
});
