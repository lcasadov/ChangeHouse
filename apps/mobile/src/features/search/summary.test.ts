import i18next from 'i18next';

import { initI18n } from '../../i18n';
import { formatEuros } from '../homes/home-form';
import { summaryText, zonesText } from './summary';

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

describe('zonesText', () => {
  it('Scenario: Comunidad entera - nombra la comunidad, no sus provincias', () => {
    expect(zonesText(t, { provinces: ['03', '12', '46'] })).toBe('Comunitat Valenciana');
  });

  it('sin zona es toda España', () => {
    expect(zonesText(t, { municipalities: [] })).toBe('toda España');
  });

  it('distingue la provincia del municipio que se llama igual', () => {
    expect(zonesText(t, { provinces: ['29'], municipalities: ['Sevilla'] })).toBe(
      'Provincia de Málaga, Sevilla',
    );
  });
});
