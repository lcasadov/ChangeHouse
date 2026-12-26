import type { TFunction } from 'i18next';

import type { FeatureFlag } from '../homes/home-form';
import type { PublicHome } from './discovery-api';

export interface DetailSection {
  title: string;
  rows: { label: string; value: string }[];
  /** Lo que la vivienda tiene y se dice solo con su nombre: chimenea, terraza… */
  tags: string[];
}

type Row = [label: string, value: string | null | undefined];
type Features = NonNullable<PublicHome['features']>;

function heatingOf(t: TFunction, { heating, heatingEnergy }: Features): string | undefined {
  if (heating && heatingEnergy) {
    return t(`homes.heatingWithEnergy.${heatingEnergy}`, {
      heating: t(`homes.heating.${heating}`),
    });
  }
  if (heatingEnergy) return t(`homes.heatingEnergy.${heatingEnergy}`);
  return heating ? t(`homes.heating.${heating}`) : undefined;
}

/**
 * Todos los datos que constan de una vivienda, por apartados. Lo que su dueño no ha indicado no
 * aparece: las características solo guardan lo marcado, así que su ausencia no es un «no».
 */
export function detailSectionsOf(t: TFunction, home: PublicHome): DetailSection[] {
  const features = home.features ?? {};
  const yesNo = (value: boolean | null | undefined) =>
    typeof value === 'boolean' ? t(value ? 'homes.summary.yes' : 'homes.summary.no') : null;
  const area = (value: number | null) =>
    value === null ? null : t('discovery.card.m2', { value });
  const section = (title: string, rows: Row[], flags: FeatureFlag[]): DetailSection => ({
    title,
    rows: rows.flatMap(([label, value]) => (value ? [{ label, value }] : [])),
    tags: flags
      .filter((flag) => features[flag] === true)
      .map((flag) => t(`homes.features.${flag}`)),
  });

  return [
    section(
      t('discovery.detail.sections.building'),
      [
        [t('homes.form.type'), t(`homes.type.${home.type}`)],
        [t('homes.summary.regime'), t(`homes.regime.${home.regime}`)],
        [t('homes.summary.yearBuilt'), home.yearBuilt?.toString()],
        [
          t('homes.form.condition'),
          features.condition && t(`homes.condition.${features.condition}`),
        ],
        [t('homes.summary.floor'), home.floor],
        [t('homes.fields.hasLift'), yesNo(home.hasLift)],
        [t('homes.summary.energyRating'), home.energyRating],
      ],
      ['accessible'],
    ),
    section(
      t('discovery.detail.sections.interior'),
      [
        [t('homes.fields.usefulM2'), area(home.usefulM2)],
        [t('homes.fields.builtM2'), area(home.builtM2)],
        [t('homes.fields.bedrooms'), home.bedrooms?.toString()],
        [t('homes.fields.bathrooms'), home.bathrooms?.toString()],
        [t('homes.fields.storageRoom'), yesNo(home.storageRoom)],
      ],
      ['fireplace', 'builtInWardrobes'],
    ),
    section(
      t('discovery.detail.sections.climate'),
      [[t('homes.form.heating'), heatingOf(t, features)]],
      ['airConditioning'],
    ),
    section(
      t('discovery.detail.sections.exterior'),
      [[t('homes.fields.garage'), yesNo(home.garage)]],
      ['exterior', 'terrace', 'balcony', 'garden', 'communalPool', 'privatePool'],
    ),
  ].filter(({ rows, tags }) => rows.length > 0 || tags.length > 0);
}
