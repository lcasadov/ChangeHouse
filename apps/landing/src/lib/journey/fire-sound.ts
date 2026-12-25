import { smooth } from './math';

export interface FireSound {
  readonly on: boolean;
  /** Enciende o silencia; el sonido se crea la primera vez que se pide. */
  toggle: () => void;
  /** Ajusta el volumen a la distancia a la chimenea y a si la pestaña está oculta. */
  update: (progress: number, hidden: boolean) => void;
  dispose: () => void;
}

const VOLUME = 0.5;
const FADE_SECONDS = 0.15;
const LOOP_SECONDS = 6;
const CRACKLES = 75;

/** Ruido grave continuo con chasquidos sueltos: suena a leña sin descargar ningún fichero. */
function crackling(context: AudioContext): AudioBuffer {
  const { sampleRate } = context;
  const length = sampleRate * LOOP_SECONDS;
  const buffer = context.createBuffer(1, length, sampleRate);
  const samples = buffer.getChannelData(0);
  const noise = () => Math.random() * 2 - 1;

  let rumble = 0;
  for (let index = 0; index < length; index += 1) {
    rumble = rumble * 0.985 + noise() * 0.015;
    samples[index] = rumble * 1.6;
  }
  for (let crackle = 0; crackle < CRACKLES; crackle += 1) {
    const start = Math.floor(Math.random() * length);
    const loudness = 0.1 + Math.random() ** 3 * 0.6;
    const span = Math.min(150 + Math.random() * 1500, length - start);
    for (let index = 0; index < span; index += 1) {
      const sample = samples[start + index] ?? 0;
      samples[start + index] = sample + noise() * loudness * Math.exp((-index / span) * 7);
    }
  }
  return buffer;
}

/** Sonido del fuego: nada suena, ni se crea, hasta que el visitante lo pide. */
export function createFireSound(createContext: () => AudioContext): FireSound {
  let context: AudioContext | null = null;
  let gain: GainNode | null = null;
  let on = false;
  let near = 1;
  let level = 0;

  const start = () => {
    context = createContext();
    gain = context.createGain();
    gain.gain.value = 0;
    gain.connect(context.destination);
    const source = context.createBufferSource();
    source.buffer = crackling(context);
    source.loop = true;
    source.connect(gain);
    source.start();
  };

  const apply = () => {
    const next = on ? near * VOLUME : 0;
    if (!context || !gain || next === level) return;
    level = next;
    gain.gain.setTargetAtTime(level, context.currentTime, FADE_SECONDS);
  };

  return {
    get on() {
      return on;
    },
    toggle() {
      try {
        if (!context) start();
        context?.resume().catch(() => undefined);
        on = !on;
      } catch {
        // El navegador no permite crear sonido: la portada sigue en silencio
        on = false;
      }
      apply();
    },
    update(progress, hidden) {
      near = hidden ? 0 : 1 - smooth(0.24, 0.42, progress);
      apply();
    },
    dispose() {
      on = false;
      context?.close().catch(() => undefined);
      context = null;
      gain = null;
    },
  };
}
