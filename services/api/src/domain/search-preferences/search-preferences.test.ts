import { describe, expect, it } from 'vitest';

import { SearchPreferencesIncompleteError } from './errors.js';
import {
  newSearchPreferences,
  normalizedMunicipalities,
  normalizeMunicipality,
} from './search-preferences.js';

const PRICES = { minPriceCents: 150_000_00, maxPriceCents: 230_000_00 };

describe('normalizeMunicipality', () => {
  it.each([
    ['Getafe', 'getafe'],
    ['  ALCOBENDAS ', 'alcobendas'],
    ['Alcalá de Henares', 'alcala de henares'],
    ['Alcalá   de\tHenares', 'alcala de henares'],
    ['Cádiz', 'cadiz'],
    ['A Coruña', 'a coruna'],
    ['Peñíscola', 'peniscola'],
  ])('compara %j como %j, sin tildes ni mayúsculas', (text, expected) => {
    expect(normalizeMunicipality(text)).toBe(expected);
  });
});

describe('newSearchPreferences', () => {
  it('conserva el texto elegido y completa los filtros vacíos', () => {
    const preferences = newSearchPreferences({ ...PRICES, municipalities: ['Getafe'] });

    expect(preferences).toEqual({
      center: null,
      radiusKm: null,
      municipalities: ['Getafe'],
      provinces: [],
      filters: {},
      ...PRICES,
    });
  });

  it('Scenario: Sin precio - un límite omitido se guarda como ausencia de límite', () => {
    expect(newSearchPreferences({ municipalities: ['Getafe'] })).toMatchObject({
      minPriceCents: null,
      maxPriceCents: null,
    });
  });

  it('Scenario: Guardar preferencias - acepta un punto con radio como única zona', () => {
    const preferences = newSearchPreferences({
      ...PRICES,
      center: { lat: 40.4, lng: -3.7 },
      radiusKm: 5,
      filters: { garage: true },
    });

    expect(preferences).toMatchObject({
      center: { lat: 40.4, lng: -3.7 },
      radiusKm: 5,
      municipalities: [],
      filters: { garage: true },
    });
  });

  it('Scenario: Una provincia - basta como zona y no se guarda repetida', () => {
    const preferences = newSearchPreferences({ provinces: ['29', '46', '29'] });

    expect(preferences).toMatchObject({ provinces: ['29', '46'], municipalities: [] });
  });

  it('elimina los municipios repetidos una vez normalizados y se queda con la primera forma', () => {
    const preferences = newSearchPreferences({
      ...PRICES,
      municipalities: ['Alcalá de Henares', 'alcala de henares', 'Getafe'],
    });

    expect(preferences.municipalities).toEqual(['Alcalá de Henares', 'Getafe']);
    expect(normalizedMunicipalities(preferences)).toEqual(['alcala de henares', 'getafe']);
  });

  it('Scenario: Sin zona - sin municipio ni punto con radio no se guarda', () => {
    expect(() => newSearchPreferences(PRICES)).toThrow(SearchPreferencesIncompleteError);
    expect(() => newSearchPreferences({ ...PRICES, municipalities: [] })).toThrow(
      SearchPreferencesIncompleteError,
    );
  });

  it('el error de zona señala el campo y es una regla de negocio', () => {
    const error = new SearchPreferencesIncompleteError();

    expect(error.code).toBe('SEARCH_PREFERENCES_INCOMPLETE');
    expect(error.kind).toBe('rule');
    expect(error.fields).toEqual(['municipalities']);
  });
});
