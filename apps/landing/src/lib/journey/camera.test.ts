import { describe, expect, it } from 'vitest';

import { framing, journeyShots, SWAY } from './camera';
import { STOP_PHOTOS } from './photos';
import { STOPS } from './timeline';

const VIEWS = [
  { width: 390, height: 844 },
  { width: 320, height: 640 },
  { width: 820, height: 1180 },
  { width: 1280, height: 760 },
  { width: 1440, height: 900 },
  { width: 2560, height: 1080 },
];
const steps = Array.from({ length: 501 }, (_, index) => index / 500);

describe.each(VIEWS)('Cámara en $width × $height', (view) => {
  it('nunca se ve más allá del borde de la foto, ni con el balanceo del ratón', () => {
    for (const progress of steps)
      for (const shot of journeyShots(progress, view)) {
        const { focus, scale } = framing(shot, view);
        for (const axis of [0, 1] as const) {
          const half = 1 / scale[axis];
          const sway = SWAY[axis] / shot.zoom;
          const where = `${shot.photo} en ${progress}, eje ${axis}`;
          expect(focus[axis] - half - sway, where).toBeGreaterThanOrEqual(-1e-9);
          expect(focus[axis] + half + sway, where).toBeLessThanOrEqual(1 + 1e-9);
        }
      }
  });

  it('siempre hay una foto opaca al fondo, así que no quedan huecos', () => {
    for (const progress of steps) {
      expect(journeyShots(progress, view)[0]?.alpha, String(progress)).toBe(1);
    }
  });

  it('transparencias y avances están acotados', () => {
    for (const progress of steps)
      for (const shot of journeyShots(progress, view)) {
        expect(shot.alpha).toBeGreaterThanOrEqual(0);
        expect(shot.alpha).toBeLessThanOrEqual(1);
        expect(shot.hole).toBeGreaterThanOrEqual(0);
        expect(shot.hole).toBeLessThanOrEqual(1);
        // Con avance 1 la cámara atravesaría lo más cercano
        expect(shot.travel).toBeLessThan(0.6);
      }
  });

  it('en cada parada la foto que se ve delante es la suya', () => {
    for (const [index, progress] of STOPS.entries()) {
      const front = journeyShots(progress, view).findLast(({ alpha }) => alpha > 0.5);
      expect(front?.photo, `parada ${index}`).toBe(STOP_PHOTOS[index]);
    }
  });
});
