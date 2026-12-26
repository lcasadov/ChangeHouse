import { themes, touchTarget } from '@changehouse/ui';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { type ComponentRef, useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button, Text } from '../../ui';
import { useFocusRing } from '../../ui/useFocusRing';
import { useReduceMotion } from '../../ui/useReduceMotion';
import type { PublicHome } from './discovery-api';

/** Siempre oscuro, sea cual sea el tema de la app: la foto es lo único que destaca. */
const theme = themes.dark;
/** Cuánto puede faltar, en anchos de foto, para dar por elegida la que se ve al deslizar. */
const SETTLED = 0.05;

export interface PhotoViewerProps {
  photos: PublicHome['photos'];
  title: string;
  /** La foto, desde 0, en la que se abre. */
  initial: number;
  onClose: () => void;
}

interface IconButtonProps {
  icon: 'arrow-back' | 'arrow-forward' | 'close';
  label: string;
  onPress: () => void;
  style?: ViewStyle;
}

function IconButton({ icon, label, onPress, style }: Readonly<IconButtonProps>) {
  const focusRing = useFocusRing();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      onFocus={focusRing.onFocus}
      onBlur={focusRing.onBlur}
      style={[styles.button, style, focusRing.style]}
    >
      <Ionicons accessible={false} name={icon} size={theme.space[5]} color={theme.color.text} />
    </Pressable>
  );
}

interface SlideProps {
  url: string;
  label: string;
  /** Es la que se ve: las vecinas se cargan antes, pero no se anuncian ni muestran su estado. */
  seen: boolean;
}

/** Una foto entera, con aviso mientras carga y la opción de reintentar si falla. */
function Slide({ url, label, seen }: Readonly<SlideProps>) {
  const { t } = useTranslation();
  const [status, setStatus] = useState<'loading' | 'loaded' | 'failed'>('loading');

  if (status === 'failed') {
    return seen ? (
      <View style={styles.failed}>
        <Text accessibilityLiveRegion="polite" style={styles.text}>
          {t('discovery.photos.viewer.failed')}
        </Text>
        <Button
          variant="primary"
          label={t('discovery.photos.viewer.retry')}
          onPress={() => {
            setStatus('loading');
          }}
        />
      </View>
    ) : null;
  }
  return (
    <>
      <Image
        source={{ uri: url }}
        contentFit="contain"
        cachePolicy="memory-disk"
        accessible={seen}
        accessibilityRole="image"
        accessibilityLabel={label}
        aria-hidden={!seen}
        onLoad={() => {
          setStatus('loaded');
        }}
        onError={() => {
          setStatus('failed');
        }}
        style={styles.root}
      />
      {seen && status === 'loading' ? (
        <View
          accessible
          accessibilityRole="progressbar"
          accessibilityLabel={t('discovery.photos.viewer.loading')}
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, styles.loading]}
        >
          <ActivityIndicator size="large" color={theme.color.text} />
        </View>
      ) : null}
    </>
  );
}

/** Las flechas del teclado, donde lo hay: fuera de la web no existe `addEventListener`. */
function useArrowKeys(onStep: (step: 1 | -1) => void) {
  useEffect(() => {
    if (typeof globalThis.addEventListener !== 'function') return undefined;
    const onKeyDown = ({ key }: { key: string }) => {
      if (key === 'ArrowRight') onStep(1);
      if (key === 'ArrowLeft') onStep(-1);
    };
    globalThis.addEventListener('keydown', onKeyDown);
    return () => {
      globalThis.removeEventListener('keydown', onKeyDown);
    };
  }, [onStep]);
}

/**
 * Las fotos de una vivienda a pantalla completa, enteras y sin recortar. Se pasan con los botones,
 * deslizando o con las flechas del teclado; Escape o el gesto de volver lo cierran.
 */
export function PhotoViewer({ photos, title, initial, onClose }: Readonly<PhotoViewerProps>) {
  const { t } = useTranslation();
  const reduceMotion = useReduceMotion();
  const pager = useRef<ComponentRef<typeof ScrollView>>(null);
  const [position, setPosition] = useState(initial);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const last = photos.length - 1;

  const step = useCallback(
    (by: 1 | -1) => {
      setPosition((current) => Math.min(Math.max(current + by, 0), last));
    },
    [last],
  );
  useArrowKeys(step);

  // Sin animación: así la posición no pasa por las fotos intermedias. Tras deslizar no mueve nada
  useEffect(() => {
    pager.current?.scrollTo({ x: position * size.width, animated: false });
  }, [position, size.width]);

  return (
    <Modal
      visible
      animationType={reduceMotion ? 'none' : 'fade'}
      onRequestClose={onClose}
      supportedOrientations={['portrait', 'landscape']}
    >
      <View testID="photo-viewer" accessibilityViewIsModal style={styles.root}>
        <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
          <View style={styles.bar}>
            <Text variant="bodyStrong" accessibilityLiveRegion="polite" style={styles.text}>
              {t('discovery.photos.position', { position: position + 1, total: photos.length })}
            </Text>
            <IconButton icon="close" label={t('discovery.photos.viewer.close')} onPress={onClose} />
          </View>
          <View style={styles.stage}>
            <ScrollView
              ref={pager}
              testID="photo-viewer-pager"
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              scrollEventThrottle={16}
              onLayout={({ nativeEvent: { layout } }) => {
                setSize({ width: layout.width, height: layout.height });
              }}
              onScroll={({ nativeEvent: { contentOffset } }) => {
                if (size.width === 0) return;
                const seen = contentOffset.x / size.width;
                // A medio camino entre dos fotos aún no se ha elegido ninguna
                if (Math.abs(seen - Math.round(seen)) > SETTLED) return;
                setPosition(Math.min(Math.max(Math.round(seen), 0), last));
              }}
              style={styles.root}
            >
              {photos.map((photo, index) => {
                const seen = index === position;
                return (
                  <View key={photo.id} style={size}>
                    {/* Solo la que se ve y sus vecinas: una vivienda puede tener 20 */}
                    {Math.abs(index - position) <= 1 ? (
                      <Slide
                        url={photo.url}
                        seen={seen}
                        label={t('discovery.photos.alt', {
                          position: index + 1,
                          total: photos.length,
                          title,
                        })}
                      />
                    ) : null}
                  </View>
                );
              })}
            </ScrollView>
            {position > 0 ? (
              <IconButton
                icon="arrow-back"
                label={t('discovery.photos.previous')}
                onPress={() => {
                  step(-1);
                }}
                style={styles.previous}
              />
            ) : null}
            {position < last ? (
              <IconButton
                icon="arrow-forward"
                label={t('discovery.photos.next')}
                onPress={() => {
                  step(1);
                }}
                style={styles.next}
              />
            ) : null}
          </View>
        </SafeAreaView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  bar: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    padding: theme.space[3],
  },
  button: {
    alignItems: 'center',
    backgroundColor: theme.color.surface,
    borderRadius: theme.radius.full,
    justifyContent: 'center',
    minHeight: touchTarget,
    minWidth: touchTarget,
  },
  failed: {
    alignItems: 'center',
    flex: 1,
    gap: theme.space[3],
    justifyContent: 'center',
    padding: theme.space[5],
  },
  loading: { alignItems: 'center', justifyContent: 'center' },
  next: { position: 'absolute', right: theme.space[3] },
  previous: { left: theme.space[3], position: 'absolute' },
  root: { backgroundColor: theme.color.bg, flex: 1 },
  stage: { flex: 1, justifyContent: 'center' },
  text: { color: theme.color.text },
});
