import type { SearchFilters } from '@changehouse/shared';

import type { GeoPoint } from '../../domain/home/home.js';
import type { SearchPreferences } from '../../domain/search-preferences/search-preferences.js';

/** `SearchPreferences` del contrato; `center` y `radiusKm` solo cuando hay un punto con radio, y los precios, solo si limitan. */
export interface SearchPreferencesView {
  center?: GeoPoint;
  radiusKm?: number;
  municipalities: string[];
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
    filters: preferences.filters,
    ...(preferences.minPriceCents === null ? {} : { minPriceCents: preferences.minPriceCents }),
    ...(preferences.maxPriceCents === null ? {} : { maxPriceCents: preferences.maxPriceCents }),
  };
}
