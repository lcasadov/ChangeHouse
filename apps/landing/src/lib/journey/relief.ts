import { clamp } from './math';

/** Punto de la foto: de 0 a 1, x hacia la derecha e y hacia abajo. */
export type Point = readonly [number, number];
export type Polygon = readonly Point[];

/** Zona de la foto con su cercanía: 0 es el infinito y 1, lo más cercano. */
export interface ReliefLayer {
  /** `null` cubre la foto entera. */
  area: Polygon | null;
  depth: (x: number, y: number) => number;
}

export interface ReliefMesh {
  /** x, y y profundidad de cada vértice. */
  vertices: Float32Array;
  readonly indices: Uint32Array;
}

const MIN_DEPTH = 0.05;

/** Dónde corta la horizontal `y` a los lados del polígono. */
function crossings(polygon: Polygon, y: number): number[] {
  const cuts: number[] = [];
  let previous = polygon.at(-1);
  for (const point of polygon) {
    if (previous) {
      const [ax, ay] = point;
      const [bx, by] = previous;
      if (ay > y !== by > y) cuts.push(((bx - ax) * (y - ay)) / (by - ay) + ax);
    }
    previous = point;
  }
  return cuts;
}

/** Un punto está dentro si a su derecha hay un número impar de cortes. */
function insideCuts(cuts: readonly number[], x: number): boolean {
  let inside = false;
  for (const cut of cuts) if (x < cut) inside = !inside;
  return inside;
}

export const contains = (polygon: Polygon, x: number, y: number): boolean =>
  insideCuts(crossings(polygon, y), x);

/** Los puntos del borde cuentan como interiores. */
const inner = (value: number): number => clamp(value, 0.001, 0.999);

/** Profundidad a lo largo de una fila: los polígonos se recorren una vez, no en cada punto. */
function rowDepth(relief: readonly ReliefLayer[], y: number): (x: number) => number {
  const layers = relief
    .map(({ area, depth }) => ({ cuts: area && crossings(area, inner(y)), depth }))
    .filter(({ cuts }) => cuts === null || cuts.length > 0)
    .reverse();
  return (x) => {
    const px = inner(x);
    const layer = layers.find(({ cuts }) => cuts === null || insideCuts(cuts, px));
    return clamp(layer?.depth(x, y) ?? MIN_DEPTH, MIN_DEPTH, 1);
  };
}

/** Profundidad de un punto: la de la última capa que lo cubre. */
export const depthAt = (relief: readonly ReliefLayer[], x: number, y: number): number =>
  rowDepth(relief, y)(x);

/** Media de cada profundidad con sus vecinas, para que los escalones no rasguen la foto. */
function soften(depths: Float32Array, width: number, height: number): Float32Array {
  return depths.map((_, index) => {
    const x = index % width;
    const y = Math.floor(index / width);
    let sum = 0;
    let count = 0;
    for (let j = Math.max(0, y - 1); j <= Math.min(height - 1, y + 1); j += 1)
      for (let i = Math.max(0, x - 1); i <= Math.min(width - 1, x + 1); i += 1) {
        sum += depths[j * width + i] ?? 0;
        count += 1;
      }
    return sum / count;
  });
}

function gridIndices(columns: number, rows: number): Uint32Array {
  const indices = new Uint32Array(columns * rows * 6);
  let offset = 0;
  for (let y = 0; y < rows; y += 1)
    for (let x = 0; x < columns; x += 1) {
      const top = y * (columns + 1) + x;
      const bottom = top + columns + 1;
      for (const vertex of [top, bottom, top + 1, top + 1, bottom, bottom + 1])
        indices[offset++] = vertex;
    }
  return indices;
}

/** Malla de la foto en `columns` × `rows` celdas, con la profundidad en cada vértice. */
export function reliefMesh(
  relief: readonly ReliefLayer[],
  columns: number,
  rows: number,
): ReliefMesh {
  const width = columns + 1;
  const height = rows + 1;
  const depths = new Float32Array(width * height);
  for (let y = 0; y < height; y += 1) {
    const depth = rowDepth(relief, y / rows);
    for (let x = 0; x < width; x += 1) depths[y * width + x] = depth(x / columns);
  }

  const soft = soften(depths, width, height);
  const vertices = new Float32Array(width * height * 3);
  for (let index = 0; index < soft.length; index += 1) {
    vertices[index * 3] = (index % width) / columns;
    vertices[index * 3 + 1] = Math.floor(index / width) / rows;
    vertices[index * 3 + 2] = soft[index] ?? MIN_DEPTH;
  }
  return {
    vertices,
    // Son los mismos para todas las fotos: solo se calculan si se piden
    get indices() {
      return gridIndices(columns, rows);
    },
  };
}
