import { DEMO_PLACES, FIXTURE_PLACES, provinceOfAddress } from '@changehouse/shared';

import type { PlaceResolver } from '../../application/home/place-resolver.js';
import type { HomeLocation } from '../../domain/home/home.js';

const PLACES = new Map([...FIXTURE_PLACES, ...DEMO_PLACES].map((place) => [place.placeId, place]));

/**
 * Resolutor de lugares de prueba, sin red ni clave: usa el catálogo `FIXTURE_PLACES` de
 * `@changehouse/shared`, el mismo que ofrece la app como sugerencias cuando no hay clave de
 * Google, y las direcciones de los datos de prueba (`DEMO_PLACES`). Solo se usa en local y en las pruebas; en Cloud Run rige `GooglePlaceResolver`.
 */
export class FixturePlaceResolver implements PlaceResolver {
  resolve(placeId: string): Promise<HomeLocation | null> {
    const place = PLACES.get(placeId);
    if (!place) return Promise.resolve(null);
    const provinceCode = provinceOfAddress(place.formatted);
    return Promise.resolve({
      exact: place.exact,
      areaName: place.areaName,
      areaCenter: place.areaCenter,
      municipality: place.municipality,
      ...(provinceCode === undefined ? {} : { provinceCode }),
    });
  }
}
