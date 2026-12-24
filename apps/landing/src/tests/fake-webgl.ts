/** Contexto WebGL2 de prueba: anota las llamadas y permite simular fallos. */
export interface FakeWebGl {
  canvas: HTMLCanvasElement;
  /** Nombre de cada llamada con sus argumentos, en orden. */
  calls: Array<[name: string, ...args: unknown[]]>;
  named: (name: string) => unknown[][];
  lose: () => Event;
}

interface FakeOptions {
  compiles?: boolean;
  links?: boolean;
  available?: boolean;
  /** Nombre del dibujante que declara el navegador. */
  device?: string;
  /** El navegador compila en segundo plano y dice si ha terminado. */
  compiled?: () => boolean;
}

export function fakeWebGl(options: FakeOptions = {}): FakeWebGl {
  const { compiles = true, links = true, available = true, device = 'ANGLE (NVIDIA)' } = options;
  const COMPLETION_STATUS_KHR = 0x91b1;
  const calls: FakeWebGl['calls'] = [];
  const canvas = Object.assign(new EventTarget(), { width: 0, height: 0 });
  let created = 0;

  const answers: Record<string, unknown> = {
    getShaderParameter: compiles,
    getProgramParameter: links,
    getParameter: device,
    getExtension: { TEXTURE_MAX_ANISOTROPY_EXT: 0x84fe, UNMASKED_RENDERER_WEBGL: 0x9246 },
  };
  const gl = new Proxy(
    {},
    {
      get(_, key) {
        const name = String(key);
        if (name === name.toUpperCase()) return name;
        return (...args: unknown[]) => {
          calls.push([name, ...args]);
          if (name.startsWith('create')) return { id: `${name}-${(created += 1)}` };
          if (name === 'getUniformLocation') return args[1];
          if (args[0] === 'KHR_parallel_shader_compile')
            return options.compiled ? { COMPLETION_STATUS_KHR } : null;
          if (args[1] === COMPLETION_STATUS_KHR) return options.compiled?.();
          return answers[name];
        };
      },
    },
  );
  Object.assign(canvas, { getContext: () => (available ? gl : null) });

  return {
    canvas: canvas as unknown as HTMLCanvasElement,
    calls,
    named: (name) => calls.filter(([call]) => call === name).map(([, ...args]) => args),
    lose: () => {
      const event = new Event('webglcontextlost', { cancelable: true });
      canvas.dispatchEvent(event);
      return event;
    },
  };
}
