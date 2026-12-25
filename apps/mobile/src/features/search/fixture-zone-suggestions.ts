import { FIXTURE_PLACES, PROVINCES, REGIONS } from '@changehouse/shared';

import type { ZoneSuggestion, ZoneSuggestions } from './zone-suggestions';

const MAX_SUGGESTIONS = 6;

/** Minúsculas, sin tildes ni puntos: «C. Valenciana» y «c valenciana» son lo mismo al buscar. */
const normalize = (text: string) =>
  text
    .normalize('NFD')
    .replaceAll(/\p{Diacritic}/gu, '')
    .replaceAll('.', '')
    .toLowerCase();

const MUNICIPALITIES = PROVINCES.flatMap(({ municipalities }) => municipalities);
/** Las de una comunidad con varias: la única provincia de las demás es la propia comunidad. */
const PROVINCES_WITHIN = REGIONS.filter(({ provinces }) => provinces.length > 1).flatMap(
  ({ provinces }) => provinces,
);

/**
 * Sugerencias de zona de prueba para local y pruebas, sin clave: comunidades, provincias, sus
 * municipios principales y los barrios de los lugares de prueba compartidos con la API. De lo más
 * amplio a lo más concreto, y antes los municipios que empiezan por lo escrito.
 */
export function createFixtureZoneSuggestions(): ZoneSuggestions {
  return {
    suggest: (query) => {
      const wanted = normalize(query.trim());
      const matches = (name: string) => normalize(name).includes(wanted);
      const starts = (name: string) => Number(normalize(name).startsWith(wanted));
      const regions = REGIONS.filter(({ name, aliases }) => [name, ...aliases].some(matches)).map(
        ({ code, name }): ZoneSuggestion => ({
          kind: 'region',
          id: `region:${code}`,
          code,
          label: name,
        }),
      );
      const provinces = PROVINCES_WITHIN.filter(({ name }) => matches(name)).map(
        ({ code, name }): ZoneSuggestion => ({
          kind: 'province',
          id: `province:${code}`,
          code,
          label: name,
        }),
      );
      const municipalities = MUNICIPALITIES.filter(matches)
        .sort((a, b) => starts(b) - starts(a))
        .map((name): ZoneSuggestion => ({
          kind: 'municipality',
          id: `municipality:${name}`,
          label: name,
        }));
      const places = FIXTURE_PLACES.filter(({ areaName }) => matches(areaName)).map(
        (place): ZoneSuggestion => ({
          kind: 'place',
          id: place.placeId,
          label: place.areaName,
          center: place.areaCenter,
        }),
      );
      return Promise.resolve(
        [...regions, ...provinces, ...municipalities, ...places].slice(0, MAX_SUGGESTIONS),
      );
    },
  };
}
