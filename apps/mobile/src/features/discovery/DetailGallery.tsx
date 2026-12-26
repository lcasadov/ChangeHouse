import { contentMaxWidth, touchTarget, useTheme } from '@changehouse/ui';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';

import { Text } from '../../ui';
import { useFocusRing } from '../../ui/useFocusRing';
import { useReduceMotion } from '../../ui/useReduceMotion';
import { photosOf } from '../homes/home-photos';
import { PhotoPlaceholder } from '../homes/HomeCover';
import type { PublicHome } from './discovery-api';
import { PhotoViewer } from './PhotoViewer';

/** Cada foto ocupa casi todo el ancho: la siguiente asoma para invitar a deslizar. */
const PHOTO_WIDTH_RATIO = 0.88;
const PHOTO_ASPECT_RATIO = 4 / 3;

export interface DetailGalleryProps {
  home: PublicHome;
  title: string;
}

/**
 * Todas las fotos de la vivienda, a sangre y deslizables, cada una con su texto alternativo. Pulsar
 * una, o el botón, las abre a pantalla completa.
 */
export function DetailGallery({ home, title }: Readonly<DetailGalleryProps>) {
  const { t } = useTranslation();
  const theme = useTheme();
  const reduceMotion = useReduceMotion();
  const { width } = useWindowDimensions();
  const focusRing = useFocusRing();
  const [openAt, setOpenAt] = useState<number | null>(null);
  const photos = photosOf(home);
  if (photos.length === 0) return <PhotoPlaceholder />;

  const openLabel = t('discovery.photos.viewer.open', { count: photos.length });
  const photoWidth = Math.min(width, contentMaxWidth.reading) * PHOTO_WIDTH_RATIO;
  return (
    <View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        snapToInterval={photoWidth + theme.space[2]}
        decelerationRate="fast"
        contentContainerStyle={{ gap: theme.space[2], paddingHorizontal: theme.space[4] }}
      >
        {photos.map((photo, index) => (
          // Un atajo para el dedo y el ratón: el control que se anuncia es «Ver las fotos»
          <Pressable
            key={photo.id}
            accessible={false}
            focusable={false}
            onPress={() => {
              setOpenAt(index);
            }}
          >
            <Image
              source={{ uri: photo.url }}
              contentFit="cover"
              cachePolicy="memory-disk"
              transition={reduceMotion ? 0 : theme.motion.fast}
              accessible
              accessibilityRole="image"
              accessibilityLabel={t('discovery.photos.alt', {
                position: index + 1,
                total: photos.length,
                title,
              })}
              style={{
                aspectRatio: PHOTO_ASPECT_RATIO,
                backgroundColor: theme.color.surfaceMuted,
                borderRadius: theme.radius.lg,
                width: photoWidth,
              }}
            />
          </Pressable>
        ))}
      </ScrollView>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={openLabel}
        onPress={() => {
          setOpenAt(0);
        }}
        onFocus={focusRing.onFocus}
        onBlur={focusRing.onBlur}
        style={[
          styles.open,
          {
            backgroundColor: theme.color.surface,
            borderRadius: theme.radius.full,
            bottom: theme.space[3],
            gap: theme.space[2],
            left: theme.space[6],
            minHeight: touchTarget,
            paddingHorizontal: theme.space[4],
          },
          focusRing.style,
        ]}
      >
        <Ionicons
          accessible={false}
          name="images-outline"
          size={theme.space[5]}
          color={theme.color.text}
        />
        <Text variant="bodyStrong" accessible={false}>
          {openLabel}
        </Text>
      </Pressable>
      {openAt === null ? null : (
        <PhotoViewer
          photos={photos}
          title={title}
          initial={openAt}
          onClose={() => {
            setOpenAt(null);
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  open: { alignItems: 'center', flexDirection: 'row', position: 'absolute' },
});
