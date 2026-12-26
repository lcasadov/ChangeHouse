import { borderWidth, useTheme } from '@changehouse/ui';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Link, Text } from '../../ui';
import { placeOf } from '../homes/home-facts';
import type { PublicHome } from './discovery-api';
import { googleMapsLink } from './google-maps';
import { MapPreview } from './MapPreview';

/**
 * Dónde está la vivienda: el mapa con su punto público (la zona, salvo que su dueño muestre el
 * punto exacto), el barrio, el municipio y la provincia. Nunca la dirección postal (RN-08).
 */
export function LocationCard({ location }: Readonly<{ location: PublicHome['location'] }>) {
  const { t } = useTranslation();
  const theme = useTheme();
  const area = t('discovery.detail.location.areaLabel', { area: location.areaName });
  const place = placeOf({ location });
  const note = t(
    location.visibility === 'exact'
      ? 'discovery.detail.location.exactNote'
      : 'discovery.detail.location.note',
  );

  return (
    <View
      style={{
        backgroundColor: theme.color.surface,
        borderColor: theme.color.border,
        borderRadius: theme.radius.lg,
        borderWidth: borderWidth.thin,
        overflow: 'hidden',
      }}
    >
      <MapPreview location={location} />
      <View style={{ gap: theme.space[1], padding: theme.space[3] }}>
        <View
          accessible
          accessibilityRole="text"
          accessibilityLabel={[area, place, note].filter((part) => part !== null).join('. ')}
          style={{ gap: theme.space[1] }}
        >
          <Text variant="bodyStrong" accessible={false}>
            {area}
          </Text>
          <Text tone="textMuted" accessible={false}>
            {note}
          </Text>
        </View>
        <Link label={t('discovery.detail.location.openMap')} href={googleMapsLink(location)} />
      </View>
    </View>
  );
}
