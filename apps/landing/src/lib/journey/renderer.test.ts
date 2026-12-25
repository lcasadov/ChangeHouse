import { describe, expect, it, vi } from 'vitest';

import { fakeWebGl } from '../../tests/fake-webgl';
import { journeyShots } from './camera';
import type { PhotoId } from './photos';
import { createRenderer } from './renderer';

const VIEW = { width: 1280, height: 760 };
const SCENE = { time: 0, sway: [0, 0] as const };
const image = {} as TexImageSource;

function setup(photos: PhotoId[] = []) {
  const gl = fakeWebGl();
  const onLost = vi.fn<() => void>();
  const renderer = createRenderer(gl.canvas, onLost)!;
  for (const photo of photos) renderer.load(photo, image);
  gl.calls.length = 0;
  return { gl, onLost, renderer };
}
const uniform = (gl: ReturnType<typeof fakeWebGl>, call: string, name: string) =>
  gl
    .named(call)
    .filter(([location]) => location === name)
    .map(([, ...values]) => values);

describe('Dibujo del recorrido', () => {
  it('Scenario: Sin aceleración gráfica - sin WebGL2 devuelve null', () => {
    expect(createRenderer(fakeWebGl({ available: false }).canvas, () => undefined)).toBeNull();
  });

  it('Scenario: Sin aceleración gráfica - no acepta un dibujo por software, que satura el equipo', () => {
    const { canvas } = fakeWebGl();
    const getContext = vi.spyOn(canvas, 'getContext');
    createRenderer(canvas, () => undefined);
    expect(getContext).toHaveBeenCalledWith(
      'webgl2',
      expect.objectContaining({ failIfMajorPerformanceCaveat: true }),
    );
  });

  it.each([
    'ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device), SwiftShader driver)',
    'llvmpipe (LLVM 15.0.7, 256 bits)',
    'ANGLE (Microsoft, Microsoft Basic Render Driver Direct3D11)',
  ])('Scenario: Sin aceleración gráfica - reconoce el dibujo por software: %s', (device) => {
    const gl = fakeWebGl({ device });
    expect(createRenderer(gl.canvas, () => undefined)).toBeNull();
    expect(gl.named('createProgram')).toHaveLength(0);
  });

  it.each([{ compiles: false }, { links: false }])(
    'si el sombreador falla (%o) devuelve null y libera lo creado',
    (options) => {
      const gl = fakeWebGl(options);
      expect(createRenderer(gl.canvas, () => undefined)).toBeNull();
      expect(gl.named('deleteProgram')).toHaveLength(1);
      expect(gl.named('deleteShader')).toHaveLength(2);
    },
  );

  it('si el navegador compila en segundo plano, no lo espera parado: dibuja cuando termina', () => {
    let compiled = false;
    const gl = fakeWebGl({ compiled: () => compiled });
    const renderer = createRenderer(gl.canvas, () => undefined)!;
    renderer.load('salon', image);
    expect(renderer.draw(journeyShots(0, VIEW), VIEW, SCENE)).toBe(false);
    // Preguntar por el resultado antes de tiempo es lo que bloquea la página
    expect(gl.named('getProgramParameter').every(([, status]) => status === 0x91b1)).toBe(true);
    expect(gl.named('getUniformLocation')).toHaveLength(0);
    expect(gl.named('drawElements')).toHaveLength(0);

    compiled = true;
    expect(renderer.draw(journeyShots(0, VIEW), VIEW, SCENE)).toBe(true);
    expect(gl.named('drawElements')).toHaveLength(1);
  });

  it('si la compilación en segundo plano falla, avisa una vez y no dibuja', () => {
    let compiled = false;
    const gl = fakeWebGl({ compiled: () => compiled, links: false });
    const onLost = vi.fn<() => void>();
    const renderer = createRenderer(gl.canvas, onLost)!;
    compiled = true;
    renderer.draw(journeyShots(0, VIEW), VIEW, SCENE);
    renderer.draw(journeyShots(0, VIEW), VIEW, SCENE);
    expect(onLost).toHaveBeenCalledTimes(1);
    expect(gl.named('drawElements')).toHaveLength(0);
  });

  it('si se retira con la compilación pendiente, también libera los sombreadores', () => {
    const gl = fakeWebGl({ compiled: () => false });
    createRenderer(gl.canvas, () => undefined)!.dispose();
    expect(gl.named('deleteShader')).toHaveLength(2);
    expect(gl.named('deleteProgram')).toHaveLength(1);
  });

  it('dibuja las fotos de atrás adelante, cada una con su transparencia', () => {
    const { gl, renderer } = setup(['salon', 'chimenea']);
    renderer.draw(journeyShots(0.13, VIEW), VIEW, SCENE);
    expect(gl.named('drawElements')).toHaveLength(2);
    const [back, front] = uniform(gl, 'uniform1f', 'uAlpha').map(([value]) => value as number);
    expect(back).toBe(1);
    expect(front).toBeGreaterThan(0);
    expect(front).toBeLessThan(1);
    // La foto de delante no puede quedar tapada por la profundidad de la de detrás
    const order = gl.calls.map(([name]) => name).filter((n) => /^(clear|drawElements)$/.test(n));
    expect(order).toEqual(['clear', 'clear', 'drawElements', 'clear', 'drawElements']);
  });

  it('Scenario: Una fotografía no carga - se salta la que falta y dibuja las demás', () => {
    const { gl, renderer } = setup(['chimenea']);
    renderer.draw(journeyShots(0.3, VIEW), VIEW, SCENE);
    expect(gl.named('drawElements')).toHaveLength(1);
    expect(renderer.has('chimenea')).toBe(true);
    expect(renderer.has('jardin')).toBe(false);
  });

  it('solo hay fuego en las fotos con chimenea y cristales donde se cruzan', () => {
    const { gl, renderer } = setup(['jardin', 'chimenea']);
    renderer.draw(journeyShots(0.3, VIEW), VIEW, SCENE);
    expect(uniform(gl, 'uniform1f', 'uFire')).toEqual([[0], [1]]);
    expect(uniform(gl, 'uniform1i', 'uHoles')).toEqual([[0], [4]]);
  });

  it('Scenario: Detener y reanudar el movimiento - el fuego y el agua usan el tiempo que recibe', () => {
    const { gl, renderer } = setup(['salon']);
    renderer.draw(journeyShots(0, VIEW), VIEW, { time: 12.5, sway: [0, 0] });
    expect(uniform(gl, 'uniform1f', 'uTime')).toEqual([[12.5]]);
  });

  it('una foto que se vuelve a cargar no se duplica', () => {
    const { gl, renderer } = setup(['salon']);
    renderer.load('salon', image);
    expect(gl.named('createTexture')).toHaveLength(0);
  });

  it('ajusta el lienzo al tamaño pedido', () => {
    const { gl, renderer } = setup();
    renderer.resize(1000.4, 600.2);
    expect(gl.canvas.width).toBe(1000);
    expect(gl.canvas.height).toBe(600);
    expect(gl.named('viewport')).toEqual([[0, 0, 1000, 600]]);
  });

  it('Scenario: Sin aceleración gráfica - avisa si la pierde a mitad de la visita y deja de dibujar', () => {
    const { gl, onLost, renderer } = setup(['salon']);
    gl.lose();
    expect(onLost).toHaveBeenCalledTimes(1);
    renderer.draw(journeyShots(0, VIEW), VIEW, SCENE);
    expect(gl.named('drawElements')).toHaveLength(0);
  });

  it('al retirarlo libera texturas, mallas y programa, y no vuelve a avisar', () => {
    const { gl, onLost, renderer } = setup(['salon', 'chimenea']);
    renderer.dispose();
    expect(gl.named('deleteTexture')).toHaveLength(2);
    expect(gl.named('deleteVertexArray')).toHaveLength(2);
    // Una por malla y la de los triángulos, que comparten
    expect(gl.named('deleteBuffer')).toHaveLength(3);
    expect(gl.named('deleteProgram')).toHaveLength(1);
    gl.lose();
    expect(onLost).not.toHaveBeenCalled();
  });
});
