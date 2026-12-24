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
  indices: Uint32Array;
}

const MIN_DEPTH = 0.05;

export function contains(polygon: Polygon, x: number, y: number): boolean {
  let inside = false;
  let previous = polygon.at(-1);
  for (const point of polygon) {
    if (previous) {
      const [ax, ay] = point;
      const [bx, by] = previous;
      if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside;
    }
    previous = point;
  }
  return inside;
}

/** Profundidad de un punto: la de la última capa que lo cubre. */
export function depthAt(relief: readonly ReliefLayer[], x: number, y: number): number {
  // Los puntos del borde cuentan como interiores
  const px = clamp(x, 0.001, 0.999);
  const py = clamp(y, 0.001, 0.999);
  const layer = relief.findLast(({ area }) => area === null || contains(area, px, py));
  return clamp(layer?.depth(x, y) ?? MIN_DEPTH, MIN_DEPTH, 1);
}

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
      indices.set([top, bottom, top + 1, top + 1, bottom, bottom + 1], offset);
      offset += 6;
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
  for (let y = 0; y < height; y += 1)
    for (let x = 0; x < width; x += 1)
      depths[y * width + x] = depthAt(relief, x / columns, y / rows);

  const soft = soften(depths, width, height);
  const vertices = new Float32Array(width * height * 3);
  for (const [index, depth] of soft.entries()) {
    vertices.set([(index % width) / columns, Math.floor(index / width) / rows, depth], index * 3);
  }
  return { vertices, indices: gridIndices(columns, rows) };
}
