import { screen } from '@testing-library/react-native';

import { renderThemed } from '../../test-utils';
import { googleMapsPreview } from './google-maps';
import { MapPreview } from './MapPreview.web';

const LOCATION = {
  visibility: 'area',
  point: { lat: 40.4817, lng: -3.3641 },
  areaName: 'Centro histórico',
  municipality: 'Alcalá de Henares',
  provinceCode: '28',
} as const;

describe('MapPreview en la web', () => {
  it('incrusta el mapa de Google aislado, con título y sin decir desde qué página se carga', async () => {
    await renderThemed(<MapPreview location={LOCATION} />);

    const frame = screen.getByTestId('google-map');
    expect(frame.type).toBe('iframe');
    expect(frame.props).toMatchObject({
      src: googleMapsPreview(LOCATION, 'es-ES'),
      title: 'Mapa de Centro histórico',
      loading: 'lazy',
      referrerPolicy: 'no-referrer',
      sandbox: 'allow-scripts allow-same-origin allow-popups',
    });
  });
});
