import { i18next } from '../../i18n';
import { formatEuros } from './home-form';
import { placeOf, priceOf } from './home-facts';

const t = i18next.t.bind(i18next);
const at = (municipality: string | null, provinceCode: string | null) => ({
  location: { municipality, provinceCode },
});

describe('priceOf', () => {
  it('un rango con los dos importes y uno solo si coinciden', () => {
    expect(priceOf(t, { valueMinCents: 85_000_000, valueMaxCents: 95_000_000 })).toBe(
      `${formatEuros(85_000_000)} – ${formatEuros(95_000_000)}`,
    );
    expect(priceOf(t, { valueMinCents: 23_000_000, valueMaxCents: 23_000_000 })).toBe(
      formatEuros(23_000_000),
    );
  });

  it.each([
    [null, 23_000_000],
    [23_000_000, null],
    [null, null],
  ])('sin el rango completo (%s, %s) lo dice en lugar de inventar un precio', (min, max) => {
    expect(priceOf(t, { valueMinCents: min, valueMaxCents: max })).toBe(t('homes.price.unknown'));
  });
});

describe('placeOf', () => {
  it.each([
    [at('Alcalá de Henares', '28'), 'Alcalá de Henares, Madrid'],
    [at('Madrid', '28'), 'Madrid'],
    [at('Leganés', null), 'Leganés'],
    [at(null, '28'), 'Madrid'],
    [at('Leganés', '99'), 'Leganés'],
    [at(null, null), null],
  ])('%j es %s', (home, expected) => {
    expect(placeOf(home)).toBe(expected);
  });
});
