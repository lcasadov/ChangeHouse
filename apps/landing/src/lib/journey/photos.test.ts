import { describe, expect, it } from 'vitest';

import { JOURNEY_PHOTOS, PHOTO_IDS, photoAttributes, STOP_PHOTOS } from './photos';
import { STOPS } from './timeline';

describe('Fotografías del recorrido', () => {
  it('hay una foto por parada y todas existen', () => {
    expect(STOP_PHOTOS).toHaveLength(STOPS.length);
    expect(new Set(STOP_PHOTOS)).toEqual(new Set(PHOTO_IDS));
    expect(Object.keys(JOURNEY_PHOTOS)).toEqual([...PHOTO_IDS]);
  });

  it('los puntos del relieve, los cristales y el fuego caen sobre la foto', () => {
    for (const [id, { relief, holes, fire }] of Object.entries(JOURNEY_PHOTOS)) {
      const points = [...relief.flatMap(({ area }) => area ?? []), ...holes.flat()];
      for (const value of [...points.flat(), ...(fire ?? [])]) {
        expect(value, id).toBeGreaterThanOrEqual(-0.02);
        expect(value, id).toBeLessThanOrEqual(1.02);
      }
    }
  });

  it('cada foto se cruza por cuatro cristales como mucho, que es lo que admite el dibujo', () => {
    for (const { holes } of Object.values(JOURNEY_PHOTOS)) {
      expect(holes.length).toBeLessThanOrEqual(4);
      for (const hole of holes) expect(hole).toHaveLength(4);
    }
  });

  it('ofrece los dos anchos para que el navegador elija', () => {
    expect(photoAttributes('jardin')).toEqual({
      src: '/media/viaje/jardin-1600.webp',
      srcset: '/media/viaje/jardin-1600.webp 1600w, /media/viaje/jardin-1920.webp 1920w',
      sizes: '100vw',
    });
  });
});
