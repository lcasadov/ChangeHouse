/**
 * Cómo se muestra la portada: `relief`, recorrido animado; `stills`, una foto fija por parada;
 * `single`, solo la primera foto con el titular.
 */
export type JourneyMode = 'relief' | 'stills' | 'single';

export interface JourneyConditions {
  /** Alto de la ventana en píxeles. */
  height: number;
  /** Los textos de todas las paradas caben entre la cabecera y los controles. */
  fits: boolean;
  /** El sistema pide reducir el movimiento. */
  reducedMotion: boolean;
  /** El navegador declara ahorro de datos. */
  saveData: boolean;
  /** El visitante ha pedido el recorrido a pesar del ahorro de datos. */
  requested: boolean;
  /** El navegador puede dibujar el recorrido con relieve. */
  webgl: boolean;
}

const MIN_HEIGHT = 480;

export function chooseMode(conditions: JourneyConditions): JourneyMode {
  const { height, fits, reducedMotion, saveData, requested, webgl } = conditions;
  if (height < MIN_HEIGHT || !fits) return 'single';
  if (saveData && !requested) return 'single';
  return reducedMotion || !webgl ? 'stills' : 'relief';
}
