import { beforeEach, describe, expect, it, vi } from 'vitest';

import { es } from '../../i18n/es';
import Home from '../../pages/index.astro';
import { renderDocument } from '../../tests/render';
import type { Shot } from './camera';
import { initJourney, type JourneyTools } from './journey';
import type { PhotoId } from './photos';
import { STOPS } from './timeline';

const HEIGHT = 800;
const RANGE = HEIGHT * 8;
const { controls } = es.journey;

interface Options {
  reducedMotion?: boolean;
  saveData?: boolean;
  webgl?: boolean;
  height?: number;
  textHeight?: number;
  loaded?: boolean;
  audio?: boolean;
  fails?: PhotoId;
  /** El dibujo aún se está preparando. */
  preparing?: () => boolean;
  /** Desplazamiento con el que se abre la página. */
  scrollY?: number;
}

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

/** Ventana de prueba con el desplazamiento, las medidas y los fotogramas bajo control. */
function fakeView(options: Options) {
  const target = new EventTarget();
  const motion = Object.assign(new EventTarget(), { matches: options.reducedMotion ?? false });
  const frames: FrameRequestCallback[] = [];
  let clock = 0;
  const scrolls: ScrollToOptions[] = [];
  const view = Object.assign(target, {
    innerWidth: 1280,
    innerHeight: options.height ?? HEIGHT,
    devicePixelRatio: 1,
    scrollY: options.scrollY ?? 0,
    navigator: { connection: { saveData: options.saveData ?? false } },
    matchMedia: () => motion,
    requestAnimationFrame: (callback: FrameRequestCallback) => frames.push(callback),
    cancelAnimationFrame: () => frames.splice(0),
    setTimeout: (callback: () => void) => setTimeout(callback, 0),
    scrollTo(to: ScrollToOptions) {
      scrolls.push(to);
      view.scrollY = to.top ?? 0;
      target.dispatchEvent(new Event('scroll'));
    },
  });
  return {
    view: view as unknown as Window,
    motion,
    scrolls,
    pending: () => frames.length,
    /** Deja pasar segundos de animación, fotograma a fotograma. */
    run(seconds: number, step = 0.02) {
      for (let elapsed = 0; elapsed < seconds; elapsed += step) {
        clock += step * 1000;
        for (const frame of frames.splice(0)) frame(clock);
      }
    },
    emit: (type: string, init: object = {}) =>
      target.dispatchEvent(Object.assign(new Event(type), init)),
    scroll(top: number) {
      view.scrollY = top;
      target.dispatchEvent(new Event('scroll'));
    },
    resize(height: number) {
      view.innerHeight = height;
      target.dispatchEvent(new Event('resize'));
    },
  };
}

async function setup(options: Options = {}) {
  const doc = await renderDocument(Home);
  const window = fakeView(options);
  const { view } = window;
  const section = doc.querySelector<HTMLElement>('#inicio')!;
  const get = <T extends HTMLElement>(selector: string) => section.querySelector<T>(selector)!;
  const stage = get('.stage');
  const stops = [...section.querySelectorAll<HTMLElement>('.stop')];

  const tour = () => ['relief', 'stills'].includes(section.dataset.journey ?? '');
  const sectionHeight = () => view.innerHeight * (tour() ? 9 : 1);
  const measure = (element: HTMLElement, name: string, value: () => number) =>
    Object.defineProperty(element, name, { get: value, configurable: true });
  measure(section, 'offsetHeight', sectionHeight);
  measure(stage, 'offsetHeight', () => view.innerHeight);
  measure(stage, 'offsetWidth', () => view.innerWidth);
  measure(get('.stops'), 'clientHeight', () => view.innerHeight - 200);
  for (const stop of stops) measure(stop, 'offsetHeight', () => options.textHeight ?? 300);
  section.getBoundingClientRect = () =>
    ({ top: -view.scrollY, bottom: sectionHeight() - view.scrollY }) as DOMRect;

  const drawn: Array<{ shots: readonly Shot[]; time: number; sway: readonly number[] }> = [];
  const uploaded: PhotoId[] = [];
  let lose = () => {};
  const renderer = {
    has: (photo: PhotoId) => uploaded.includes(photo),
    load: (photo: PhotoId) => uploaded.push(photo),
    resize: vi.fn<() => void>(),
    draw(shots: readonly Shot[], _view: unknown, scene: { time: number; sway: number[] }) {
      if (options.preparing?.()) return false;
      drawn.push({ shots, time: scene.time, sway: [...scene.sway] });
      return true;
    },
    dispose: vi.fn<() => void>(),
  };
  const levels: number[] = [];
  const close = vi.fn<() => Promise<void>>(() => Promise.resolve());
  const node = { connect: () => undefined, start: () => undefined };
  const createAudioContext = vi.fn(
    () =>
      ({
        sampleRate: 100,
        currentTime: 0,
        resume: () => Promise.resolve(),
        close,
        createGain: () => ({
          ...node,
          gain: { value: 0, setTargetAtTime: (level: number) => levels.push(level) },
        }),
        createBuffer: (_: number, length: number) => {
          const data = new Float32Array(length);
          return { getChannelData: () => data };
        },
        createBufferSource: () => ({ ...node }),
      }) as unknown as AudioContext,
  );
  const tools: JourneyTools = {
    createRenderer: vi.fn<JourneyTools['createRenderer']>((_canvas, onLost) => {
      lose = onLost;
      return options.webgl === false
        ? null
        : (renderer as unknown as ReturnType<JourneyTools['createRenderer']>);
    }),
    createAudioContext: options.audio === false ? null : createAudioContext,
    decode: (image) =>
      options.fails && image.getAttribute('src')?.includes(options.fails)
        ? Promise.reject(new Error('EncodingError'))
        : Promise.resolve(),
  };
  let hidden = false;
  Object.defineProperty(doc, 'hidden', { get: () => hidden, configurable: true });
  Object.defineProperty(doc, 'readyState', {
    value: options.loaded === false ? 'interactive' : 'complete',
  });
  const DocEvent = (doc.defaultView as unknown as { Event: typeof Event }).Event;
  const fire = (element: EventTarget, type: string) =>
    element.dispatchEvent(new DocEvent(type, { bubbles: true, cancelable: true }));

  const dispose = initJourney(doc, view, tools);
  await flush();
  const button = (name: string) => get<HTMLButtonElement>(`[data-journey-action="${name}"]`);
  return {
    ...window,
    doc,
    section,
    stops,
    drawn,
    uploaded,
    renderer,
    tools,
    levels,
    close,
    createAudioContext,
    dispose,
    fire,
    button,
    lose: () => lose(),
    click: (name: string) => fire(button(name), 'click'),
    hide(value: boolean) {
      hidden = value;
      fire(doc, 'visibilitychange');
    },
    activeStop: () => stops.findIndex((stop) => stop.hasAttribute('data-active')),
    photoShown: () =>
      section
        .querySelector('.photo[data-shown]')
        ?.getAttribute('src')
        ?.match(/viaje\/(\w+)-/)?.[1],
    photos: () => section.querySelectorAll('.photo').length,
  };
}
type Journey = Awaited<ReturnType<typeof setup>>;
const disabled = (journey: Journey, name: string) =>
  journey.button(name).getAttribute('aria-disabled') === 'true';

describe('Recorrido fotográfico de la portada', () => {
  let journey: Journey;

  beforeEach(async () => {
    journey = await setup();
  });

  it('Scenario: Avanzar con el desplazamiento - pasan las seis paradas en orden con su texto', () => {
    expect(journey.section.dataset.journey).toBe('relief');
    for (const [index, stop] of STOPS.entries()) {
      journey.scroll(stop * RANGE);
      journey.run(3);
      expect(journey.activeStop()).toBe(index);
      expect(Number(journey.stops[index]?.style.opacity)).toBeCloseTo(1);
      const others = journey.stops.filter((_, other) => other !== index);
      expect(others.map(({ style }) => Number(style.opacity))).toEqual([0, 0, 0, 0, 0]);
    }
  });

  it('Scenario: Retroceder - al subir vuelve a la parada anterior', () => {
    journey.scroll(0.42 * RANGE);
    journey.run(3);
    expect(journey.activeStop()).toBe(2);
    journey.scroll(0.2 * RANGE);
    journey.run(3);
    expect(journey.activeStop()).toBe(1);
    expect(journey.drawn.at(-1)?.shots.at(-1)?.photo).toBe('chimenea');
  });

  it('la cámara persigue el desplazamiento sin saltos', () => {
    journey.run(0.5);
    journey.scroll(0.2 * RANGE);
    journey.run(0.1);
    const zoom = journey.drawn.at(-1)?.shots[0]?.zoom ?? 0;
    expect(zoom).toBeGreaterThan(1);
    expect(zoom).toBeLessThan(1.4);
  });

  it('Scenario: Ir de parada en parada - «Acercar» y «Alejar» recorren las seis y se deshabilitan en los extremos', () => {
    expect(disabled(journey, 'back')).toBe(true);
    expect(disabled(journey, 'forward')).toBe(false);
    for (const stop of STOPS.slice(1)) {
      journey.click('forward');
      expect(journey.view.scrollY).toBeCloseTo(stop * RANGE);
    }
    expect(disabled(journey, 'forward')).toBe(true);
    const visits = journey.scrolls.length;
    journey.click('forward');
    expect(journey.scrolls).toHaveLength(visits);

    journey.click('back');
    expect(journey.view.scrollY).toBeCloseTo(0.83 * RANGE);
    expect(journey.scrolls.at(-1)?.behavior).toBe('smooth');
  });

  it('pulsar «Acercar» dos veces seguidas avanza dos paradas aunque el desplazamiento aún no haya llegado', () => {
    const travelling = vi.spyOn(journey.view, 'scrollTo').mockImplementation(() => undefined);
    journey.click('forward');
    journey.click('forward');
    expect(travelling.mock.calls.map(([to]) => (to as ScrollToOptions).top)).toEqual([
      0.2 * RANGE,
      0.42 * RANGE,
    ]);
    // Si el visitante toma el control con la rueda, se vuelve a contar desde donde está
    journey.emit('wheel');
    journey.click('forward');
    expect((travelling.mock.lastCall?.[0] as ScrollToOptions | undefined)?.top).toBe(0.2 * RANGE);
  });

  it('Scenario: Foco visible con teclado - al llegar el foco a la última parada, el recorrido va a ella', () => {
    journey.fire(journey.stops[5]!.querySelector('a')!, 'focusin');
    expect(journey.view.scrollY).toBe(RANGE);
    expect(journey.scrolls.at(-1)?.behavior).toBe('instant');
    const visits = journey.scrolls.length;
    journey.fire(journey.stops[5]!.querySelector('a')!, 'focusin');
    expect(journey.scrolls).toHaveLength(visits);
  });

  it('Scenario: Foco visible con teclado - el texto con el foco se ve sin esperar a la cámara', () => {
    journey.run(0.1);
    journey.fire(journey.stops[5]!.querySelector('a')!, 'focusin');
    expect(journey.stops.map(({ style }) => Number(style.opacity))).toEqual([0, 0, 0, 0, 0, 1]);
  });

  it('Scenario: Foco visible con teclado - también si el desplazamiento ya llegó y la cámara no', () => {
    journey.run(0.1);
    journey.scroll(0.95 * RANGE);
    journey.fire(journey.stops[5]!.querySelector('a')!, 'focusin');
    expect(Number(journey.stops[5]?.style.opacity)).toBe(1);
  });

  it('Scenario: Foco visible con teclado - también a mitad del desplazamiento de «Acercar»', () => {
    journey.scroll(0.83 * RANGE);
    journey.run(3);
    const travelling = vi.spyOn(journey.view, 'scrollTo').mockImplementation(() => undefined);
    journey.click('forward');
    travelling.mockRestore();
    journey.fire(journey.stops[5]!.querySelector('a')!, 'focusin');
    expect(journey.view.scrollY).toBe(RANGE);
    expect(Number(journey.stops[5]?.style.opacity)).toBe(1);
  });

  it('Scenario: Saltar el recorrido - el salto no pasa por las paradas que faltan', async () => {
    const root = journey.doc.documentElement;
    journey.fire(journey.section.querySelector('.skip')!, 'click');
    expect(root.style.scrollBehavior).toBe('auto');
    await flush();
    expect(root.style.scrollBehavior ?? '').toBe('');
  });

  it('los enlaces de la cabecera tampoco cruzan el recorrido, y los del resto de la página no cambian', async () => {
    const root = journey.doc.documentElement;
    journey.fire(journey.doc.querySelector('.site-header a[href="/#lista-de-espera"]')!, 'click');
    expect(root.style.scrollBehavior).toBe('auto');
    await flush();
    expect(root.style.scrollBehavior ?? '').toBe('');
    journey.fire(journey.doc.querySelector('.site-header a[href="/guias"]')!, 'click');
    expect(root.style.scrollBehavior ?? '').toBe('');
  });

  it('deja de dibujar cuando la portada no está a la vista y sigue al volver', () => {
    journey.scroll(RANGE + HEIGHT + 10);
    journey.run(1);
    expect(journey.pending()).toBe(0);
    const before = journey.drawn.length;
    journey.scroll(RANGE);
    journey.run(0.1);
    expect(journey.drawn.length).toBeGreaterThan(before);
  });

  it('deja de dibujar con la pestaña oculta y sigue al volver', () => {
    journey.run(0.1);
    journey.hide(true);
    journey.run(0.1);
    expect(journey.pending()).toBe(0);
    journey.hide(false);
    expect(journey.pending()).toBe(1);
  });

  it('el ratón balancea la foto; el toque no', () => {
    journey.emit('pointermove', { pointerType: 'touch', clientX: 1280, clientY: 800 });
    journey.run(1);
    expect(journey.drawn.at(-1)?.sway).toEqual([0, 0]);
    journey.emit('pointermove', { pointerType: 'mouse', clientX: 1280, clientY: 800 });
    journey.run(4);
    expect(journey.drawn.at(-1)?.sway[0]).toBeCloseTo(1, 1);
  });

  it('al retirarlo deja de escuchar y de dibujar, y vuelve a la primera pantalla', () => {
    journey.dispose();
    expect(journey.renderer.dispose).toHaveBeenCalledTimes(1);
    expect(journey.section.dataset.journey).toBeUndefined();
    expect(journey.pending()).toBe(0);
    const visits = journey.scrolls.length;
    journey.click('forward');
    journey.emit('scroll');
    journey.emit('resize');
    expect(journey.scrolls).toHaveLength(visits);
    expect(journey.pending()).toBe(0);
  });
});

describe('Control del movimiento y alternativas al recorrido', () => {
  it('Scenario: Detener y reanudar el movimiento - para el fuego y el balanceo, no el recorrido', async () => {
    const journey = await setup();
    const motion = journey.button('motion');
    expect(motion.getAttribute('aria-label')).toBe(controls.pause);
    journey.run(1);
    journey.click('motion');
    expect(motion.getAttribute('aria-label')).toBe(controls.resume);
    journey.emit('pointermove', { pointerType: 'mouse', clientX: 1280, clientY: 800 });
    const stopped = journey.drawn.at(-1)?.time;
    journey.scroll(0.42 * RANGE);
    journey.run(3);
    expect(journey.drawn.at(-1)?.time).toBe(stopped);
    expect(journey.drawn.at(-1)?.sway[0]).toBeCloseTo(0);
    expect(journey.activeStop()).toBe(2);
    // Ya no cambia nada: no se gasta en dibujar lo mismo
    expect(journey.pending()).toBe(0);

    journey.click('motion');
    expect(motion.getAttribute('aria-label')).toBe(controls.pause);
    journey.run(1);
    expect(journey.drawn.at(-1)?.time).toBeGreaterThan(stopped ?? 0);
  });

  it('aunque se detenga el movimiento, sigue esperando a que el dibujo esté preparado', async () => {
    let preparing = true;
    const journey = await setup({ preparing: () => preparing });
    journey.click('motion');
    journey.run(0.2);
    expect(journey.pending()).toBe(1);
    preparing = false;
    journey.run(0.2);
    expect(journey.drawn.length).toBeGreaterThan(0);
    expect(journey.pending()).toBe(0);
  });

  it('Scenario: Movimiento reducido - fotos fijas, cambios inmediatos y nada animado', async () => {
    const journey = await setup({ reducedMotion: true });
    expect(journey.section.dataset.journey).toBe('stills');
    expect(journey.tools.createRenderer).not.toHaveBeenCalled();
    journey.click('forward');
    expect(journey.scrolls.at(-1)?.behavior).toBe('instant');
    expect(journey.pending()).toBe(0);
    expect(journey.activeStop()).toBe(1);
    expect(journey.photoShown()).toBe('chimenea');
    expect(journey.stops.map(({ style }) => Number(style.opacity))).toEqual([0, 1, 0, 0, 0, 0]);
  });

  it('Scenario: Movimiento reducido - si se activa a mitad de la visita, cambia sin recargar y sin perder la parada', async () => {
    const journey = await setup();
    journey.scroll(0.62 * RANGE);
    journey.run(3);
    journey.motion.matches = true;
    journey.motion.dispatchEvent(new Event('change'));
    expect(journey.section.dataset.journey).toBe('stills');
    expect(journey.pending()).toBe(0);
    expect(journey.activeStop()).toBe(3);
    expect(journey.photoShown()).toBe('enfrente');
    journey.motion.matches = false;
    journey.motion.dispatchEvent(new Event('change'));
    expect(journey.section.dataset.journey).toBe('relief');
    expect(journey.pending()).toBe(1);
  });

  it('Scenario: Sin aceleración gráfica - sin WebGL2 muestra la foto fija de cada parada', async () => {
    const journey = await setup({ webgl: false });
    expect(journey.section.dataset.journey).toBe('stills');
    journey.scroll(0.42 * RANGE);
    expect(journey.photoShown()).toBe('jardin');
    expect(journey.activeStop()).toBe(2);
  });

  it('Scenario: Sin aceleración gráfica - si se pierde a mitad de la visita, pasa a fotos fijas', async () => {
    const journey = await setup();
    journey.scroll(0.42 * RANGE);
    journey.lose();
    expect(journey.section.dataset.journey).toBe('stills');
    expect(journey.photoShown()).toBe('jardin');
    expect(journey.pending()).toBe(0);
    journey.resize(HEIGHT);
    expect(journey.section.dataset.journey).toBe('stills');
  });

  it('Scenario: Sin aceleración gráfica - un equipo que no puede con la animación pasa a fotos fijas', async () => {
    const journey = await setup();
    journey.run(80, 0.3);
    expect(journey.section.dataset.journey).toBe('stills');
    expect(journey.pending()).toBe(0);
    // Las texturas de la animación ya no sirven: no se quedan ocupando memoria
    expect(journey.renderer.dispose).toHaveBeenCalledTimes(1);
    journey.dispose();
    expect(journey.renderer.dispose).toHaveBeenCalledTimes(1);
  });

  it('Scenario: Ahorro de datos - solo la primera foto hasta pulsar «Ver el recorrido»', async () => {
    const journey = await setup({ saveData: true });
    expect(journey.section.dataset.journey).toBe('single');
    expect(journey.section.hasAttribute('data-offer')).toBe(true);
    expect(journey.photos()).toBe(1);

    const focus = vi.spyOn(journey.button('forward'), 'focus');
    journey.click('start');
    await flush();
    expect(journey.section.dataset.journey).toBe('relief');
    expect(journey.section.hasAttribute('data-offer')).toBe(false);
    expect(journey.photos()).toBe(5);
    // El botón pulsado desaparece: el foco pasa al siguiente control útil
    expect(focus).toHaveBeenCalledTimes(1);
  });

  it('Scenario: Ventana muy baja - solo la primera foto, sin ofrecer el recorrido', async () => {
    const journey = await setup({ height: 256, saveData: true });
    expect(journey.section.dataset.journey).toBe('single');
    expect(journey.section.hasAttribute('data-offer')).toBe(false);
    expect(journey.photos()).toBe(1);
    journey.scroll(400);
    expect(journey.scrolls).toEqual([]);
  });

  it('Scenario: Ventana muy baja - al crecer o encoger la ventana cambia de modo', async () => {
    const journey = await setup();
    journey.scroll(0.42 * RANGE);
    journey.resize(300);
    expect(journey.section.dataset.journey).toBe('single');
    expect(journey.view.scrollY).toBe(0);
    journey.resize(HEIGHT);
    expect(journey.section.dataset.journey).toBe('relief');
  });

  it('Scenario: Ventana muy baja - a mitad del recorrido, vuelven el titular y la primera foto', async () => {
    const journey = await setup();
    journey.scroll(0.42 * RANGE);
    journey.run(3);
    expect(journey.photoShown()).toBe('jardin');
    journey.resize(300);
    expect(journey.photoShown()).toBe('salon');
    for (const { style } of journey.stops) {
      expect(style.opacity ?? '').toBe('');
      expect(style.getPropertyValue('--drift') ?? '').toBe('');
    }
    journey.resize(HEIGHT);
    journey.run(1);
    expect(journey.activeStop()).toBe(0);
    expect(Number(journey.stops[0]?.style.opacity)).toBe(1);
  });

  it('si un texto no cabe, no hay recorrido y nada queda cortado', async () => {
    const journey = await setup({ textHeight: 700 });
    expect(journey.section.dataset.journey).toBe('single');
  });

  it('si la página se abre más abajo, alargar la portada no mueve lo que se estaba viendo', async () => {
    const journey = await setup({ scrollY: 2000 });
    expect(journey.section.dataset.journey).toBe('relief');
    // La portada pasa de 1 a 9 ventanas de alto
    expect(journey.view.scrollY).toBe(2000 + RANGE);
  });

  it('Scenario: Sonido solo a petición - se activa, se silencia y se apaga al ocultar la pestaña', async () => {
    const journey = await setup();
    const sound = journey.button('sound');
    journey.scroll(0.2 * RANGE);
    journey.run(3);
    expect(journey.createAudioContext).not.toHaveBeenCalled();
    expect(sound.getAttribute('aria-label')).toBe(controls.soundOn);

    journey.click('sound');
    expect(sound.getAttribute('aria-label')).toBe(controls.soundOff);
    expect(journey.levels.at(-1)).toBe(0.5);
    journey.hide(true);
    expect(journey.levels.at(-1)).toBe(0);
    journey.hide(false);
    expect(journey.levels.at(-1)).toBe(0.5);
    journey.scroll(0.62 * RANGE);
    journey.run(3);
    expect(journey.levels.at(-1)).toBe(0);

    journey.click('sound');
    expect(sound.getAttribute('aria-label')).toBe(controls.soundOn);
    journey.dispose();
    expect(journey.close).toHaveBeenCalledTimes(1);
  });

  it('Scenario: Sonido solo a petición - calla mientras no hay control para silenciarlo', async () => {
    const journey = await setup();
    journey.scroll(0.2 * RANGE);
    journey.run(3);
    journey.click('sound');
    expect(journey.levels.at(-1)).toBe(0.5);
    // Al girar el móvil, la ventana queda baja y los controles desaparecen
    journey.resize(390);
    expect(journey.levels.at(-1)).toBe(0);
    journey.hide(true);
    journey.hide(false);
    expect(journey.levels.at(-1)).toBe(0);
    journey.resize(HEIGHT);
    journey.run(1);
    expect(journey.levels.at(-1)).toBe(0.5);
  });

  it('al retirarlo a mitad del recorrido vuelven el titular y la primera foto', async () => {
    const journey = await setup();
    journey.scroll(0.42 * RANGE);
    journey.run(3);
    journey.dispose();
    expect(journey.photoShown()).toBe('salon');
    expect(journey.activeStop()).toBe(-1);
    expect(journey.stops[0]?.style.opacity ?? '').toBe('');
  });

  it('al retirarlo, las fotos que acaban de llegar ya no se usan', async () => {
    const journey = await setup({ loaded: false });
    journey.emit('load');
    journey.dispose();
    await flush();
    expect(journey.uploaded).toEqual([]);
    expect(journey.pending()).toBe(0);
  });

  it('al retirarlo, un cambio pendiente del aviso de cookies no lo vuelve a activar', async () => {
    let resized = () => {};
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(callback: () => void) {
          resized = callback;
        }
        observe() {}
        disconnect() {}
      },
    );
    const journey = await setup({ reducedMotion: true });
    vi.unstubAllGlobals();
    resized();
    expect(journey.pending()).toBe(1);
    journey.dispose();
    journey.run(0.1);
    expect(journey.section.dataset.journey).toBeUndefined();
  });

  it('sin sonido en el navegador no se ofrece oírlo', async () => {
    const journey = await setup({ audio: false });
    expect(journey.button('sound').hidden).toBe(true);
  });
});

describe('Fotografías del recorrido', () => {
  it('Scenario: Carga por orden - las otras cuatro fotos solo se piden al terminar de cargar la página', async () => {
    const journey = await setup({ loaded: false });
    expect(journey.photos()).toBe(1);
    journey.emit('load');
    await flush();
    expect(journey.photos()).toBe(5);
    expect(journey.uploaded).toEqual(['salon', 'chimenea', 'jardin', 'enfrente', 'salon2']);
  });

  it('las fotos añadidas son decorativas y ofrecen los dos anchos', async () => {
    const journey = await setup();
    for (const photo of journey.section.querySelectorAll('.photo')) {
      expect(photo.getAttribute('alt')).toBe('');
      expect(photo.getAttribute('srcset')).toMatch(/1600w, .+1920w$/);
    }
  });

  it('Scenario: Una fotografía no carga - se queda la última disponible con el texto de la parada', async () => {
    const journey = await setup({ webgl: false, fails: 'jardin' });
    journey.scroll(0.42 * RANGE);
    expect(journey.photoShown()).toBe('chimenea');
    expect(journey.activeStop()).toBe(2);
    journey.scroll(0.62 * RANGE);
    expect(journey.photoShown()).toBe('enfrente');
  });
});

describe('Páginas sin portada', () => {
  it('no hace nada', async () => {
    const doc = await renderDocument(Home);
    doc.querySelector('#inicio')?.remove();
    expect(() => initJourney(doc, fakeView({}).view)()).not.toThrow();
  });
});
