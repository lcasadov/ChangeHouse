import { validateSearchPreferences } from '@changehouse/shared';

import { decimalFieldText, euroFieldText, parseDecimal, parseEuros } from '../homes/home-form';
import { fromApi, hasZone, type Preferences, withFilters, withPrices } from './preferences';
import type { SearchPreferences, SearchPreferencesApiError } from './search-preferences-api';

/** Lo que se edita en la hoja, el primer uso y las preferencias de una vivienda. */
export interface PreferencesForm {
  /** Zona y filtros estructurados: lo que no se escribe a mano. */
  draft: Preferences;
  /** Lo escrito en los campos de euros y de metros, tal cual (se interpreta al guardar). Vacío = sin límite. */
  minPrice: string;
  maxPrice: string;
  minUsefulM2: string;
}

/** Campos que pueden fallar; `priceRange` es un «hasta» menor que el «desde», y `general` es un fallo que no se puede atribuir a uno solo. */
export type FormField =
  'zone' | 'radius' | 'minPrice' | 'maxPrice' | 'priceRange' | 'minUsefulM2' | 'general';

export type FormErrors = Partial<Record<FormField, true>>;

export type BuildResult = { ok: true; input: Preferences } | { ok: false; errors: FormErrors };

const EMPTY: Preferences = {
  municipalities: [],
  filters: {},
};

const priceText = (cents: number | undefined) => (cents === undefined ? '' : euroFieldText(cents));

/** El formulario para unas preferencias guardadas, o vacío si no las hay. */
export function formFromPreferences(
  saved: Preferences | SearchPreferences | null,
): PreferencesForm {
  if (!saved) return { draft: EMPTY, minPrice: '', maxPrice: '', minUsefulM2: '' };
  const draft = fromApi(saved);
  return {
    draft,
    minPrice: priceText(draft.minPriceCents),
    maxPrice: priceText(draft.maxPriceCents),
    minUsefulM2: decimalFieldText(draft.filters?.minUsefulM2),
  };
}

const API_FIELDS: Record<string, FormField> = {
  municipalities: 'zone',
  provinces: 'zone',
  center: 'zone',
  radiusKm: 'radius',
  minPriceCents: 'minPrice',
  maxPriceCents: 'maxPrice',
  'filters.minUsefulM2': 'minUsefulM2',
};

const fieldOfApi = (field: string): FormField => API_FIELDS[field] ?? 'general';

/**
 * Valida lo escrito y lo convierte en el documento que se guarda. Los precios se escriben en euros
 * y viajan en céntimos, y uno vacío no viaja; el resto de la validación es la misma del servidor (`packages/shared`).
 */
export function buildInput(form: PreferencesForm): BuildResult {
  const errors: FormErrors = {};
  if (!hasZone(form.draft)) errors.zone = true;

  const minPriceCents = parseEuros(form.minPrice);
  const maxPriceCents = parseEuros(form.maxPrice);
  if (Number.isNaN(minPriceCents)) errors.minPrice = true;
  if (Number.isNaN(maxPriceCents)) errors.maxPrice = true;
  if (minPriceCents !== undefined && maxPriceCents !== undefined && minPriceCents > maxPriceCents) {
    errors.priceRange = true;
  }

  const usefulM2 = parseDecimal(form.minUsefulM2);
  if (usefulM2 !== undefined && Number.isNaN(usefulM2)) errors.minUsefulM2 = true;

  if (Object.keys(errors).length > 0) return { ok: false, errors };

  const candidate = withFilters(withPrices(form.draft, { minPriceCents, maxPriceCents }), {
    minUsefulM2: usefulM2,
  });
  const validation = validateSearchPreferences(candidate);
  if (validation.success) return { ok: true, input: validation.data };
  return {
    ok: false,
    errors: Object.fromEntries(validation.errors.map((e) => [fieldOfApi(e.field), true])),
  };
}

/** Los campos que la API señaló al rechazar el guardado, para mostrar cada error junto a su campo. */
export function errorsFromApi(error: SearchPreferencesApiError): FormErrors {
  const errors: FormErrors = {};
  if (error.kind === 'incomplete') errors.zone = true;
  if (error.kind === 'invalid' || error.kind === 'incomplete') {
    for (const field of error.fields) errors[fieldOfApi(field)] = true;
  }
  return Object.keys(errors).length > 0 ? errors : { general: true };
}
