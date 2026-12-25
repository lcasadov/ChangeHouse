import { clamp, mix, ramp, smooth } from './math';
import { JOURNEY_PHOTOS, type PhotoId, type Quad } from './photos';
import type { Point } from './relief';

export interface View {
  width: number;
  height: number;
}

/** Una foto tal como la ve la cámara en un momento del recorrido. */
export interface Shot {
  photo: PhotoId;
  /** Aumento sobre el encaje a pantalla completa. */
  zoom: number;
  /** Punto de la foto que queda en el centro de la pantalla. */
  focus: Point;
  /** Punto hacia el que avanza la cámara. */
  centre: Point;
  /** Avance real de la cámara: lo cercano crece más que lo lejano. */
  travel: number;
  alpha: number;
  /** Transparencia de los cristales, por los que se ve la foto siguiente. */
  hole: number;
}

const PHOTO_RATIO = 1.4981;
/** Ampliación mínima, para que el balanceo no descubra el borde de la foto. */
const OVERSCAN = 1.035;
/** Desplazamiento máximo de la foto con el ratón, en cada eje. */
export const SWAY: Point = [0.013, 0.009];

const UPRIGHT_RATIO = 0.9;
/** Aumento con el que la segunda foto del salón equivale a la primera, alrededor de `HEARTH`. */
const HEARTH_ZOOM = 1.56;
const HEARTH: Point = [0.594, 0.492];
const GATE: Point = [0.165, 0.51];
const SOFA: Point = [0.46, 0.5];

/** Centro de la vista de cada foto; en vertical se elige qué parte de la foto se ve. */
const FOCUS: Record<'wide' | 'upright', Record<PhotoId, Point>> = {
  wide: {
    salon: [0.5, 0.53],
    chimenea: [0.5, 0.5],
    jardin: [0.5, 0.52],
    enfrente: [0.5, 0.5],
    salon2: [0.5, 0.54],
  },
  upright: {
    salon: [0.485, 0.5],
    chimenea: [0.43, 0.5],
    jardin: [0.33, 0.55],
    enfrente: [0.66, 0.5],
    salon2: [0.47, 0.5],
  },
};

const isUpright = ({ width, height }: View): boolean => width / height < UPRIGHT_RATIO;
const focusOf = (photo: PhotoId, view: View): Point =>
  FOCUS[isUpright(view) ? 'upright' : 'wide'][photo];

/** Cuánto sobresale la foto de la pantalla en cada eje al cubrirla entera. */
function cover({ width, height }: View): Point {
  const ratio = width / height;
  return ratio > PHOTO_RATIO ? [1, ratio / PHOTO_RATIO] : [PHOTO_RATIO / ratio, 1];
}

/** Al ampliar `zoom` veces alrededor de `centre`, dónde queda el centro de la vista. */
const zoomAround = (focus: Point, centre: Point, zoom: number): Point => [
  centre[0] + (focus[0] - centre[0]) / zoom,
  centre[1] + (focus[1] - centre[1]) / zoom,
];

/** Crecimiento exponencial: la cámara parece avanzar a velocidad constante. */
const grow = (zoom: number, amount: number): number => Math.exp(Math.log(zoom) * amount);

const middle = ([a, , c]: Quad): Point => [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2];

/** Aumento con el que un cristal llena la pantalla. */
function zoomThrough([a, b, c, d]: Quad, view: View): number {
  const [coverX, coverY] = cover(view);
  const width = Math.min(b[0], c[0]) - Math.max(a[0], d[0]);
  const height = Math.min(c[1], d[1]) - Math.max(a[1], b[1]);
  return Math.max(1 / (width * coverX), 1 / (height * coverY)) * 1.25;
}

/** Cristal por el que la cámara sale de una foto. */
function exit(photo: PhotoId, index: number): Quad {
  const hole = JOURNEY_PHOTOS[photo].holes[index];
  if (!hole) throw new Error(`La foto ${photo} no tiene el cristal ${index}`);
  return hole;
}
const WINDOW = exit('chimenea', 2);
const DOOR = exit('enfrente', 0);

function livingRoom(progress: number, view: View): Shot {
  const amount = smooth(0, 0.2, progress);
  const travel = 0.16 * amount;
  const start = focusOf('salon', view);
  const end = zoomAround(focusOf('chimenea', view), HEARTH, HEARTH_ZOOM);
  return {
    photo: 'salon',
    zoom: Math.max(1, grow(HEARTH_ZOOM, amount) * (1 - travel * 0.3)),
    focus: [mix(start[0], end[0], amount), mix(start[1], end[1], amount)],
    centre: HEARTH,
    travel,
    alpha: 1,
    hole: 0,
  };
}

function hearth(progress: number, view: View): Shot {
  const centre = middle(WINDOW);
  const amount = smooth(0.21, 0.4, progress);
  const zoom = grow(zoomThrough(WINDOW, view), amount);
  const arriving = 1 - 0.12 * (1 - smooth(0.1, 0.2, progress));
  return {
    photo: 'chimenea',
    zoom: Math.max(1, zoom * arriving),
    focus: zoomAround(focusOf('chimenea', view), centre, zoom),
    centre,
    travel: 0.2 * amount,
    alpha: smooth(0.118, 0.145, progress) * (1 - smooth(0.37, 0.405, progress)),
    hole: smooth(0.245, 0.285, progress),
  };
}

function garden(progress: number, view: View): Shot {
  const amount = smooth(0.44, 0.61, progress);
  const approach = ramp(0.25, 0.44, progress);
  const zoom = grow(3, amount) * mix(1, 1.06, approach);
  return {
    photo: 'jardin',
    zoom,
    focus: zoomAround(focusOf('jardin', view), GATE, zoom),
    centre: GATE,
    travel: 0.25 * approach + 0.2 * amount,
    alpha: 1,
    hole: 0,
  };
}

function acrossTheStreet(progress: number, view: View): Shot {
  const centre = middle(DOOR);
  const amount = smooth(0.64, 0.81, progress);
  const zoom = grow(zoomThrough(DOOR, view), amount);
  return {
    photo: 'enfrente',
    zoom,
    focus: zoomAround(focusOf('enfrente', view), centre, zoom),
    centre,
    travel: 0.15 * smooth(0.53, 0.64, progress) + 0.2 * amount,
    alpha: smooth(0.54, 0.605, progress) * (1 - smooth(0.79, 0.82, progress)),
    hole: smooth(0.68, 0.745, progress),
  };
}

function theirLivingRoom(progress: number, view: View): Shot {
  const amount = smooth(0.84, 1, progress);
  const approach = ramp(0.68, 0.84, progress);
  const zoom = mix(1, 1.06, approach) * mix(1, isUpright(view) ? 1.12 : 1.3, amount);
  return {
    photo: 'salon2',
    zoom,
    focus: zoomAround(focusOf('salon2', view), SOFA, zoom),
    centre: SOFA,
    travel: 0.12 * approach + 0.2 * amount,
    alpha: 1,
    hole: 0,
  };
}

/** Fotos que se dibujan en un momento del recorrido, de atrás adelante. */
export function journeyShots(progress: number, view: View): Shot[] {
  if (progress < 0.2) {
    const inside = livingRoom(progress, view);
    return progress > 0.118 ? [inside, hearth(progress, view)] : [inside];
  }
  if (progress <= 0.245) return [livingRoom(0.2, view), hearth(progress, view)];
  if (progress < 0.405) return [garden(progress, view), hearth(progress, view)];
  if (progress <= 0.54) return [garden(progress, view)];
  if (progress <= 0.68) return [garden(progress, view), acrossTheStreet(progress, view)];
  if (progress < 0.82) return [theirLivingRoom(progress, view), acrossTheStreet(progress, view)];
  return [theirLivingRoom(progress, view)];
}

/** Centro y escala de la vista sobre la foto, sin salirse de sus bordes. */
export function framing({ zoom, focus }: Shot, view: View): { focus: Point; scale: Point } {
  const [coverX, coverY] = cover(view);
  const scale: Point = [2 * coverX * zoom * OVERSCAN, 2 * coverY * zoom * OVERSCAN];
  const inside = (axis: 0 | 1): number => {
    const margin = 1 / scale[axis] + SWAY[axis] / zoom;
    return clamp(focus[axis], margin, 1 - margin);
  };
  return { focus: [inside(0), inside(1)], scale };
}
