import { clamp, smooth } from './math';

/** Avance (de 0 a 1) en el que descansa cada parada del recorrido. */
export const STOPS = [0, 0.2, 0.42, 0.62, 0.83, 1] as const;

const LAST = STOPS.length - 1;
const at = (index: number): number => STOPS[clamp(index, 0, LAST)] ?? 0;

/** Avance que corresponde a `scrolled` píxeles de los `range` que mide el recorrido. */
export const progressOf = (scrolled: number, range: number): number =>
  range > 0 ? clamp(scrolled / range) : 0;

/** Píxeles que hay que desplazar para llegar a una parada. */
export const stopOffset = (index: number, range: number): number => at(index) * range;

export function nearestStop(progress: number): number {
  let nearest = 0;
  for (const [index, stop] of STOPS.entries()) {
    if (Math.abs(stop - progress) < Math.abs(at(nearest) - progress)) nearest = index;
  }
  return nearest;
}

/** Opacidad del texto de una parada: plena alrededor de ella y nula antes de la mitad del tramo. */
export function captionOpacity(index: number, progress: number): number {
  const stop = at(index);
  const neighbour = progress < stop ? at(index - 1) : at(index + 1);
  const half = Math.abs(neighbour - stop) / 2;
  if (half === 0) return 1;
  return 1 - smooth(0.5, 0.9, Math.abs(progress - stop) / half);
}
