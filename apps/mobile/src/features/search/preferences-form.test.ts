import { buildInput, errorsFromApi, formFromPreferences } from './preferences-form';
import { SearchPreferencesApiError } from './search-preferences-api';

const SAVED = {
  municipalities: ['Getafe'],
  filters: { minBedrooms: 3, minUsefulM2: 80.5 },
  minPriceCents: 15_000_000,
  maxPriceCents: 30_000_000,
};

describe('formFromPreferences', () => {
  it('sin preferencias previas parte vacío: los dos precios en blanco son todos los precios', () => {
    const form = formFromPreferences(null);

    expect(form).toEqual({
      draft: { municipalities: [], filters: {} },
      minPrice: '',
      maxPrice: '',
      minUsefulM2: '',
    });
  });

  it('muestra los precios en euros con formato es-ES y los metros con coma decimal', () => {
    const form = formFromPreferences(SAVED);

    expect(form.minPrice).toBe('150.000');
    expect(form.maxPrice).toBe('300.000');
    expect(form.minUsefulM2).toBe('80,5');
  });

  it('un límite sin guardar se muestra en blanco', () => {
    expect(
      formFromPreferences({ municipalities: ['Getafe'], maxPriceCents: 1_000_000 }),
    ).toMatchObject({
      minPrice: '',
      maxPrice: '10.000',
    });
  });
});

describe('buildInput', () => {
  it('convierte los euros escritos a céntimos y conserva el resto del documento', () => {
    const form = { ...formFromPreferences(SAVED), minPrice: '125.000', maxPrice: '250.000,50 €' };

    expect(buildInput(form)).toEqual({
      ok: true,
      input: { ...SAVED, minPriceCents: 12_500_000, maxPriceCents: 25_000_050 },
    });
  });

  it('Scenario: Sin precio - vaciar los dos campos quita los límites del documento', () => {
    const result = buildInput({ ...formFromPreferences(SAVED), minPrice: '', maxPrice: ' ' });

    expect(result).toEqual({
      ok: true,
      input: { municipalities: SAVED.municipalities, filters: SAVED.filters },
    });
  });

  it('Scenario: Solo un límite - se envía únicamente el que se ha escrito', () => {
    const result = buildInput({ ...formFromPreferences(SAVED), minPrice: '' });

    expect(result).toMatchObject({ ok: true, input: { maxPriceCents: 30_000_000 } });
    expect(result.ok && result.input).not.toHaveProperty('minPriceCents');
  });

  it('sin metros mínimos no envía el filtro', () => {
    const result = buildInput({ ...formFromPreferences(SAVED), minUsefulM2: '' });

    expect(result).toMatchObject({ ok: true });
    expect(result.ok && result.input.filters).not.toHaveProperty('minUsefulM2');
  });

  it('sin zona señala la zona y no valida más', () => {
    const form = formFromPreferences(null);

    expect(buildInput(form)).toEqual({
      ok: false,
      errors: { zone: true },
    });
  });

  it('señala los precios que no son un importe', () => {
    const result = buildInput({
      ...formFromPreferences(SAVED),
      minPrice: 'poco',
      maxPrice: 'mucho',
    });

    expect(result).toEqual({ ok: false, errors: { minPrice: true, maxPrice: true } });
  });

  it('señala unos metros mínimos no válidos', () => {
    const result = buildInput({ ...formFromPreferences(SAVED), minUsefulM2: 'ochenta' });

    expect(result).toEqual({ ok: false, errors: { minUsefulM2: true } });
  });

  it('Scenario: Rango de precio al revés - se señala sin llamar a la API', () => {
    const form = { ...formFromPreferences(SAVED), minPrice: '300.000', maxPrice: '150.000' };

    expect(buildInput(form)).toEqual({ ok: false, errors: { priceRange: true } });
  });

  it('un precio hasta desmesurado se señala como importe no válido, no como un rango al revés', () => {
    const form = { ...formFromPreferences(SAVED), minPrice: '', maxPrice: '100000000000000' };

    expect(buildInput(form)).toEqual({ ok: false, errors: { maxPrice: true } });
  });

  it('un radio fuera de 0–200 km se señala', () => {
    const form = formFromPreferences({
      ...SAVED,
      municipalities: [],
      center: { lat: 40, lng: -3 },
      radiusKm: 201,
    });

    expect(buildInput(form)).toEqual({ ok: false, errors: { radius: true } });
  });
});

describe('errorsFromApi', () => {
  it.each([
    [new SearchPreferencesApiError('incomplete', ['municipalities']), { zone: true }],
    [new SearchPreferencesApiError('invalid', ['maxPriceCents']), { maxPrice: true }],
    [new SearchPreferencesApiError('invalid', ['minPriceCents']), { minPrice: true }],
    [new SearchPreferencesApiError('invalid', ['filters.minUsefulM2']), { minUsefulM2: true }],
    [new SearchPreferencesApiError('invalid', ['radiusKm']), { radius: true }],
    [new SearchPreferencesApiError('invalid', ['center']), { zone: true }],
    [new SearchPreferencesApiError('invalid', ['body']), { general: true }],
    [new SearchPreferencesApiError('incomplete'), { zone: true }],
    [new SearchPreferencesApiError('server'), { general: true }],
    [new SearchPreferencesApiError('network'), { general: true }],
  ])('%s', (error, expected) => {
    expect(errorsFromApi(error)).toEqual(expected);
  });
});
