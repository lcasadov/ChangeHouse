import type { Money } from '../home/money.js';

/** Cómo se presenta la compensación al usuario: «Tú recibes», «Tú pagas» o «Cambio justo». */
export type CompensationKind = 'receive' | 'pay' | 'fair';

/** Compensación estimada desde el punto de vista del usuario; `amountCents` es siempre el importe exacto. */
export interface Compensation {
  readonly kind: CompensationKind;
  readonly amountCents: Money;
}

/** Rango de valor declarado de una vivienda; mínimo y máximo coinciden si tiene un único valor. */
export interface ValuedRange {
  readonly valueMinCents: Money;
  readonly valueMaxCents: Money;
}

/** Precio que busca un propietario, con los límites incluidos; `null` = sin límite por ese lado. */
export interface PriceRange {
  readonly minPriceCents: Money | null;
  readonly maxPriceCents: Money | null;
}

/** Un lado del intercambio: la vivienda valorada y el precio que busca su propietario. */
export interface ExchangeSide extends ValuedRange, PriceRange {}

const PERCENT = 100n;
/** Hasta este porcentaje del mayor de los dos valores, la diferencia se presenta como «Cambio justo». */
const FAIR_EXCHANGE_PCT = 1n;

/** Valor de una vivienda: el punto medio de su rango, en céntimos y con el medio céntimo hacia arriba. */
export function referenceValue({ valueMinCents, valueMaxCents }: ValuedRange): Money {
  return valueMinCents + Math.ceil((valueMaxCents - valueMinCents) / 2);
}

/** El valor de una vivienda entra en el precio que busca alguien (RN-03). */
export function acceptsPrice(
  { minPriceCents, maxPriceCents }: PriceRange,
  valueCents: Money,
): boolean {
  if (minPriceCents !== null && valueCents < minPriceCents) return false;
  return maxPriceCents === null || valueCents <= maxPriceCents;
}

/** Compensación del usuario: valor de la candidata menos el de la suya. Positiva, paga; negativa, recibe. */
export function compensationCents(mineCents: Money, theirsCents: Money): number {
  return theirsCents - mineCents;
}

/** «Cambio justo» si la diferencia no supera el 1 % del mayor valor; si no, quién paga y cuánto. */
export function classifyCompensation(mineCents: Money, theirsCents: Money): Compensation {
  const difference = compensationCents(mineCents, theirsCents);
  const amountCents = Math.abs(difference);
  const larger = BigInt(Math.max(mineCents, theirsCents));
  if (BigInt(amountCents) * PERCENT <= larger * FAIR_EXCHANGE_PCT) {
    return { kind: 'fair', amountCents };
  }
  return { kind: difference > 0 ? 'pay' : 'receive', amountCents };
}

/** Aceptabilidad bilateral (RN-03): el valor de cada vivienda entra en el precio que busca el otro. */
export function isAcceptable(mine: ExchangeSide, theirs: ExchangeSide): boolean {
  return acceptsPrice(mine, referenceValue(theirs)) && acceptsPrice(theirs, referenceValue(mine));
}

/** La compensación del usuario si el intercambio es aceptable para los dos; si no, `null`. */
export function evaluateExchange(mine: ExchangeSide, theirs: ExchangeSide): Compensation | null {
  if (!isAcceptable(mine, theirs)) return null;
  return classifyCompensation(referenceValue(mine), referenceValue(theirs));
}
