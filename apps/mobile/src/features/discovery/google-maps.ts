import type { PublicHome } from './discovery-api';

type PublicLocation = Pick<PublicHome['location'], 'visibility' | 'point'>;

const MAPS_URL = 'https://www.google.com/maps';
/** Un barrio entero o las calles de alrededor de un punto. */
const AREA_ZOOM = 14;
const POINT_ZOOM = 16;

const coordinates = ({ point }: PublicLocation) => `${String(point.lat)},${String(point.lng)}`;

/**
 * El mapa de Google para incrustar, sin clave. Solo recibe el punto público de la vivienda: si su
 * dueño muestra la zona, se centra en ella sin marcador, que parecería la posición de la casa.
 */
export function googleMapsPreview(location: PublicLocation, language: string): string {
  const exact = location.visibility === 'exact';
  const params = new URLSearchParams({
    [exact ? 'q' : 'll']: coordinates(location),
    z: String(exact ? POINT_ZOOM : AREA_ZOOM),
    hl: language,
    output: 'embed',
  });
  return `${MAPS_URL}?${params.toString()}`;
}

/** El mismo lugar en Google Maps (la app si está instalada; si no, su web). */
export function googleMapsLink(location: PublicLocation): string {
  const place = encodeURIComponent(coordinates(location));
  return location.visibility === 'exact'
    ? `${MAPS_URL}/search/?api=1&query=${place}`
    : `${MAPS_URL}/@?api=1&map_action=map&center=${place}&zoom=${String(AREA_ZOOM)}`;
}
