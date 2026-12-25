import { describe, expect, it } from 'vitest';

import { MAX_RADIUS_KM, validateSearchPreferences } from './search-preferences.js';

const BASE = { minPriceCents: 150_000_00, maxPriceCents: 300_000_00 };

function fields(input: unknown): string[] {
  const result = validateSearchPreferences(input);
  return result.success ? [] : result.errors.map((error) => error.field);
}

describe('validateSearchPreferences', () => {
  it('Scenario: Guardar preferencias - conserva la zona, los filtros y el rango de precio', () => {
    const input = { ...BASE, municipalities: ['Getafe'], filters: { minBedrooms: 3 } };

    expect(validateSearchPreferences(input)).toEqual({ success: true, data: input });
  });

  it('acepta un punto con radio y recorta los municipios', () => {
    const result = validateSearchPreferences({
      ...BASE,
      center: { lat: 40.4, lng: -3.7 },
      radiusKm: MAX_RADIUS_KM,
      municipalities: ['  Alcobendas '],
    });

    expect(result.success && result.data).toMatchObject({
      radiusKm: 200,
      municipalities: ['Alcobendas'],
    });
  });

  it.each([
    ['Sin precio', {}],
    ['Solo un límite', { maxPriceCents: 300_000_00 }],
    ['Solo un límite', { minPriceCents: 150_000_00 }],
    ['Guardar preferencias', { minPriceCents: 200_000_00, maxPriceCents: 200_000_00 }],
    ['Sin precio', { minPriceCents: 0 }],
  ])('Scenario: %s - acepta los precios %j tal cual', (_scenario, prices) => {
    const input = { municipalities: ['Getafe'], ...prices };

    expect(validateSearchPreferences(input)).toEqual({ success: true, data: input });
  });

  it('Scenario: Una provincia - acepta provincias sin ningún municipio', () => {
    const input = { provinces: ['29', '46'] };

    expect(validateSearchPreferences(input)).toEqual({ success: true, data: input });
  });

  it.each([[['99']], [['1']], [['Madrid']], [Array.from({ length: 53 }, () => '28')]])(
    'Scenario: Provincia desconocida - rechaza %j y señala las provincias',
    (provinces) => {
      const errors = fields({ provinces });

      expect(errors.length).toBeGreaterThan(0);
      expect(errors.every((field) => field.startsWith('provinces'))).toBe(true);
    },
  );

  it('acepta todos los filtros del contrato', () => {
    const filters = {
      types: ['piso', 'casa'],
      minUsefulM2: 60.5,
      minBedrooms: 2,
      minBathrooms: 1,
      garage: true,
      lift: false,
      exterior: true,
    };

    expect(
      validateSearchPreferences({ ...BASE, municipalities: ['Getafe'], filters }).success,
    ).toBe(true);
  });

  it('Scenario: Rango de precio al revés - señala maxPriceCents', () => {
    expect(
      fields({
        municipalities: ['Getafe'],
        minPriceCents: 300_000_00,
        maxPriceCents: 150_000_00,
      }),
    ).toEqual(['maxPriceCents']);
  });

  it.each([
    [{ center: { lat: 40.4, lng: -3.7 } }, 'radiusKm'],
    [{ radiusKm: 5 }, 'center'],
    [{ center: { lat: 40.4, lng: -3.7 }, radiusKm: 0 }, 'radiusKm'],
    [{ center: { lat: 40.4, lng: -3.7 }, radiusKm: 200.1 }, 'radiusKm'],
    [{ center: { lat: 91, lng: -3.7 }, radiusKm: 5 }, 'center.lat'],
    [{ municipalities: [''] }, 'municipalities.0'],
    [{ municipalities: ['a'.repeat(121)] }, 'municipalities.0'],
    [{ municipalities: Array.from({ length: 51 }, (_, i) => `m${String(i)}`) }, 'municipalities'],
    [{ municipalities: ['Getafe'], filters: { types: ['castillo'] } }, 'filters.types.0'],
    [{ municipalities: ['Getafe'], filters: { minBedrooms: -1 } }, 'filters.minBedrooms'],
    [{ municipalities: ['Getafe'], filters: { wifi: true } }, 'filters.wifi'],
    [{ municipalities: ['Getafe'], home_id: 'x' }, 'home_id'],
  ])('rechaza %j señalando %s', (extra, field) => {
    expect(fields({ ...BASE, ...extra })).toEqual([field]);
  });

  it.each([
    [{ minPriceCents: -1 }, 'minPriceCents'],
    [{ maxPriceCents: -1 }, 'maxPriceCents'],
    [{ maxPriceCents: 1.5 }, 'maxPriceCents'],
    [{ maxPriceCents: '300000' }, 'maxPriceCents'],
    [{ maxToPayCents: 1 }, 'maxToPayCents'],
    [{ minToReceiveCents: 1 }, 'minToReceiveCents'],
    [{ valueReferencePct: 50 }, 'valueReferencePct'],
  ])('rechaza los importes %j señalando %s', (amounts, field) => {
    expect(fields({ municipalities: ['Getafe'], ...amounts })).toEqual([field]);
  });

  it('no exige zona: la ausencia de zona es una regla de negocio (422), no de forma', () => {
    expect(validateSearchPreferences(BASE).success).toBe(true);
    expect(validateSearchPreferences({ ...BASE, municipalities: [] }).success).toBe(true);
  });

  it('rechaza un cuerpo que no es un objeto', () => {
    expect(fields(null)).toEqual(['body']);
  });
});
