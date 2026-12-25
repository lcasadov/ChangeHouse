import { describe, expect, it } from 'vitest';

import { DEMO_PLACES } from './demo-places.js';
import { FIXTURE_PLACES } from './fixture-places.js';
import { provinceOfAddress, PROVINCES } from './regions.js';

describe('DEMO_PLACES', () => {
  it('sus identificadores no se repiten entre sí ni con los lugares de prueba', () => {
    const ids = [...DEMO_PLACES, ...FIXTURE_PLACES].map(({ placeId }) => placeId);

    expect(new Set(ids).size).toBe(ids.length);
    expect(new Set(DEMO_PLACES.map(({ formatted }) => formatted)).size).toBe(DEMO_PLACES.length);
  });

  it('cada uno está en un municipio principal de la provincia de su código postal', () => {
    for (const place of DEMO_PLACES) {
      const code = provinceOfAddress(place.formatted);
      const province = PROVINCES.find((candidate) => candidate.code === code);
      expect(province?.municipalities, place.placeId).toContain(place.municipality);
    }
  });

  it('todos caen en la península y el centro de su zona no es el punto exacto', () => {
    for (const { exact, areaCenter, areaName } of DEMO_PLACES) {
      expect(areaName.length).toBeGreaterThan(0);
      expect(exact.lat > 36 && exact.lat < 42.9 && exact.lng > -7.5 && exact.lng < 3.4).toBe(true);
      expect(areaCenter).not.toEqual(exact);
    }
  });
});
