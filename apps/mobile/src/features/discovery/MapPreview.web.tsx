import { useTranslation } from 'react-i18next';

import { googleMapsPreview } from './google-maps';
import type { MapPreviewProps } from './MapPreview';

/**
 * El mapa de Google en la web, incrustado sin clave. Va aislado (`sandbox`) y sin decir a Google
 * desde qué ficha se carga; `firebase.json` solo permite este origen en un marco.
 */
export function MapPreview({ location }: Readonly<MapPreviewProps>) {
  const { t, i18n } = useTranslation();
  return (
    <iframe
      src={googleMapsPreview(location, i18n.language)}
      title={t('discovery.detail.location.mapTitle', { area: location.areaName })}
      loading="lazy"
      referrerPolicy="no-referrer"
      sandbox="allow-scripts allow-same-origin allow-popups"
      style={{ aspectRatio: '16 / 9', border: 0, display: 'block', width: '100%' }}
    />
  );
}
