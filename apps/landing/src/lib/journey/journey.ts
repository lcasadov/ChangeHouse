import { es } from '../../i18n/es';
import { journeyShots, type View } from './camera';
import { createFireSound } from './fire-sound';
import { clamp } from './math';
import { chooseMode, type JourneyMode } from './mode';
import { adaptiveQuality, renderScale } from './quality';
import { createRenderer, type JourneyRenderer } from './renderer';
import { createStills } from './stills';
import { captionOpacity, nearestStop, progressOf, stopOffset, STOPS } from './timeline';

/** Lo que el recorrido necesita del navegador y las pruebas sustituyen. */
export interface JourneyTools {
  createRenderer: (canvas: HTMLCanvasElement, onLost: () => void) => JourneyRenderer | null;
  /** `null` si el navegador no tiene sonido. */
  createAudioContext: (() => AudioContext) | null;
  decode: (image: HTMLImageElement) => Promise<void>;
}

export const browserTools = (): JourneyTools => ({
  createRenderer,
  createAudioContext: typeof AudioContext === 'undefined' ? null : () => new AudioContext(),
  decode: (image) => image.decode(),
});

const LAST = STOPS.length - 1;
/** Rapidez con la que la cámara alcanza al desplazamiento y el balanceo, al ratón. */
const CAMERA_SPEED = 4.5;
const SWAY_SPEED = 2.5;
const MAX_STEP = 0.15;
const SETTLED = 0.0004;

type Action = 'back' | 'forward' | 'motion' | 'sound' | 'start';

function findParts(doc: Document) {
  const section = doc.querySelector<HTMLElement>('#inicio');
  const stage = section?.querySelector<HTMLElement>('.stage');
  const canvas = section?.querySelector<HTMLCanvasElement>('canvas');
  const photo = section?.querySelector<HTMLImageElement>('.photo');
  const list = section?.querySelector<HTMLElement>('.stops');
  if (!section || !stage || !canvas || !photo || !list) return null;
  const buttons = Object.fromEntries(
    [...section.querySelectorAll<HTMLButtonElement>('[data-journey-action]')].map((button) => [
      button.dataset.journeyAction,
      button,
    ]),
  ) as Record<Action, HTMLButtonElement>;
  const stops = [...list.querySelectorAll<HTMLElement>('.stop')];
  return { section, stage, canvas, photo, list, stops, buttons };
}

/**
 * Convierte la portada en un recorrido por las fotos ligado al desplazamiento. El modo depende del
 * equipo y de las preferencias del visitante, y se recalcula cuando cambian. Devuelve la función
 * que lo retira y deja la primera pantalla.
 */
export function initJourney(
  doc: Document,
  view: Window,
  tools: JourneyTools = browserTools(),
): () => void {
  const parts = findParts(doc);
  if (!parts) return () => undefined;
  const { section, stage, canvas, photo, list, stops, buttons } = parts;
  const { controls } = es.journey;
  const root = doc.documentElement;

  const retired: Array<() => void> = [];
  const listen = (target: EventTarget, type: string, handler: (event: Event) => void) => {
    target.addEventListener(type, handler, { passive: true });
    retired.push(() => target.removeEventListener(type, handler));
  };

  const reducedMotion = view.matchMedia('(prefers-reduced-motion: reduce)');
  const { connection } = view.navigator as Navigator & { connection?: { saveData?: boolean } };
  const saveData = connection?.saveData === true;

  let mode: JourneyMode = 'single';
  let requested = false;
  /** La primera pantalla ya se ha cargado: se pueden pedir las demás fotos. */
  let loaded = doc.readyState === 'complete';
  let renderer: JourneyRenderer | null = null;
  let webgl = true;
  let moving = true;
  /** Se ha retirado: lo que aún estuviera en marcha ya no debe tocar la página. */
  let disposed = false;
  /** Parada a la que se está yendo con los controles, mientras dura el desplazamiento. */
  let aim: number | null = null;
  /** Avance que se ve; en el recorrido animado va por detrás del desplazamiento. */
  let progress = 0;
  let range = 0;
  let frame = 0;
  let previous = 0;
  let time = 0;
  const pointer = { x: 0, y: 0 };
  const sway: [number, number] = [0, 0];
  const quality = adaptiveQuality();

  const sound = tools.createAudioContext && createFireSound(tools.createAudioContext);
  const stills = createStills(photo, tools.decode, (id, image) => {
    if (disposed) return;
    if (mode === 'relief') renderer?.load(id, image);
    update();
  });

  const stageView = (): View => ({ width: stage.offsetWidth, height: stage.offsetHeight });
  const target = () => progressOf(-section.getBoundingClientRect().top, range);
  const currentStop = () => aim ?? nearestStop(target());
  const inView = () => section.getBoundingClientRect().bottom > 0;
  const scrollTo = (top: number, behavior: ScrollBehavior) => view.scrollTo({ top, behavior });
  const sectionTop = () => section.getBoundingClientRect().top + view.scrollY;

  /** El fuego calla con la pestaña oculta y mientras no haya un control para silenciarlo. */
  const updateSound = () => sound?.update(progress, doc.hidden || mode === 'single');

  // ---------- Lo que se ve ----------

  const resizeCanvas = () => {
    const size = stageView();
    const scale = renderScale(size, view.devicePixelRatio, quality.value);
    renderer?.resize(size.width * scale, size.height * scale);
  };

  const showStops = () => {
    const active = nearestStop(progress);
    for (const [index, stop] of stops.entries()) {
      const opacity = captionOpacity(index, progress);
      const drift = (progress < (STOPS[index] ?? 0) ? 1 : -1) * (1 - opacity);
      stop.style.opacity = String(opacity);
      stop.style.setProperty('--drift', String(drift));
      stop.toggleAttribute('data-active', index === active);
    }
    stills.show(active);
    updateSound();
  };

  /** Deja la primera pantalla como venía en la página, sin rastro de la parada en la que se estaba. */
  const resetStops = () => {
    progress = 0;
    aim = null;
    for (const stop of stops) {
      stop.style.removeProperty('opacity');
      stop.style.removeProperty('--drift');
      stop.removeAttribute('data-active');
    }
    stills.show(0);
  };

  const showControls = () => {
    const stop = currentStop();
    // `aria-disabled` y no `disabled`: el botón pulsado no pierde el foco al llegar al extremo
    buttons.back.setAttribute('aria-disabled', String(stop === 0));
    buttons.forward.setAttribute('aria-disabled', String(stop === LAST));
  };

  const animate = (now: number) => {
    frame = 0;
    const spent = previous ? (now - previous) / 1000 : 0;
    const elapsed = Math.min(MAX_STEP, spent);
    previous = now;
    if (moving) time += elapsed;
    const goal = target();
    const rest = [moving ? pointer.x : 0, moving ? pointer.y : 0] as const;
    progress += (goal - progress) * (1 - Math.exp(-elapsed * CAMERA_SPEED));
    if (Math.abs(goal - progress) < SETTLED) progress = goal;
    for (const axis of [0, 1] as const) {
      sway[axis] += (rest[axis] - sway[axis]) * Math.min(1, elapsed * SWAY_SPEED);
      if (Math.abs(rest[axis] - sway[axis]) < SETTLED) sway[axis] = rest[axis];
    }
    if (quality.frame(spent)) resizeCanvas();
    if (quality.exhausted) {
      giveUp();
      return;
    }

    const size = stageView();
    // Mientras se prepara, el lienzo es transparente y se ve la foto fija de debajo
    const drawn = renderer?.draw(journeyShots(progress, size), size, { time, sway });
    showStops();
    const still = drawn && !moving && progress === goal && sway[0] === 0 && sway[1] === 0;
    if (!still) wake();
    else previous = 0;
  };

  const sleep = () => {
    if (frame) view.cancelAnimationFrame(frame);
    frame = 0;
    previous = 0;
  };

  /** Pide el siguiente fotograma solo si alguien va a verlo. */
  function wake() {
    if (mode !== 'relief' || doc.hidden || !inView()) return sleep();
    if (!frame) frame = view.requestAnimationFrame(animate);
  }

  /** Lleva a la pantalla el desplazamiento actual, en el modo que toque. */
  function update() {
    if (mode === 'single') {
      resetStops();
      updateSound();
      return;
    }
    if (aim === nearestStop(target())) aim = null;
    showControls();
    if (mode === 'stills') {
      progress = STOPS[currentStop()] ?? 0;
      showStops();
    } else if (inView()) {
      wake();
    } else {
      // Ya no se dibuja, pero el sonido tiene que saber que la chimenea queda lejos
      progress = target();
      showStops();
      sleep();
    }
  }

  // ---------- Modo ----------

  /** El equipo no puede con el dibujo, o ha dejado de poder: fotos fijas el resto de la visita. */
  const giveUp = () => {
    webgl = false;
    renderer?.dispose();
    renderer = null;
    refresh();
  };

  /** El recorrido se puede dibujar; prepara el dibujo la primera vez que hace falta. */
  const canDraw = () => {
    if (webgl && !renderer) {
      renderer = tools.createRenderer(canvas, giveUp);
      webgl = renderer !== null;
    }
    return webgl;
  };

  const decideMode = (): JourneyMode => {
    // Se mide con la disposición del recorrido puesta: es la única que puede cortar un texto
    section.dataset.journey = 'stills';
    const conditions = {
      height: view.innerHeight,
      fits: stops.every((stop) => stop.offsetHeight <= list.clientHeight),
      reducedMotion: reducedMotion.matches,
      requested,
      webgl: true,
    };
    section.toggleAttribute(
      'data-offer',
      saveData && !requested && chooseMode({ ...conditions, saveData: false }) !== 'single',
    );
    const wanted = chooseMode({ ...conditions, saveData });
    return wanted === 'relief' && !canDraw() ? 'stills' : wanted;
  };

  /** Tras cambiar el alto de la portada, deja al visitante donde estaba. */
  const keepPlace = (before: { bottom: number; height: number; place: number }) => {
    const grown = section.offsetHeight - before.height;
    if (before.bottom <= 0) {
      if (grown !== 0) scrollTo(view.scrollY + grown, 'instant');
    } else if (before.place > 0 && grown !== 0) {
      scrollTo(sectionTop() + before.place * range, 'instant');
    }
  };

  const start = () => {
    stills.loadAll();
    if (mode !== 'relief') return;
    resizeCanvas();
    for (const [id, image] of stills.ready()) renderer?.load(id, image);
  };

  function refresh() {
    if (disposed) return;
    const before = {
      bottom: section.getBoundingClientRect().bottom,
      height: section.offsetHeight,
      place: mode === 'single' ? 0 : target(),
    };
    // El navegador también intenta mantener la posición al cambiar el alto; se hace una sola vez
    root.style.setProperty('overflow-anchor', 'none');
    mode = decideMode();
    section.dataset.journey = mode;
    range = mode === 'single' ? 0 : section.offsetHeight - stage.offsetHeight;
    keepPlace(before);
    root.style.removeProperty('overflow-anchor');

    if (mode !== 'relief') sleep();
    if (mode !== 'single' && loaded) start();
    update();
  }

  // ---------- Controles ----------

  const goTo = (index: number, behavior: ScrollBehavior) => {
    const stop = clamp(index, 0, LAST);
    if (stop === currentStop()) return;
    aim = stop;
    scrollTo(sectionTop() + stopOffset(stop, range), behavior);
    update();
  };
  const step = (by: number) => goTo(currentStop() + by, mode === 'relief' ? 'smooth' : 'instant');

  const actions: Record<Action, () => void> = {
    back: () => step(-1),
    forward: () => step(1),
    motion() {
      moving = !moving;
      buttons.motion.setAttribute('aria-label', moving ? controls.pause : controls.resume);
      buttons.motion.dataset.state = moving ? 'on' : 'off';
      wake();
    },
    sound() {
      sound?.toggle();
      const on = sound?.on ?? false;
      buttons.sound.setAttribute('aria-label', on ? controls.soundOff : controls.soundOn);
      buttons.sound.dataset.state = on ? 'on' : 'off';
    },
    start() {
      requested = true;
      refresh();
      buttons.forward.focus();
    },
  };

  /** Los enlaces de la portada y de su cabecera llegan de un salto, sin cruzar el recorrido. */
  const jump = () => {
    root.style.scrollBehavior = 'auto';
    view.setTimeout(() => root.style.removeProperty('scroll-behavior'), 0);
  };

  listen(section, 'click', (event) => {
    const clicked = event.target as Element;
    const action = clicked.closest<HTMLElement>('[data-journey-action]')?.dataset.journeyAction;
    if (action) actions[action as Action]();
    else if (clicked.closest('a[href^="#"]')) jump();
  });
  listen(doc, 'click', (event) => {
    if ((event.target as Element).closest('.site-header a[href*="#"]')) jump();
  });
  listen(list, 'focusin', (event) => {
    const stop = stops.findIndex((item) => item.contains(event.target as Node));
    if (mode === 'single' || stop < 0) return;
    if (stop === currentStop() && captionOpacity(stop, progress) === 1) return;
    // El texto con el foco se ve ya, sin esperar al desplazamiento ni a la cámara
    aim = stop;
    scrollTo(sectionTop() + stopOffset(stop, range), 'instant');
    progress = STOPS[stop] ?? 0;
    update();
    showStops();
  });
  listen(view, 'scroll', update);
  for (const type of ['wheel', 'touchstart', 'scrollend'])
    listen(view, type, () => {
      aim = null;
    });
  listen(view, 'resize', refresh);
  listen(view, 'load', () => {
    loaded = true;
    refresh();
  });
  listen(reducedMotion, 'change', refresh);
  listen(doc, 'visibilitychange', () => {
    updateSound();
    wake();
  });
  listen(view, 'pointermove', (event) => {
    const { pointerType, clientX, clientY } = event as PointerEvent;
    if (pointerType !== 'mouse') return;
    pointer.x = (clientX / view.innerWidth) * 2 - 1;
    pointer.y = (clientY / view.innerHeight) * 2 - 1;
  });

  // El aviso de cookies quita sitio a los textos: al abrirse o cerrarse, se vuelve a medir. En el
  // fotograma siguiente, cuando el propio aviso ya ha actualizado el espacio que reserva
  const banner = doc.querySelector('#cookie-banner');
  const observer =
    banner && typeof ResizeObserver !== 'undefined'
      ? new ResizeObserver(() => view.requestAnimationFrame(refresh))
      : null;
  if (banner) observer?.observe(banner);

  buttons.sound.hidden = !sound;
  refresh();

  return () => {
    disposed = true;
    for (const retire of retired) retire();
    observer?.disconnect();
    sleep();
    sound?.dispose();
    renderer?.dispose();
    resetStops();
    delete section.dataset.journey;
    section.removeAttribute('data-offer');
  };
}
