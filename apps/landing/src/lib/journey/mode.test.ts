import { describe, expect, it } from 'vitest';

import { chooseMode, type JourneyConditions } from './mode';

const normal: JourneyConditions = {
  height: 844,
  fits: true,
  reducedMotion: false,
  saveData: false,
  requested: false,
  webgl: true,
};

describe('Modo de la portada', () => {
  it('por defecto, el recorrido animado', () => {
    expect(chooseMode(normal)).toBe('relief');
  });

  it('Scenario: Movimiento reducido - fotos fijas', () => {
    expect(chooseMode({ ...normal, reducedMotion: true })).toBe('stills');
  });

  it('Scenario: Sin aceleración gráfica - fotos fijas', () => {
    expect(chooseMode({ ...normal, webgl: false })).toBe('stills');
  });

  it('Scenario: Ahorro de datos - solo la primera foto hasta que se pide el recorrido', () => {
    expect(chooseMode({ ...normal, saveData: true })).toBe('single');
    expect(chooseMode({ ...normal, saveData: true, requested: true })).toBe('relief');
    expect(chooseMode({ ...normal, saveData: true, requested: true, reducedMotion: true })).toBe(
      'stills',
    );
  });

  it('Scenario: Ventana muy baja - solo la primera foto, aunque se pida el recorrido', () => {
    expect(chooseMode({ ...normal, height: 479 })).toBe('single');
    expect(chooseMode({ ...normal, height: 480 })).toBe('relief');
    expect(chooseMode({ ...normal, height: 256, requested: true })).toBe('single');
  });

  it('si algún texto no cabe entre la cabecera y los controles, solo la primera foto', () => {
    expect(chooseMode({ ...normal, fits: false })).toBe('single');
  });
});
