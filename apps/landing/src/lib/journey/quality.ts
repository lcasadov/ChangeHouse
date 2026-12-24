import type { View } from './camera';
import { clamp } from './math';

const MAX_PIXELS = 2_000_000;
const MAX_PIXEL_RATIO = 2;
const MIN_QUALITY = 0.6;
const QUALITY_STEP = 0.15;
/** Un fotograma cuenta como lento entre estos segundos; más largo es una pausa, no lentitud. */
const SLOW_FRAME = 0.045;
const PAUSE = 0.15;
const PATIENCE = 40;

/** Píxeles del lienzo por cada punto de pantalla. */
export const renderScale = ({ width, height }: View, pixelRatio: number, quality: number): number =>
  Math.min(pixelRatio, MAX_PIXEL_RATIO, Math.sqrt(MAX_PIXELS / (width * height))) * quality;

export interface AdaptiveQuality {
  readonly value: number;
  /** Anota lo que ha tardado un fotograma; devuelve si la calidad acaba de bajar. */
  frame: (seconds: number) => boolean;
}

/** Baja la resolución por pasos cuando el equipo va justo de forma sostenida. */
export function adaptiveQuality(): AdaptiveQuality {
  let value = 1;
  let slow = 0;
  return {
    get value() {
      return value;
    },
    frame(seconds) {
      const late = seconds > SLOW_FRAME && seconds < PAUSE;
      slow = clamp(slow + (late ? 1 : -1), 0, PATIENCE);
      if (slow < PATIENCE || value <= MIN_QUALITY) return false;
      value = Math.max(MIN_QUALITY, value - QUALITY_STEP);
      slow = 0;
      return true;
    },
  };
}
