import { type Province, PROVINCES, type Region, REGIONS } from '@changehouse/shared';

import {
  addMunicipality,
  type Preferences,
  removeMunicipality,
  sameName,
  type ZoneRef,
} from './preferences';

/** Las comunidades por orden alfabético, como se buscan en una lista. */
export const SORTED_REGIONS: readonly Region[] = [...REGIONS].sort((a, b) =>
  a.name.localeCompare(b.name, 'es'),
);

export const regionOf = (code: string): Region | undefined =>
  REGIONS.find((region) => region.code === code);
export const provinceOf = (code: string): Province | undefined =>
  PROVINCES.find((province) => province.code === code);

const codesOf = (provinces: readonly Province[]) => provinces.map(({ code }) => code);
const regionWith = (province: Province) =>
  REGIONS.find((region) => region.provinces.includes(province));

/** Fija las provincias; sin ninguna, el campo desaparece del documento en lugar de viajar vacío. */
function withProvinces(preferences: Preferences, provinces: readonly string[]): Preferences {
  const rest = { ...preferences };
  delete rest.provinces;
  return provinces.length === 0 ? rest : { ...rest, provinces: [...provinces] };
}

const without = (preferences: Preferences, codes: readonly string[]) =>
  withProvinces(
    preferences,
    (preferences.provinces ?? []).filter((code) => !codes.includes(code)),
  );

/** Añade provincias enteras; sus municipios ya van incluidos y se quitan de la lista. */
function withWhole(preferences: Preferences, provinces: readonly Province[]): Preferences {
  const codes = codesOf(provinces);
  const inside = new Set(provinces.flatMap(({ municipalities }) => municipalities));
  const kept = (preferences.municipalities ?? []).filter((name) => !inside.has(name));
  const others = without(preferences, codes).provinces ?? [];
  return withProvinces({ ...preferences, municipalities: kept }, [...others, ...codes]);
}

/** Qué hay elegido: una comunidad cuenta solo si están todas sus provincias. */
export function zoneCoverage(preferences: Preferences) {
  const provinces = new Set(preferences.provinces);
  const municipalities = preferences.municipalities ?? [];
  return {
    region: (code: string) =>
      regionOf(code)?.provinces.every((p) => provinces.has(p.code)) ?? false,
    province: (code: string) => provinces.has(code),
    municipality: (name: string) => municipalities.some((existing) => sameName(existing, name)),
  };
}

/** Lo que se quita al concretar dentro de una provincia: la comunidad entera si lo estaba, o solo ella. */
function broaderThan(preferences: Preferences, province: Province): string[] {
  const region = regionWith(province);
  return region && zoneCoverage(preferences).region(region.code)
    ? codesOf(region.provinces)
    : [province.code];
}

export function addRegion(preferences: Preferences, code: string): Preferences {
  const region = regionOf(code);
  return region ? withWhole(preferences, region.provinces) : preferences;
}

export function addProvince(preferences: Preferences, code: string): Preferences {
  const province = provinceOf(code);
  if (!province) return preferences;
  return withWhole(without(preferences, broaderThan(preferences, province)), [province]);
}

/** Añade un municipio; si su provincia o su comunidad estaban enteras, la zona se acota a él. */
export function pickMunicipality(preferences: Preferences, name: string): Preferences {
  const province = PROVINCES.find(({ municipalities }) =>
    municipalities.some((known) => sameName(known, name)),
  );
  const narrowed = province
    ? without(preferences, broaderThan(preferences, province))
    : preferences;
  return addMunicipality(narrowed, name);
}

export function toggleRegion(preferences: Preferences, code: string): Preferences {
  return zoneCoverage(preferences).region(code)
    ? without(preferences, codesOf(regionOf(code)?.provinces ?? []))
    : addRegion(preferences, code);
}

/** Con la comunidad entera elegida, pulsar una de sus provincias acota la zona a ella. */
export function toggleProvince(preferences: Preferences, code: string): Preferences {
  const covers = zoneCoverage(preferences);
  const province = provinceOf(code);
  const region = province && regionWith(province);
  const narrows = region && region.provinces.length > 1 && covers.region(region.code);
  return covers.province(code) && !narrows
    ? without(preferences, [code])
    : addProvince(preferences, code);
}

export function toggleMunicipality(preferences: Preferences, name: string): Preferences {
  return zoneCoverage(preferences).municipality(name)
    ? removeMunicipality(preferences, name)
    : pickMunicipality(preferences, name);
}

type WholeZone = Extract<ZoneRef, { code: string }>;

/** Las comunidades enteras y, de las demás, las provincias sueltas; en el orden del catálogo. */
export function zoneRefs(preferences: Preferences): WholeZone[] {
  const covers = zoneCoverage(preferences);
  return REGIONS.flatMap((region): WholeZone[] => {
    if (covers.region(region.code)) return [{ kind: 'region', code: region.code }];
    return region.provinces
      .filter(({ code }) => covers.province(code))
      .map(({ code }) => ({ kind: 'province', code }));
  });
}

export function removeZone(preferences: Preferences, zone: ZoneRef): Preferences {
  if (zone.kind === 'region') return toggleRegion(preferences, zone.code);
  if (zone.kind === 'province') return without(preferences, [zone.code]);
  if (zone.kind === 'municipality') return removeMunicipality(preferences, zone.name);
  const rest = { ...preferences };
  delete rest.center;
  delete rest.radiusKm;
  return rest;
}
