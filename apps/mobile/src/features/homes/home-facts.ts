import { PROVINCES } from '@changehouse/shared';
import type { TFunction } from 'i18next';

import { formatEuros } from './home-form';
import type { Home } from './homes-api';

/** El precio de una vivienda: el rango que declara su propietario o un solo importe si coinciden. */
export function priceOf(t: TFunction, home: Pick<Home, 'valueMinCents' | 'valueMaxCents'>): string {
  const { valueMinCents: min, valueMaxCents: max } = home;
  if (min === null || max === null) return t('homes.price.unknown');
  if (min === max) return formatEuros(min);
  return t('homes.price.range', { min: formatEuros(min), max: formatEuros(max) });
}

const PROVINCE_NAMES = new Map(PROVINCES.map(({ code, name }) => [code, name]));

/** «Alcalá de Henares, Madrid»: el municipio y la provincia que se conozcan, sin repetir el nombre. */
export function placeOf(home: {
  location: Pick<Home['location'], 'municipality' | 'provinceCode'>;
}): string | null {
  const { municipality, provinceCode } = home.location;
  const province = provinceCode === null ? undefined : PROVINCE_NAMES.get(provinceCode);
  const parts = new Set([municipality, province].filter((part) => part));
  return parts.size === 0 ? null : [...parts].join(', ');
}
