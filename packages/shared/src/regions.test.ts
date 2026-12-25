import { describe, expect, it } from 'vitest';

import { FIXTURE_PLACES } from './fixture-places.js';
import {
  isProvinceCode,
  MAX_PROVINCES,
  PROVINCES,
  provinceOfAddress,
  provinceOfPostalCode,
  REGIONS,
} from './regions.js';

const region = (name: string) => REGIONS.find((candidate) => candidate.name === name);

describe('REGIONS', () => {
  it('son las 17 comunidades autónomas y las 2 ciudades autónomas, sin repetir', () => {
    expect(REGIONS).toHaveLength(19);
    expect(new Set(REGIONS.map(({ code }) => code)).size).toBe(19);
    expect(new Set(REGIONS.map(({ name }) => name)).size).toBe(19);
  });

  it('reparten las 52 provincias, con los códigos INE del 01 al 52', () => {
    const codes = PROVINCES.map(({ code }) => code).sort((a, b) => a.localeCompare(b));

    expect(codes).toEqual(
      Array.from({ length: 52 }, (_, index) => String(index + 1).padStart(2, '0')),
    );
    expect(MAX_PROVINCES).toBe(52);
  });

  it('Scenario: Comunidad entera - la Comunitat Valenciana son Alicante, Castellón y Valencia', () => {
    expect(region('Comunitat Valenciana')?.provinces.map(({ name }) => name)).toEqual([
      'Alicante',
      'Castellón',
      'Valencia',
    ]);
    expect(region('Comunidad de Madrid')?.provinces.map(({ code }) => code)).toEqual(['28']);
  });

  it('cada provincia ofrece sus municipios principales, sin repetirlos en otra', () => {
    const municipalities = PROVINCES.flatMap((province) => province.municipalities);

    expect(PROVINCES.every((province) => province.municipalities.length > 0)).toBe(true);
    expect(new Set(municipalities).size).toBe(municipalities.length);
  });

  it('el municipio de cada lugar de prueba está en la provincia de su código postal', () => {
    for (const place of FIXTURE_PLACES) {
      const code = provinceOfAddress(place.formatted);
      const province = PROVINCES.find((candidate) => candidate.code === code);
      expect(province?.municipalities, place.placeId).toContain(place.municipality);
    }
  });
});

describe('la provincia de una dirección', () => {
  it.each([
    ['28901', '28'],
    ['08001', '08'],
    ['52001', '52'],
    [' 46900 ', '46'],
  ])('el código postal %s es de la provincia %s', (postalCode, province) => {
    expect(provinceOfPostalCode(postalCode)).toBe(province);
  });

  it.each(['', '00123', '53001', '99999', '2890', '289011', 'AD500'])(
    '«%s» no es un código postal español',
    (postalCode) => {
      expect(provinceOfPostalCode(postalCode)).toBeUndefined();
    },
  );

  it('se lee del código postal de la dirección, no de otros números', () => {
    expect(provinceOfAddress('Calle Mayor, 20, 28801 Alcalá de Henares, Madrid, España')).toBe(
      '28',
    );
    expect(provinceOfAddress('Autovía A-3, km 12, España')).toBeUndefined();
  });
});

describe('isProvinceCode', () => {
  it('Scenario: Provincia desconocida - solo valen los códigos que existen', () => {
    expect(isProvinceCode('01')).toBe(true);
    expect(isProvinceCode('52')).toBe(true);
    expect(isProvinceCode('99')).toBe(false);
    expect(isProvinceCode('1')).toBe(false);
  });
});
