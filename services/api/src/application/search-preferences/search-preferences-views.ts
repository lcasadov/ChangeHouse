import type { SearchFilters } from '@changehouse/shared';

import type { GeoPoint } from '../../domain/home/home.js';
import type { SearchPreferences } from '../../domain/search-preferences/search-preferences.js';

/**
 * `SearchPreferences` del contrato; `center` y `radiusKm` solo cuando hay un
 * punto con radio; las provincias, solo si se busca en alguna entera, y los precios, solo si limitan.
 */
export interface SearchPreferencesView {
  center?: GeoPoint;
  radiusKm?: number;
  municipalities: string[];
  provinces?: string[];
  filters: SearchFilters;
  minPriceCents?: number;
  maxPriceCents?: number;
}

export function toSearchPreferencesView(preferences: SearchPreferences): SearchPreferencesView {
  return {
    ...(preferences.center && preferences.radiusKm !== null
      ? { center: preferences.center, radiusKm: preferences.radiusKm }
      : {}),
    municipalities: [...preferences.municipalities],
    ...(preferences.provinces.length === 0 ? {} : { provinces: [...preferences.provinces] }),
    filters: preferences.filters,
    ...(preferences.minPriceCents === null ? {} : { minPriceCents: preferences.minPriceCents }),
    ...(preferences.maxPriceCents === null ? {} : { maxPriceCents: preferences.maxPriceCents }),
  };
}
