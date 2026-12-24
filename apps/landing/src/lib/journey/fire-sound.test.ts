import { describe, expect, it, vi } from 'vitest';

import { createFireSound } from './fire-sound';

function fakeAudio() {
  const levels: number[] = [];
  const start = vi.fn<() => void>();
  const close = vi.fn<() => Promise<void>>(() => Promise.resolve());
  const node = () => ({ connect: vi.fn<() => void>() });
  const context = {
    sampleRate: 800,
    currentTime: 0,
    destination: {},
    resume: vi.fn<() => Promise<void>>(() => Promise.resolve()),
    close,
    createGain: () => ({
      ...node(),
      gain: { value: 1, setTargetAtTime: (level: number) => levels.push(level) },
    }),
    createBuffer: (_channels: number, length: number) => {
      const data = new Float32Array(length);
      return { getChannelData: () => data };
    },
    createBufferSource: () => ({ ...node(), start, loop: false, buffer: null }),
  };
  const create = vi.fn<() => AudioContext>(() => context as unknown as AudioContext);
  return { create, levels, start, close, context };
}

describe('Sonido del fuego', () => {
  it('Scenario: Sonido solo a petición - sin pedirlo no se crea ningún sonido', () => {
    const audio = fakeAudio();
    const sound = createFireSound(audio.create);
    sound.update(0.1, false);
    sound.update(0.5, true);
    expect(audio.create).not.toHaveBeenCalled();
    expect(sound.on).toBe(false);
  });

  it('Scenario: Sonido solo a petición - se oye junto a la chimenea y se apaga al alejarse', () => {
    const audio = fakeAudio();
    const sound = createFireSound(audio.create);
    sound.toggle();
    expect(sound.on).toBe(true);
    expect(audio.start).toHaveBeenCalledTimes(1);
    sound.update(0.2, false);
    expect(audio.levels.at(-1)).toBeCloseTo(0.5);
    sound.update(0.33, false);
    expect(audio.levels.at(-1)).toBeGreaterThan(0);
    expect(audio.levels.at(-1)).toBeLessThan(0.5);
    sound.update(0.6, false);
    expect(audio.levels.at(-1)).toBe(0);
  });

  it('Scenario: Sonido solo a petición - se apaga al ocultar la pestaña y al silenciarlo', () => {
    const audio = fakeAudio();
    const sound = createFireSound(audio.create);
    sound.toggle();
    sound.update(0.1, true);
    expect(audio.levels.at(-1)).toBe(0);
    sound.update(0.1, false);
    expect(audio.levels.at(-1)).toBe(0.5);
    sound.toggle();
    expect(sound.on).toBe(false);
    expect(audio.levels.at(-1)).toBe(0);
    sound.toggle();
    expect(audio.levels.at(-1)).toBe(0.5);
    expect(audio.create).toHaveBeenCalledTimes(1);
  });

  it('no repite la orden si el volumen no cambia', () => {
    const audio = fakeAudio();
    const sound = createFireSound(audio.create);
    sound.toggle();
    sound.update(0.1, false);
    const sent = audio.levels.length;
    sound.update(0.11, false);
    expect(audio.levels).toHaveLength(sent);
  });

  it('el navegador no deja crear sonido: sigue en silencio', () => {
    const sound = createFireSound(() => {
      throw new Error('NotSupportedError');
    });
    sound.toggle();
    expect(sound.on).toBe(false);
  });

  it('al retirarlo cierra el sonido', () => {
    const audio = fakeAudio();
    const sound = createFireSound(audio.create);
    sound.dispose();
    expect(audio.close).not.toHaveBeenCalled();
    sound.toggle();
    sound.dispose();
    expect(audio.close).toHaveBeenCalledTimes(1);
    expect(sound.on).toBe(false);
  });
});
