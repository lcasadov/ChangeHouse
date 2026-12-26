import { useTranslation } from 'react-i18next';

import { AMBIENT, EmptyState } from '../../ui';

export interface EndOfFeedProps {
  /** Sin definir cuando ya se busca en toda España: no hay zona que ampliar. */
  onWidenZone: (() => void) | undefined;
  onAdjustCompensation: () => void;
}

/** Sin más viviendas: explica por qué y ofrece lo que sí amplía la búsqueda. */
export function EndOfFeed({ onWidenZone, onAdjustCompensation }: Readonly<EndOfFeedProps>) {
  const { t } = useTranslation();
  const adjustPrice = { label: t('discovery.end.adjustPrice'), onPress: onAdjustCompensation };
  return (
    <EmptyState
      icon="compass-outline"
      image={AMBIENT.emptyExplore}
      title={t('discovery.end.title')}
      description={t(
        onWidenZone ? 'discovery.end.description' : 'discovery.end.descriptionAnywhere',
      )}
      {...(onWidenZone
        ? {
            action: { label: t('discovery.end.widenZone'), onPress: onWidenZone },
            secondaryAction: adjustPrice,
          }
        : { action: adjustPrice })}
    />
  );
}
