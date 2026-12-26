import { borderWidth, contentMaxWidth, touchTarget, useTheme } from '@changehouse/ui';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Badge, EmptyState, Notice, Screen, Text } from '../../ui';
import { useFocusRing } from '../../ui/useFocusRing';
import { placeOf, priceOf } from '../homes/home-facts';
import { useHomeTitle } from '../homes/HomeCard';
import { VppNotice } from '../homes/VppNotice';
import { MoreOptions } from '../moderation/MoreOptions';
import { LoadingView } from '../session/LoadingView';
import { factsOf } from './card-summary';
import { DetailGallery } from './DetailGallery';
import { DiscoveryApiError, type DiscoveryCard, type PublicHome } from './discovery-api';
import { type DetailSection, detailSectionsOf } from './home-details';
import { LocationCard } from './LocationCard';
import { usePublicHome } from './use-discovery-feed';

/** Vuelve a «Explorar»; si se abrió por su dirección web y no hay historial, lleva al inicio. */
function useGoBack() {
  const router = useRouter();
  return () => {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };
}

function BackButton({ onPress }: Readonly<{ onPress: () => void }>) {
  const { t } = useTranslation();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const focusRing = useFocusRing();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('discovery.detail.back')}
      onPress={onPress}
      onFocus={focusRing.onFocus}
      onBlur={focusRing.onBlur}
      style={[
        styles.back,
        {
          backgroundColor: theme.color.photoScrimEnd,
          borderRadius: theme.radius.full,
          left: theme.space[4],
          minHeight: touchTarget,
          minWidth: touchTarget,
          top: insets.top + theme.space[2],
        },
        focusRing.style,
      ]}
    >
      <Ionicons
        accessible={false}
        name="arrow-back"
        size={theme.space[5]}
        color={theme.color.textOnPhoto}
      />
    </Pressable>
  );
}

/** Un apartado de la ficha: los datos con su nombre y las características que la casa tiene. */
function Section({ section }: Readonly<{ section: DetailSection }>) {
  const { t } = useTranslation();
  const theme = useTheme();
  return (
    <View style={{ gap: theme.space[2] }}>
      <Text variant="heading" accessibilityRole="header">
        {section.title}
      </Text>
      {section.rows.map(({ label, value }) => (
        <View
          key={label}
          accessible
          accessibilityRole="text"
          accessibilityLabel={t('discovery.detail.value', { label, value })}
          style={[
            styles.dataRow,
            {
              borderBottomWidth: borderWidth.thin,
              borderColor: theme.color.border,
              gap: theme.space[3],
              paddingVertical: theme.space[2],
            },
          ]}
        >
          <Text tone="textMuted" accessible={false}>
            {label}
          </Text>
          <Text variant="bodyStrong" accessible={false} style={styles.dataValue}>
            {value}
          </Text>
        </View>
      ))}
      {section.tags.length > 0 ? (
        <View style={[styles.row, { gap: theme.space[2] }]}>
          {section.tags.map((tag) => (
            <Badge key={tag} tone="neutral" icon="checkmark" label={tag} />
          ))}
        </View>
      ) : null}
    </View>
  );
}

/** De quién es la casa: su nombre visible y cuándo se comparte lo demás (RN-08). */
function Owner({ name }: Readonly<{ name: string }>) {
  const { t } = useTranslation();
  const theme = useTheme();
  return (
    <View style={[styles.owner, { gap: theme.space[3] }]}>
      <Ionicons
        accessible={false}
        name="person-circle-outline"
        size={theme.space[7]}
        color={theme.color.primary}
      />
      <View style={styles.ownerText}>
        <Text variant="caption" tone="textMuted">
          {t('discovery.detail.owner.title')}
        </Text>
        <Text variant="bodyStrong">{name}</Text>
        <Text variant="caption" tone="textMuted">
          {t('discovery.detail.owner.note')}
        </Text>
      </View>
    </View>
  );
}

interface DetailProps {
  home: PublicHome;
  /** El nombre visible del propietario, cuando la API ha respondido. */
  ownerName: string | undefined;
  fitsOwnerSearch: DiscoveryCard['fitsOwnerSearch'];
}

function Detail({ home, ownerName, fitsOwnerSearch }: Readonly<DetailProps>) {
  const { t } = useTranslation();
  const theme = useTheme();
  const goBack = useGoBack();
  const insets = useSafeAreaInsets();
  const title = useHomeTitle(home);
  const place = placeOf(home);

  return (
    <View style={[styles.root, { backgroundColor: theme.color.bg }]}>
      <ScrollView
        contentContainerStyle={{
          gap: theme.space[4],
          paddingBottom: insets.bottom + theme.space[6],
          paddingTop: insets.top + theme.space[7],
        }}
      >
        <DetailGallery home={home} title={title} />
        <View
          style={[
            styles.content,
            { gap: theme.space[4], maxWidth: contentMaxWidth.reading, padding: theme.space[4] },
          ]}
        >
          <View style={{ gap: theme.space[1] }}>
            <Text variant="title" accessibilityRole="header">
              {title}
            </Text>
            {place ? <Text tone="textMuted">{place}</Text> : null}
            <Text variant="title">{priceOf(t, home)}</Text>
          </View>
          <MoreOptions subject={title} report={{ type: 'home', id: home.id }} />
          {fitsOwnerSearch === false ? (
            <Notice tone="info">{t('discovery.fit.detail')}</Notice>
          ) : null}
          <View style={[styles.row, { columnGap: theme.space[4], rowGap: theme.space[1] }]}>
            {factsOf(t, home).map((fact) => (
              <Text key={fact.key} variant="bodyStrong">
                {fact.text}
              </Text>
            ))}
          </View>
          <VppNotice regime={home.regime} maxLegalPriceCents={home.vppMaxLegalPriceCents} />
          {ownerName ? <Owner name={ownerName} /> : null}
          {detailSectionsOf(t, home).map((section) => (
            <Section key={section.title} section={section} />
          ))}
          <View style={{ gap: theme.space[3] }}>
            <Text variant="heading" accessibilityRole="header">
              {t('discovery.detail.location.title')}
            </Text>
            <LocationCard location={home.location} />
          </View>
        </View>
      </ScrollView>
      <BackButton onPress={goBack} />
    </View>
  );
}

/**
 * La ficha de una vivienda ajena: todas las fotos, el precio, el propietario, los datos por
 * apartados y su ubicación pública en el mapa (nunca la dirección). Se abre con la tarjeta ya
 * cargada o, desde su dirección web, con lo que responde la API.
 */
export function DiscoveryDetailScreen({ homeId }: Readonly<{ homeId: string }>) {
  const { t } = useTranslation();
  const goBack = useGoBack();
  const { cached, query } = usePublicHome(homeId);
  const home = cached ?? query.data;

  if (home) {
    return (
      <Detail
        home={home}
        ownerName={query.data?.ownerName}
        fitsOwnerSearch={cached?.fitsOwnerSearch ?? null}
      />
    );
  }
  if (!query.isError) return <LoadingView />;

  const gone = query.error instanceof DiscoveryApiError && query.error.kind === 'not-found';
  return (
    <Screen>
      <EmptyState
        icon={gone ? 'home-outline' : 'cloud-offline-outline'}
        title={t(gone ? 'discovery.detail.goneTitle' : 'discovery.detail.loadFailedTitle')}
        description={t(gone ? 'discovery.detail.gone' : 'discovery.detail.loadFailed')}
        action={
          gone
            ? { label: t('discovery.detail.back'), onPress: goBack }
            : {
                label: t('discovery.detail.retry'),
                onPress: () => {
                  query.refetch().catch(() => undefined);
                },
              }
        }
        {...(gone
          ? {}
          : { secondaryAction: { label: t('discovery.detail.back'), onPress: goBack } })}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  back: { alignItems: 'center', justifyContent: 'center', position: 'absolute' },
  content: { alignSelf: 'center', width: '100%' },
  dataRow: { flexDirection: 'row', justifyContent: 'space-between' },
  dataValue: { flexShrink: 1, textAlign: 'right' },
  owner: { alignItems: 'center', flexDirection: 'row' },
  ownerText: { flex: 1 },
  root: { flex: 1 },
  row: { alignItems: 'center', flexDirection: 'row', flexWrap: 'wrap' },
});
