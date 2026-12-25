import i18next from 'i18next';

import { initI18n } from '../../i18n';
import { formatEuros } from '../homes/home-form';
import { summaryText } from './summary';

initI18n();
const { t } = i18next;
const LOW = 15_000_000;
const HIGH = 30_000_000;

describe('summaryText', () => {
  it.each([
    [{}, 'a cualquier precio'],
    [{ minPriceCents: LOW }, `desde ${formatEuros(LOW)}`],
    [{ maxPriceCents: HIGH }, `hasta ${formatEuros(HIGH)}`],
    [{ minPriceCents: LOW, maxPriceCents: HIGH }, `de ${formatEuros(LOW)} a ${formatEuros(HIGH)}`],
  ])('con %j dice «%s»', (prices, expected) => {
    expect(summaryText(t, { municipalities: ['Getafe'], ...prices })).toContain(
      `Buscas en Getafe ${expected}.`,
    );
  });
});
