import {
  type HomeType,
  MAX_MUNICIPALITIES,
  type SearchFilters,
  type SearchPreferencesInput,
} from '@changehouse/shared';

import type { SearchPreferences } from './search-preferences-api';

/** Las preferencias tal como las edita la app: el documento completo, con sus valores por defecto. */
export type Preferences = SearchPreferencesInput;

/** Quien no ha buscado nada: toda España, sin filtros y a cualquier precio. */
export const NO_PREFERENCES: Preferences = { municipalities: [], filters: {} };

/** Radio con el que se fija un punto al elegir un barrio o un lugar (ajustable en la hoja). */
export const DEFAULT_RADIUS_KM = 5;

/** Mínimos de dormitorios que recorre el chip de un toque; tras el último vuelve a «cualquiera». */
const BEDROOM_STEPS = [1, 2, 3, 4] as const;

export type FlagFilter = 'garage' | 'lift' | 'exterior';

/** Una parte de la zona: una comunidad o una provincia enteras, un municipio o el punto con su radio. */
export type ZoneRef =
  | { kind: 'region' | 'province'; code: string }
  | { kind: 'municipality'; name: string }
  | { kind: 'center' };

/** Lo que devuelve la API, con los filtros omitidos completados; un precio omitido es que no hay límite. */
export function fromApi(saved: SearchPreferences): Preferences {
  const preferences = {
    ...(saved.center ? { center: saved.center } : {}),
    ...(saved.radiusKm === undefined ? {} : { radiusKm: saved.radiusKm }),
    municipalities: saved.municipalities ?? [],
    ...(saved.provinces?.length ? { provinces: saved.provinces } : {}),
    filters: saved.filters ?? {},
  };
  return withPrices(preferences, saved);
}

export type PriceLimits = Pick<Preferences, 'minPriceCents' | 'maxPriceCents'>;

/** Fija el rango de precio; un límite ausente desaparece del documento en lugar de viajar vacío. */
export function withPrices(preferences: Preferences, limits: PriceLimits): Preferences {
  const { minPriceCents, maxPriceCents } = limits;
  const rest = { ...preferences };
  delete rest.minPriceCents;
  delete rest.maxPriceCents;
  return {
    ...rest,
    ...(minPriceCents === undefined ? {} : { minPriceCents }),
    ...(maxPriceCents === undefined ? {} : { maxPriceCents }),
  };
}

/** Hay al menos una provincia, un municipio o un punto con radio; sin zona se busca en toda España. */
export function hasZone(preferences: Preferences): boolean {
  const { municipalities = [], provinces = [] } = preferences;
  return (
    municipalities.length > 0 ||
    provinces.length > 0 ||
    (!!preferences.center && !!preferences.radiusKm)
  );
}

/** Minúsculas y sin tildes: «Alcalá» y «alcala» son el mismo municipio. */
const normalize = (text: string) =>
  text
    .normalize('NFD')
    .replaceAll(/\p{Diacritic}/gu, '')
    .toLowerCase();

export const sameName = (a: string, b: string): boolean => normalize(a) === normalize(b);

export function addMunicipality(preferences: Preferences, name: string): Preferences {
  const current = preferences.municipalities ?? [];
  const known = current.some((existing) => sameName(existing, name));
  if (known || current.length >= MAX_MUNICIPALITIES) return preferences;
  return { ...preferences, municipalities: [...current, name] };
}

export function removeMunicipality(preferences: Preferences, name: string): Preferences {
  return {
    ...preferences,
    municipalities: (preferences.municipalities ?? []).filter((existing) => existing !== name),
  };
}

/** Fija el punto de búsqueda (solo hay uno): conserva el radio ya elegido o usa el de 5 km. */
export function withCenter(
  preferences: Preferences,
  center: { lat: number; lng: number },
): Preferences {
  return { ...preferences, center, radiusKm: preferences.radiusKm ?? DEFAULT_RADIUS_KM };
}

export function withRadius(preferences: Preferences, radiusKm: number): Preferences {
  return { ...preferences, radiusKm };
}

/** Cambia los filtros; los vacíos desaparecen del documento en lugar de viajar como `undefined`. */
export function withFilters(
  preferences: Preferences,
  changes: Partial<SearchFilters>,
): Preferences {
  const merged = { ...preferences.filters, ...changes };
  const filters = Object.fromEntries(
    Object.entries(merged).filter(([, value]) => value !== undefined && value !== false),
  ) as SearchFilters;
  return { ...preferences, filters };
}

export function toggleFlag(preferences: Preferences, flag: FlagFilter): Preferences {
  const active = preferences.filters?.[flag] === true;
  return withFilters(preferences, { [flag]: active ? undefined : true });
}

export function nextMinBedrooms(preferences: Preferences): Preferences {
  const current = preferences.filters?.minBedrooms;
  const index = BEDROOM_STEPS.findIndex((step) => step === current);
  return withFilters(preferences, { minBedrooms: BEDROOM_STEPS[index + 1] });
}

export function toggleType(preferences: Preferences, type: HomeType): Preferences {
  const current = preferences.filters?.types ?? [];
  const next = current.includes(type)
    ? current.filter((existing) => existing !== type)
    : [...current, type];
  return withFilters(preferences, { types: next.length > 0 ? next : undefined });
}
