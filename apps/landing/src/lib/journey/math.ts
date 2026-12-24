/** Utilidades numéricas compartidas por los módulos del recorrido. */

export const clamp = (value: number, min = 0, max = 1): number =>
  Math.min(max, Math.max(min, value));

export const mix = (from: number, to: number, amount: number): number =>
  from + (to - from) * amount;

/** De 0 a 1 en línea recta mientras `value` va de `start` a `end`. */
export const ramp = (start: number, end: number, value: number): number =>
  clamp((value - start) / (end - start));

/** Como `ramp`, con arranque y final suaves. */
export const smooth = (start: number, end: number, value: number): number => {
  const amount = ramp(start, end, value);
  return amount * amount * (3 - 2 * amount);
};
