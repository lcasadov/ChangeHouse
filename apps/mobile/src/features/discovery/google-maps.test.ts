import { googleMapsLink, googleMapsPreview } from './google-maps';

const POINT = { lat: 40.4817, lng: -3.3641 };

describe('mapa de Google', () => {
  it('con la ubicación exacta señala el punto', () => {
    const url = new URL(googleMapsPreview({ visibility: 'exact', point: POINT }, 'es'));

    expect(url.origin + url.pathname).toBe('https://www.google.com/maps');
    expect(url.searchParams.get('q')).toBe('40.4817,-3.3641');
    expect(url.searchParams.get('output')).toBe('embed');
    expect(url.searchParams.get('hl')).toBe('es');
  });

  it('Scenario: Ubicación por zona - centra el barrio, sin marcador que parezca la casa y más lejos', () => {
    const area = new URL(googleMapsPreview({ visibility: 'area', point: POINT }, 'es'));
    const exact = new URL(googleMapsPreview({ visibility: 'exact', point: POINT }, 'es'));

    expect(area.searchParams.get('ll')).toBe('40.4817,-3.3641');
    expect(area.searchParams.has('q')).toBe(false);
    expect(Number(area.searchParams.get('z'))).toBeLessThan(Number(exact.searchParams.get('z')));
  });

  it('el enlace abre Google Maps: el punto si es exacto y solo la zona si no', () => {
    expect(googleMapsLink({ visibility: 'exact', point: POINT })).toBe(
      'https://www.google.com/maps/search/?api=1&query=40.4817%2C-3.3641',
    );
    expect(googleMapsLink({ visibility: 'area', point: POINT })).toBe(
      'https://www.google.com/maps/@?api=1&map_action=map&center=40.4817%2C-3.3641&zoom=14',
    );
  });
});
