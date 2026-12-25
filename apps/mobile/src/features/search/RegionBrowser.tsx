import type { Province, Region } from '@changehouse/shared';
import { useTheme } from '@changehouse/ui';
import { type ReactNode, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Button, Chip, Text } from '../../ui';
import type { Preferences } from './preferences';
import {
  SORTED_REGIONS,
  toggleMunicipality,
  toggleProvince,
  toggleRegion,
  zoneCoverage,
} from './regions';

export interface RegionBrowserProps {
  preferences: Preferences;
  /** El documento con la zona cambiada. */
  onChange: (next: Preferences) => void;
  /** Se ha elegido una comunidad o una provincia entera: ya no hace falta seguir bajando. */
  onDone: () => void;
}

interface LevelProps {
  title: string;
  hint?: string;
  onBack?: () => void;
  children: ReactNode;
}

/** Un paso del recorrido: dónde se está, cómo volver y qué se puede elegir. */
function Level({ title, hint, onBack, children }: Readonly<LevelProps>) {
  const { t } = useTranslation();
  const theme = useTheme();
  return (
    <View style={{ gap: theme.space[2] }}>
      <View style={[styles.header, { gap: theme.space[2] }]}>
        <Text variant="label" accessibilityRole="header" style={styles.title}>
          {title}
        </Text>
        {onBack ? (
          <Button variant="ghost" label={t('search.regions.back')} onPress={onBack} />
        ) : null}
      </View>
      {hint ? (
        <Text variant="caption" tone="textMuted">
          {hint}
        </Text>
      ) : null}
      <View style={[styles.options, { gap: theme.space[2] }]}>{children}</View>
    </View>
  );
}

/**
 * Recorrido «comunidad → provincia → municipio»: se puede parar en cualquier paso y elegir la zona
 * entera, o marcar varios municipios. Una comunidad de una sola provincia pasa directa a sus municipios.
 */
export function RegionBrowser({ preferences, onChange, onDone }: Readonly<RegionBrowserProps>) {
  const { t } = useTranslation();
  const [region, setRegion] = useState<Region | null>(null);
  const [province, setProvince] = useState<Province | null>(null);
  const covers = zoneCoverage(preferences);

  /** Elegir la zona entera termina el recorrido; quitarla, no. */
  const toggleWhole = (next: Preferences, chosen: boolean) => {
    onChange(next);
    if (chosen) onDone();
  };

  if (region === null) {
    return (
      <Level title={t('search.regions.chooseRegion')}>
        {SORTED_REGIONS.map((option) => (
          <Chip
            key={option.code}
            kind="toggle"
            label={option.name}
            selected={covers.region(option.code)}
            onChange={() => {
              setRegion(option);
            }}
          />
        ))}
      </Level>
    );
  }

  const wholeRegion = (
    <Chip
      kind="toggle"
      label={t('search.regions.wholeRegion')}
      selected={covers.region(region.code)}
      onChange={(chosen) => {
        toggleWhole(toggleRegion(preferences, region.code), chosen);
      }}
    />
  );
  const [onlyProvince, ...moreProvinces] = region.provinces;
  const single = moreProvinces.length === 0;
  const current = single ? onlyProvince : province;

  if (!current) {
    return (
      <Level
        title={region.name}
        hint={t('search.regions.chooseProvince')}
        onBack={() => {
          setRegion(null);
        }}
      >
        {wholeRegion}
        {region.provinces.map((option) => (
          <Chip
            key={option.code}
            kind="toggle"
            label={option.name}
            selected={covers.province(option.code)}
            onChange={() => {
              setProvince(option);
            }}
          />
        ))}
      </Level>
    );
  }

  return (
    <Level
      title={single ? region.name : t('search.zone.province', { name: current.name })}
      hint={t('search.regions.chooseMunicipality')}
      onBack={() => {
        if (single) setRegion(null);
        else setProvince(null);
      }}
    >
      {single ? (
        wholeRegion
      ) : (
        <Chip
          kind="toggle"
          label={t('search.regions.wholeProvince')}
          selected={covers.province(current.code) && !covers.region(region.code)}
          onChange={(chosen) => {
            toggleWhole(toggleProvince(preferences, current.code), chosen);
          }}
        />
      )}
      {current.municipalities.map((name) => (
        <Chip
          key={name}
          kind="toggle"
          label={name}
          selected={covers.municipality(name)}
          onChange={() => {
            onChange(toggleMunicipality(preferences, name));
          }}
        />
      ))}
    </Level>
  );
}

const styles = StyleSheet.create({
  header: { alignItems: 'center', flexDirection: 'row' },
  options: { flexDirection: 'row', flexWrap: 'wrap' },
  title: { flex: 1 },
});
