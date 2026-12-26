import { borderWidth, useTheme } from '@changehouse/ui';
import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, View } from 'react-native';

import { Text } from '../../ui';
import type { PublicHome } from './discovery-api';

export interface MapPreviewProps {
  location: PublicHome['location'];
}

/**
 * La ubicación pública en el móvil: un plano esquemático con el nombre de la zona. Incrustar aquí un
 * mapa exige una dependencia nativa y una clave de Google; el mapa se abre con el enlace de la
 * ficha. En la web lo sustituye `MapPreview.web.tsx`.
 */
export function MapPreview({ location }: Readonly<MapPreviewProps>) {
  const theme = useTheme();
  return (
    <View style={[styles.plan, { backgroundColor: theme.color.surfaceMuted, gap: theme.space[2] }]}>
      <View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          styles.streets,
          { borderColor: theme.color.border, borderWidth: borderWidth.thick },
        ]}
      />
      <Ionicons
        accessible={false}
        name="location"
        size={theme.space[7]}
        color={theme.color.primary}
      />
      <Text variant="heading" accessible={false}>
        {location.areaName}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  plan: { alignItems: 'center', aspectRatio: 16 / 9, justifyContent: 'center', width: '100%' },
  streets: { borderStyle: 'dashed' },
});
