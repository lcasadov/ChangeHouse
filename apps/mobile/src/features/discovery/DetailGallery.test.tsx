import { act, fireEvent, screen, within } from '@testing-library/react-native';

import es from '../../i18n/locales/es-ES.json';
import { discoveryCard } from '../../test-support/fake-discovery';
import { renderThemed, styleOf } from '../../test-utils';
import { DetailGallery } from './DetailGallery';

const photos = es.discovery.photos;
const TITLE = 'Piso en Lavapiés';
const PHOTOS = 4;

const position = (index: number) =>
  photos.position.replace('{{position}}', String(index)).replace('{{total}}', String(PHOTOS));
const openLabel = photos.viewer.open_other.replace('{{count}}', String(PHOTOS));
const button = (name: string) => screen.getByRole('button', { name });
const viewer = () => within(screen.getByTestId('photo-viewer'));

const show = (photoCount = PHOTOS) =>
  renderThemed(<DetailGallery home={discoveryCard({ photoCount })} title={TITLE} />);

describe('Visor de fotos en la ficha', () => {
  it('Scenario: Abrir el visor - «Ver las 4 fotos» abre la primera, entera y con su posición', async () => {
    await show();
    expect(screen.queryByTestId('photo-viewer')).toBeNull();

    await fireEvent.press(button(openLabel));

    expect(viewer().getByText(position(1))).toBeTruthy();
    const photo = viewer().getByRole('image', { name: `Foto 1 de 4 de ${TITLE}` });
    expect(photo.props.contentFit).toBe('contain');
  });

  it('Scenario: Abrir por una foto - pulsar la tercera abre el visor en ella', async () => {
    await show();

    await fireEvent.press(screen.getByRole('image', { name: `Foto 3 de 4 de ${TITLE}` }));

    expect(viewer().getByText(position(3))).toBeTruthy();
  });

  it('Scenario: Abrir por una foto - cada foto es un botón con nombre propio que recibe el foco', async () => {
    await show();
    const second = button(`Ver en grande la foto 2 de 4 de ${TITLE}`);
    expect(second.props.focusable).not.toBe(false);

    await fireEvent(second, 'focus');
    expect(styleOf(second).outlineStyle).toBe('solid');
    await fireEvent.press(second);

    expect(viewer().getByText(position(2))).toBeTruthy();
  });

  it('Scenario: Una foto que tarda o falla - avisa mientras carga y, si falla, permite reintentarlo', async () => {
    await show();
    await fireEvent.press(button(openLabel));
    const photo = () => viewer().getByRole('image', { name: `Foto 1 de 4 de ${TITLE}` });
    expect(viewer().getByRole('progressbar', { name: 'Cargando la foto' })).toBeTruthy();

    await fireEvent(photo(), 'error', { nativeEvent: { error: 'sin conexión' } });
    expect(viewer().getByText('No hemos podido cargar esta foto.')).toBeTruthy();
    expect(viewer().queryByRole('progressbar')).toBeNull();

    await fireEvent.press(button('Reintentar'));
    expect(viewer().getByRole('progressbar')).toBeTruthy();

    await fireEvent(photo(), 'load', { nativeEvent: {} });
    expect(viewer().queryByRole('progressbar')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Reintentar' })).toBeNull();
  });

  it('Scenario: Recorrer las fotos - con los botones, y en los extremos no se ofrece seguir', async () => {
    await show();
    await fireEvent.press(button(openLabel));
    expect(screen.queryByRole('button', { name: photos.previous })).toBeNull();

    await fireEvent.press(button(photos.next));
    expect(viewer().getByText(position(2))).toBeTruthy();
    expect(button(photos.previous)).toBeTruthy();

    await fireEvent.press(button(photos.next));
    await fireEvent.press(button(photos.next));
    expect(viewer().getByText(position(4))).toBeTruthy();
    expect(screen.queryByRole('button', { name: photos.next })).toBeNull();

    await fireEvent.press(button(photos.previous));
    expect(viewer().getByText(position(3))).toBeTruthy();
  });

  it('Scenario: Recorrer las fotos - al deslizar cambia la posición', async () => {
    await show();
    await fireEvent.press(button(openLabel));
    const pager = screen.getByTestId('photo-viewer-pager');
    await fireEvent(pager, 'layout', { nativeEvent: { layout: { width: 400, height: 800 } } });

    await fireEvent.scroll(pager, { nativeEvent: { contentOffset: { x: 790, y: 0 } } });

    expect(viewer().getByText(position(3))).toBeTruthy();
  });

  it('Scenario: Cerrar el visor - se cierra con el botón y con el gesto o la tecla de volver', async () => {
    await show();

    await fireEvent.press(button(openLabel));
    await fireEvent.press(button(photos.viewer.close));
    expect(screen.queryByTestId('photo-viewer')).toBeNull();

    await fireEvent.press(button(openLabel));
    await fireEvent(screen.getByTestId('photo-viewer'), 'requestClose');
    expect(screen.queryByTestId('photo-viewer')).toBeNull();
  });

  it('con una sola foto no hay nada que recorrer', async () => {
    await show(1);

    await fireEvent.press(button(photos.viewer.open_one));

    expect(screen.queryByRole('button', { name: photos.next })).toBeNull();
    expect(screen.queryByRole('button', { name: photos.previous })).toBeNull();
  });
});

describe('Visor de fotos con teclado', () => {
  type KeyListener = (event: { key: string }) => void;
  const listeners = new Set<KeyListener>();
  const web = globalThis as unknown as Record<string, unknown>;
  const original = { add: web.addEventListener, remove: web.removeEventListener };

  beforeEach(() => {
    web.addEventListener = (type: string, listener: KeyListener) => {
      if (type === 'keydown') listeners.add(listener);
    };
    web.removeEventListener = (_type: string, listener: KeyListener) => {
      listeners.delete(listener);
    };
  });

  afterEach(() => {
    web.addEventListener = original.add;
    web.removeEventListener = original.remove;
    listeners.clear();
  });

  const press = (key: string) =>
    act(() => {
      for (const listener of [...listeners]) listener({ key });
    });

  it('Scenario: Recorrer las fotos - con las flechas, sin salirse, y deja de escuchar al cerrar', async () => {
    await show();
    await fireEvent.press(button(openLabel));

    await press('ArrowLeft');
    expect(viewer().getByText(position(1))).toBeTruthy();
    await press('ArrowRight');
    expect(viewer().getByText(position(2))).toBeTruthy();
    await press('a');
    expect(viewer().getByText(position(2))).toBeTruthy();

    await fireEvent.press(button(photos.viewer.close));
    expect(listeners.size).toBe(0);
  });
});
