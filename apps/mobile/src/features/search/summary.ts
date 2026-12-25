import type { TFunction } from 'i18next';

import { formatEuros } from '../homes/home-form';
import type { Preferences, ZoneRef } from './preferences';
import { provinceOf, regionOf, zoneRefs } from './regions';

/** El nombre visible de una comunidad o de una provincia, que se distingue de su capital. */
export function regionName(t: TFunction, ref: Extract<ZoneRef, { code: string }>): string {
  if (ref.kind === 'region') return regionOf(ref.code)?.name ?? '';
  return t('search.zone.province', { name: provinceOf(ref.code)?.name ?? '' });
}

/** Las zonas de una búsqueda en una frase: comunidades, provincias, municipios y el punto con su radio. */
export function zonesText(t: TFunction, preferences: Preferences): string {
  const parts = [
    ...zoneRefs(preferences).map((ref) => regionName(t, ref)),
    ...(preferences.municipalities ?? []),
  ];
  if (preferences.center && preferences.radiusKm) {
    parts.push(t('search.zone.point', { km: preferences.radiusKm }));
  }
  return parts.length > 0 ? parts.join(', ') : t('search.summary.none');
}

/** El rango de precio en palabras: «de … a …», «desde …», «hasta …» o «a cualquier precio». */
function priceText(t: TFunction, { minPriceCents, maxPriceCents }: Preferences): string {
  const min = minPriceCents === undefined ? undefined : formatEuros(minPriceCents);
  const max = maxPriceCents === undefined ? undefined : formatEuros(maxPriceCents);
  if (min !== undefined && max !== undefined) return t('search.summary.priceBetween', { min, max });
  if (min !== undefined) return t('search.summary.priceFrom', { min });
  if (max !== undefined) return t('search.summary.priceTo', { max });
  return t('search.summary.priceAny');
}

/** Resumen de una búsqueda guardada: dónde y a qué precio. */
export function summaryText(t: TFunction, preferences: Preferences): string {
  return t('search.summary.description', {
    zones: zonesText(t, preferences),
    price: priceText(t, preferences),
  });
}
