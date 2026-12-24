import type { View } from './camera';
import { clamp } from './math';

const MAX_PIXELS = 2_000_000;
const MAX_PIXEL_RATIO = 2;
const MIN_QUALITY = 0.6;
const QUALITY_STEP = 0.15;
/** Un fotograma cuenta como lento entre estos segundos; más largo es una pausa, no lentitud. */
const SLOW_FRAME = 0.045;
const PAUSE = 1;
/** Pausas seguidas que ya no son una pausa: el equipo tarda segundos en cada fotograma. */
const MAX_PAUSES = 5;
/** Por encima de esto, ni la calidad mínima da una animación que merezca la pena. */
const UNUSABLE_FRAME = 0.08;
const PATIENCE = 40;

/** Píxeles del lienzo por cada punto de pantalla. */
export const renderScale = ({ width, height }: View, pixelRatio: number, quality: number): number =>
  Math.min(pixelRatio, MAX_PIXEL_RATIO, Math.sqrt(MAX_PIXELS / (width * height))) * quality;

export interface AdaptiveQuality {
  readonly value: number;
  /** Ni con la calidad mínima se llega a dibujar con fluidez. */
  readonly exhausted: boolean;
  /** Anota lo que ha tardado un fotograma; devuelve si la calidad acaba de bajar. */
  frame: (seconds: number) => boolean;
}

/** Baja la resolución por pasos cuando el equipo va justo de forma sostenida. */
export function adaptiveQuality(): AdaptiveQuality {
  let value = 1;
  let slow = 0;
  let unusable = 0;
  let pauses = 0;
  const count = (current: number, late: boolean) => clamp(current + (late ? 1 : -1), 0, PATIENCE);
  return {
    get value() {
      return value;
    },
    get exhausted() {
      return unusable === PATIENCE || pauses >= MAX_PAUSES;
    },
    frame(seconds) {
      pauses = seconds >= PAUSE ? pauses + 1 : 0;
      if (pauses > 0) return false;
      if (value <= MIN_QUALITY) {
        unusable = count(unusable, seconds > UNUSABLE_FRAME);
        return false;
      }
      slow = count(slow, seconds > SLOW_FRAME);
      if (slow < PATIENCE) return false;
      value = Math.max(MIN_QUALITY, value - QUALITY_STEP);
      slow = 0;
      return true;
    },
  };
}
