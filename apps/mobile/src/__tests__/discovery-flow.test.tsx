import { fireEvent, screen, waitFor, within } from '@testing-library/react-native';
import { Image } from 'expo-image';

import { formatEuros } from '../features/homes/home-form';
import type { Home } from '../features/homes/homes-api';
import es from '../i18n/locales/es-ES.json';
import { authUser, FakeAuthService } from '../test-support/fake-auth-service';
import { FakeBackend, me } from '../test-support/fake-backend';
import { type DiscoveryCard as Card, discoveryCard } from '../test-support/fake-discovery';
import { completeHome } from '../test-support/fake-homes';
import { renderSessionApp } from '../test-support/render-session-app';
import { containing } from '../test-utils';

// Flujos completos de la app (rutas, consultas y API simulada): el primero carga todos los módulos
jest.setTimeout(30_000);

const d = es.discovery;
const s = es.search;
const SAVE_TIMEOUT = { timeout: 4000 };

const OWNER = me({ roles: ['owner'], hasPublishedHome: true });
const published = (overrides: Partial<Home> = {}) =>
  completeHome({ status: 'published', ...overrides });
const withArea = (areaName: string): Partial<Card> => ({
  location: {
    visibility: 'area',
    point: { lat: 40.4, lng: -3.7 },
    areaName,
    municipality: 'Alcalá de Henares',
    provinceCode: '28',
  },
});
const zoneCards = (count: number) =>
  Array.from({ length: count }, (_, index) => discoveryCard(withArea(`Zona ${String(index + 1)}`)));

const button = (name: string) => screen.getByRole('button', { name });
const discoverRequests = (backend: FakeBackend) => backend.requestsTo('GET', '/discover');
const cardWith = async (area: string) =>
  screen.findByRole('button', { name: new RegExp(`Piso en ${area}`) });

interface OpenOptions {
  profile?: ReturnType<typeof me>;
  homes?: readonly Home[];
  cards?: readonly Card[];
  pageSize?: number;
  theme?: 'light' | 'dark';
  url?: string;
  preferences?: null;
  /** La búsqueda propia de algunas viviendas, por su identificador. */
  ownSearch?: Record<string, { municipalities: string[]; filters: object }>;
}

/** Una persona dada de alta que abre «Explorar» (o la ruta indicada). */
async function open({
  profile = OWNER,
  homes = [published()],
  cards = [],
  pageSize,
  theme,
  url,
  preferences,
  ownSearch = {},
}: OpenOptions = {}) {
  const backend = new FakeBackend({
    registered: true,
    profile,
    homes,
    discoveryCards: cards,
    ...(preferences === undefined ? {} : { searchPreferences: preferences }),
  });
  for (const [id, own] of Object.entries(ownSearch)) {
    backend.searchPreferences.byHome.set(id, { ...own });
  }
  if (pageSize) backend.discovery.pageSize = pageSize;
  const auth = new FakeAuthService({ initialUser: authUser() });
  await renderSessionApp({
    auth,
    backend,
    ...(theme ? { theme } : {}),
    ...(url ? { url } : {}),
  });
  return backend;
}

let prefetch: jest.SpyInstance;

beforeEach(() => {
  prefetch = jest.spyOn(Image, 'prefetch').mockResolvedValue(true);
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('Precio y lugar en cada tarjeta', () => {
  it('Scenario: Precio en lugar de compensación - la tarjeta dice el precio de la casa, no lo que yo recibiría', async () => {
    const home = published();
    const card = discoveryCard({
      valueMinCents: 23_000_000,
      valueMaxCents: 23_000_000,
      compensation: { kind: 'receive', amountCents: 67_000_000 },
    });
    const backend = await open({ homes: [home], cards: [card] });

    expect(await screen.findByText(formatEuros(23_000_000))).toBeTruthy();
    expect(screen.getByText('Alcalá de Henares, Madrid')).toBeTruthy();
    expect(screen.queryByText(containing(formatEuros(67_000_000)))).toBeNull();
    expect(discoverRequests(backend)[0]?.search).toBe(`?homeId=${home.id}`);
  });
});

describe('Descubrimiento sin vivienda publicada', () => {
  const seeker = { profile: me(), homes: [] };

  it('Scenario: Buscador mirando - ve viviendas con su precio y el aviso para publicar la suya', async () => {
    const backend = await open({ ...seeker, cards: zoneCards(2) });

    expect(await cardWith('Zona 1')).toBeTruthy();

    expect(
      screen.getByText(`${formatEuros(21_000_000)} – ${formatEuros(23_000_000)}`),
    ).toBeTruthy();
    expect(screen.getByText(d.seekerNotice.message)).toBeTruthy();
    expect(discoverRequests(backend)[0]?.search).toBeUndefined();
  });

  it('el aviso es permanente y lleva a «Mis casas»', async () => {
    await open({ ...seeker, cards: zoneCards(2) });
    await cardWith('Zona 1');

    await fireEvent.press(button(d.seekerNotice.action));

    expect(await screen.findByRole('header', { name: es.homes.empty.title })).toBeTruthy();
  });

  it('el aviso sigue ahí cuando ya no quedan viviendas', async () => {
    await open({ ...seeker, cards: [] });

    expect(await screen.findByText(d.end.title)).toBeTruthy();
    expect(screen.getByText(d.seekerNotice.message)).toBeTruthy();
  });

  it('un propietario con vivienda publicada no ve el aviso', async () => {
    await open({ cards: zoneCards(1) });
    await cardWith('Zona 1');

    expect(screen.queryByText(d.seekerNotice.message)).toBeNull();
  });
});

describe('Tarjetas a pantalla completa', () => {
  it('una tarjeta a la vista y la siguiente precargada (su primera foto)', async () => {
    const cards = zoneCards(3);
    await open({ cards });
    await cardWith('Zona 1');

    expect(prefetch).toHaveBeenCalledWith(cards[1]?.photos[0]?.url);
    expect(screen.queryByRole('button', { name: /Piso en Zona 2/ })).toBeNull();
  });

  it('al decidir sube la siguiente tarjeta, con la portada de la que viene ya calentada', async () => {
    const cards = zoneCards(3);
    await open({ cards });
    await cardWith('Zona 1');

    await fireEvent.press(button(d.actions.dismiss));

    expect(await cardWith('Zona 2')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Piso en Zona 1/ })).toBeNull();
    expect(prefetch).toHaveBeenCalledWith(cards[2]?.photos[0]?.url);
  });

  it('mientras carga reserva el espacio y lo anuncia', async () => {
    const backend = new FakeBackend({
      registered: true,
      profile: OWNER,
      homes: [published()],
      discoveryCards: zoneCards(1),
    });
    const release = backend.holdDiscovery();
    await renderSessionApp({ auth: new FakeAuthService({ initialUser: authUser() }), backend });

    expect(await screen.findByRole('progressbar', { name: d.loading })).toBeTruthy();
    release();

    expect(await cardWith('Zona 1')).toBeTruthy();
    expect(screen.queryByRole('progressbar', { name: d.loading })).toBeNull();
  });

  it('cambiar un filtro de un toque vuelve a pedir las tarjetas', async () => {
    const backend = await open({ cards: zoneCards(2) });
    await cardWith('Zona 1');
    expect(discoverRequests(backend)).toHaveLength(1);

    await fireEvent.press(button(s.chips.garage));

    await waitFor(() => {
      expect(discoverRequests(backend)).toHaveLength(2);
    }, SAVE_TIMEOUT);
    expect(await cardWith('Zona 1')).toBeTruthy();
  });
});

describe('Ver el detalle', () => {
  it('Scenario: Ver el detalle - abre todas las fotos y características, sin dirección postal', async () => {
    const card = discoveryCard({
      ...withArea('Lavapiés'),
      photoCount: 4,
      bedrooms: 3,
      bathrooms: 2,
    });
    await open({ cards: [card] });

    await fireEvent.press(await cardWith('Lavapiés'));

    expect(await screen.findByRole('header', { name: 'Piso en Lavapiés' })).toBeTruthy();
    expect(
      screen.getAllByRole('image', { name: /^Foto \d de 4 de Piso en Lavapiés$/ }),
    ).toHaveLength(4);
    expect(screen.getByText('3 dormitorios')).toBeTruthy();
    expect(screen.getByText('2 baños')).toBeTruthy();
    expect(screen.getByLabelText('Ascensor: Sí')).toBeTruthy();
    expect(screen.getByLabelText('Garaje: No')).toBeTruthy();
    expect(screen.getByText(d.detail.location.title)).toBeTruthy();
    expect(
      screen.getByLabelText(
        new RegExp(d.detail.location.areaLabel.replace('{{area}}', 'Lavapiés')),
      ),
    ).toBeTruthy();
    expect(screen.queryByText(es.homes.summary.address)).toBeNull();
  });

  it('Scenario: Detalle de una VPPL - quien cumple los requisitos ve el aviso con el precio máximo legal y los requisitos', async () => {
    const card = discoveryCard({
      ...withArea('Lavapiés'),
      regime: 'VPPL',
      vppMaxLegalPriceCents: 30_000_000,
    });
    await open({ profile: { ...OWNER, meetsVppRequirements: true }, cards: [card] });

    await fireEvent.press(await cardWith('Lavapiés'));
    await screen.findByRole('header', { name: 'Piso en Lavapiés' });

    const v = es.homes.vpp;
    expect(screen.getByText(v.title.replace('{{regime}}', es.homes.regime.VPPL))).toBeTruthy();
    expect(screen.getByText(v.maxLegalPrice.replace('{{amount}}', '300.000 €'))).toBeTruthy();
    expect(screen.getByText(v.authorization)).toBeTruthy();
    expect(screen.getByText(v.requirements)).toBeTruthy();
    expect(screen.getByText(v.rightOfFirstRefusal)).toBeTruthy();
  });

  it('Scenario: Detalle de una VPPL - abierta por su dirección web, el aviso usa la forma pública de la API', async () => {
    const card = discoveryCard({
      ...withArea('Chamberí'),
      regime: 'VPPL',
      vppMaxLegalPriceCents: 30_000_000,
    });
    await open({
      profile: { ...OWNER, meetsVppRequirements: true },
      cards: [card],
      url: `/discover/${card.id}`,
    });

    await screen.findByRole('header', { name: 'Piso en Chamberí' });

    expect(
      screen.getByText(es.homes.vpp.maxLegalPrice.replace('{{amount}}', '300.000 €')),
    ).toBeTruthy();
  });

  it('el detalle de una vivienda libre no muestra el aviso de vivienda protegida', async () => {
    await open({ cards: [discoveryCard(withArea('Lavapiés'))] });

    await fireEvent.press(await cardWith('Lavapiés'));
    await screen.findByRole('header', { name: 'Piso en Lavapiés' });

    expect(screen.queryByText(es.homes.vpp.authorization)).toBeNull();
  });

  it('Scenario: Entrar en la ficha - «Ver ficha completa» abre el precio, el lugar, el propietario y el mapa', async () => {
    const card = discoveryCard({ compensation: { kind: 'receive', amountCents: 700_000 } });
    const backend = await open({ cards: [card] });

    await fireEvent.press(await screen.findByText(d.card.open));

    await screen.findByRole('header', { name: 'Piso en Lavapiés' });
    expect(await screen.findByText('Marcos')).toBeTruthy();
    expect(screen.getByText(d.detail.owner.note)).toBeTruthy();
    expect(
      screen.getByText(`${formatEuros(21_000_000)} – ${formatEuros(23_000_000)}`),
    ).toBeTruthy();
    expect(screen.getByText('Alcalá de Henares, Madrid')).toBeTruthy();
    expect(screen.getByRole('link', { name: d.detail.location.openMap })).toBeTruthy();
    expect(screen.queryByText(containing(formatEuros(700_000)))).toBeNull();
    expect(backend.requestsTo('GET', `/homes/${card.id}`)).toHaveLength(1);
  });

  it('Scenario: Ubicación por zona - avisa de que el mapa no señala la casa', async () => {
    await open({ cards: [discoveryCard()] });
    await fireEvent.press(await cardWith('Lavapiés'));

    expect(await screen.findByLabelText(new RegExp(d.detail.location.note))).toBeTruthy();
  });

  it('con la ubicación exacta dice que el punto es el de la casa, sin su dirección', async () => {
    const { location } = discoveryCard();
    await open({ cards: [discoveryCard({ location: { ...location, visibility: 'exact' } })] });
    await fireEvent.press(await cardWith('Lavapiés'));

    expect(await screen.findByLabelText(new RegExp(d.detail.location.exactNote))).toBeTruthy();
  });

  it('si no se puede cargar el nombre del propietario, la ficha se ve igual sin él', async () => {
    const card = discoveryCard();
    const backend = await open({ cards: [card] });
    await cardWith('Lavapiés');
    backend.discovery.cards = [];

    await fireEvent.press(await screen.findByText(d.card.open));

    expect(await screen.findByRole('header', { name: 'Piso en Lavapiés' })).toBeTruthy();
    await waitFor(() => {
      expect(backend.requestsTo('GET', `/homes/${card.id}`)).toHaveLength(1);
    });
    expect(screen.queryByText(d.detail.owner.title)).toBeNull();
  });

  it('abrirlo por su dirección web lo pide a la API y nunca enseña una dirección postal', async () => {
    const card = discoveryCard(withArea('Chamberí'));
    const backend = new FakeBackend({
      registered: true,
      profile: OWNER,
      homes: [published()],
      discoveryCards: [card],
    });
    backend.discovery.leakAddressInDetail('Calle Secreta 1, 28012 Madrid');
    await renderSessionApp({
      auth: new FakeAuthService({ initialUser: authUser() }),
      backend,
      url: `/discover/${card.id}`,
    });

    expect(await screen.findByRole('header', { name: 'Piso en Chamberí' })).toBeTruthy();

    expect(backend.requestsTo('GET', `/homes/${card.id}`)).toHaveLength(1);
    expect(screen.queryByText(/Calle Secreta/)).toBeNull();
    expect(screen.queryByLabelText(/Calle Secreta/)).toBeNull();
    expect(
      screen.getByLabelText(
        new RegExp(d.detail.location.areaLabel.replace('{{area}}', 'Chamberí')),
      ),
    ).toBeTruthy();
  });

  it('una vivienda que ya no está disponible lo dice y deja volver', async () => {
    await open({ url: '/discover/no-existe' });

    expect(await screen.findByText(d.detail.gone)).toBeTruthy();
    await fireEvent.press(button(d.detail.back));

    expect(await screen.findByRole('button', { name: es.tabs.explore })).toBeTruthy();
  });

  it('volver desde el detalle conserva la tarjeta que se estaba viendo', async () => {
    await open({ cards: zoneCards(3) });
    await cardWith('Zona 1');
    await fireEvent.press(button(d.actions.dismiss));
    await fireEvent.press(await cardWith('Zona 2'));
    await screen.findByRole('header', { name: 'Piso en Zona 2' });

    await fireEvent.press(button(d.detail.back));

    expect(await cardWith('Zona 2')).toBeTruthy();
  });
});

describe('Elegir la vivienda desde la que se busca', () => {
  const malasana = published({ location: withArea('Malasaña').location! });
  const chamberi = published({ location: withArea('Chamberí').location! });

  async function openWithTwo() {
    const backend = await open({ homes: [malasana, chamberi], cards: zoneCards(2) });
    backend.discovery.byHome.set(malasana.id, [discoveryCard(withArea('Zona A'))]);
    backend.discovery.byHome.set(chamberi.id, [discoveryCard(withArea('Zona B'))]);
    return backend;
  }

  it('Scenario: Elegir la vivienda desde la que se busca - al cambiarla las tarjetas se recalculan', async () => {
    const backend = await openWithTwo();
    const selector = await screen.findByLabelText(d.homeSelector.label);
    expect(
      within(selector).getByRole('radio', { name: 'Piso en Malasaña' }).props.accessibilityState,
    ).toMatchObject({ checked: true });
    expect(await cardWith('Zona A')).toBeTruthy();

    await fireEvent.press(within(selector).getByRole('radio', { name: 'Piso en Chamberí' }));

    expect(await cardWith('Zona B')).toBeTruthy();
    expect(discoverRequests(backend).map((request) => request.search)).toEqual([
      `?homeId=${malasana.id}`,
      `?homeId=${chamberi.id}`,
    ]);
  });

  it('el detalle avisa según la vivienda elegida aunque desde la otra la misma casa sí encajara', async () => {
    const backend = await open({ homes: [malasana, chamberi], cards: [] });
    const card = discoveryCard(withArea('Zona 1'));
    backend.discovery.byHome.set(malasana.id, [{ ...card, fitsOwnerSearch: true }]);
    backend.discovery.byHome.set(chamberi.id, [{ ...card, fitsOwnerSearch: false }]);
    const selector = await screen.findByLabelText(d.homeSelector.label);
    await cardWith('Zona 1');
    await fireEvent.press(within(selector).getByRole('radio', { name: 'Piso en Chamberí' }));
    expect(await screen.findByText(d.fit.notice)).toBeTruthy();

    await fireEvent.press(await cardWith('Zona 1'));

    expect(await screen.findByText(d.fit.detail)).toBeTruthy();
  });

  it('con una sola vivienda publicada no hay selector', async () => {
    await open({ homes: [malasana, published({ status: 'paused' })], cards: zoneCards(1) });
    await cardWith('Zona 1');

    expect(screen.queryByLabelText(d.homeSelector.label)).toBeNull();
  });

  it('las viviendas con el mismo título se distinguen en el selector', async () => {
    await open({ homes: [published(), published()], cards: zoneCards(1) });
    const selector = await screen.findByLabelText(d.homeSelector.label);

    const labels = within(selector)
      .getAllByRole('radio')
      .map((radio) => radio.props.accessibilityLabel as string);

    expect(new Set(labels).size).toBe(2);
  });

  it('si la API pide la vivienda (400 HOME_ID_REQUIRED) lo explica y vuelve a buscar al elegirla', async () => {
    const backend = await open({ homes: [malasana, chamberi], cards: zoneCards(2) });
    backend.discovery.rejectNext(400, { code: 'HOME_ID_REQUIRED' });

    expect(await screen.findByText(d.homeSelector.required)).toBeTruthy();
    await fireEvent.press(
      within(screen.getByLabelText(d.homeSelector.label)).getByRole('radio', {
        name: 'Piso en Chamberí',
      }),
    );

    expect(await cardWith('Zona 1')).toBeTruthy();
    expect(discoverRequests(backend).at(-1)?.search).toBe(`?homeId=${chamberi.id}`);
  });

  it('si la vivienda elegida ya no está publicada (404) lo dice y reintenta con las que quedan', async () => {
    const backend = await open({ homes: [malasana, chamberi], cards: zoneCards(1) });
    backend.discovery.rejectNext(404);

    expect(await screen.findByText(d.errors.homeGone)).toBeTruthy();
    await fireEvent.press(button(d.errors.retry));

    expect(await cardWith('Zona 1')).toBeTruthy();
  });
});

describe('Vivienda que no encaja con lo que busca su dueño', () => {
  it('Scenario: No encaja por el precio - la tarjeta y el detalle avisan, y se le puede dar «Me gusta»', async () => {
    const backend = await open({
      cards: [discoveryCard({ ...withArea('Zona 1'), fitsOwnerSearch: false })],
    });
    await cardWith('Zona 1');
    expect(screen.getByText(d.fit.notice)).toBeTruthy();

    await fireEvent.press(await cardWith('Zona 1'));
    expect(await screen.findByText(d.fit.detail)).toBeTruthy();
    await fireEvent.press(button(d.detail.back));
    await cardWith('Zona 1');
    await fireEvent.press(button(d.actions.like));

    await waitFor(() => {
      expect(backend.requestsTo('POST', '/me/likes')).toHaveLength(1);
    });
  });

  it('Scenario: Encaja - ni la tarjeta ni el detalle avisan', async () => {
    await open({ cards: [discoveryCard({ ...withArea('Zona 1'), fitsOwnerSearch: true })] });

    await fireEvent.press(await cardWith('Zona 1'));

    expect(await screen.findByText(d.detail.location.note)).toBeTruthy();
    expect(screen.queryByText(d.fit.notice)).toBeNull();
    expect(screen.queryByText(d.fit.detail)).toBeNull();
  });
});

describe('Sin más viviendas', () => {
  it('Scenario: Sin más viviendas - sugiere ampliar la zona o el precio con acceso a los filtros', async () => {
    await open({ cards: [] });

    expect(await screen.findByRole('header', { name: d.end.title })).toBeTruthy();
    expect(screen.getByText(d.end.description)).toBeTruthy();

    await fireEvent.press(button(d.end.adjustPrice));

    expect(await screen.findByRole('header', { name: s.sheet.title })).toBeTruthy();
    expect(screen.getByLabelText(s.form.maxPrice)).toBeTruthy();
    expect(screen.getAllByLabelText(s.bar.label)).toHaveLength(1);
  });

  it('«Ampliar zona» abre la hoja con la zona para poder ampliarla', async () => {
    await open({ cards: [] });
    await screen.findByRole('header', { name: d.end.title });

    await fireEvent.press(button(d.end.widenZone));

    expect(await screen.findByRole('header', { name: s.sheet.title })).toBeTruthy();
    expect(screen.getAllByLabelText(s.bar.label)).toHaveLength(2);
  });

  it('sin zona no propone ampliarla: solo ajustar el precio', async () => {
    await open({ cards: [], preferences: null });
    await screen.findByRole('header', { name: d.end.title });

    expect(screen.getByText(d.end.descriptionAnywhere)).toBeTruthy();
    expect(screen.queryByRole('button', { name: d.end.widenZone })).toBeNull();
    await fireEvent.press(button(d.end.adjustPrice));

    expect(await screen.findByRole('header', { name: s.sheet.title })).toBeTruthy();
  });

  it('si la vivienda tiene su propia búsqueda no dice «toda España» y la ampliación lleva a esa vivienda', async () => {
    const home = published();
    const backend = await open({
      homes: [home],
      cards: [],
      preferences: null,
      ownSearch: { [home.id]: { municipalities: ['Valencia'], filters: {} } },
    });

    expect(await screen.findByText(s.zone.ownSearch)).toBeTruthy();
    expect(screen.queryByText(s.zone.everywhere)).toBeNull();
    expect(await screen.findByText(d.end.description)).toBeTruthy();
    await fireEvent.press(button(d.end.widenZone));

    expect(await screen.findByText(s.home.title)).toBeTruthy();
    expect(backend.requestsTo('PUT', '/me/search-preferences')).toHaveLength(0);
  });

  it('avisa de la búsqueda propia de la vivienda aunque la cuenta tenga sus zonas', async () => {
    const home = published();
    await open({
      homes: [home],
      cards: zoneCards(1),
      ownSearch: { [home.id]: { municipalities: ['Valencia'], filters: {} } },
    });

    expect(await screen.findByText(s.zone.ownSearch)).toBeTruthy();
    expect(screen.getByLabelText(s.zone.selected)).toBeTruthy();
  });

  it('al pasar la última tarjeta aparece el estado vacío', async () => {
    await open({ cards: zoneCards(2) });
    await cardWith('Zona 1');
    await fireEvent.press(button(d.actions.dismiss));
    await cardWith('Zona 2');

    await fireEvent.press(button(d.actions.dismiss));

    expect(await screen.findByRole('header', { name: d.end.title })).toBeTruthy();
    expect(button(d.actions.dismiss).props.accessibilityState).toMatchObject({ disabled: true });
  });

  it('tras ajustar el precio vuelve a buscar con lo guardado', async () => {
    const backend = await open({ cards: [] });
    await screen.findByRole('header', { name: d.end.title });
    await fireEvent.press(button(d.end.adjustPrice));
    await screen.findByRole('header', { name: s.sheet.title });
    backend.discovery.cards = zoneCards(1);

    await fireEvent.changeText(screen.getByLabelText(s.form.maxPrice), '800.000');
    await fireEvent.press(button(s.sheet.save));

    expect(await cardWith('Zona 1')).toBeTruthy();
    expect(backend.searchPreferences.mine?.maxPriceCents).toBe(80_000_000);
  });
});

describe('Paginación', () => {
  it('Scenario: Paginación - pide la siguiente página al quedar 3 tarjetas y no repite ninguna', async () => {
    const cards = zoneCards(8);
    const backend = await open({ cards, pageSize: 5 });
    const homeId = backend.homes.all()[0]?.id ?? '';
    const seen: string[] = [];

    for (let position = 1; position <= 8; position += 1) {
      const card = await cardWith(`Zona ${String(position)}`);
      seen.push((card.props.accessibilityLabel as string).split('.')[0] ?? '');
      // Con las 5 cargadas, quedan 3 (la que se ve y dos más) en la tercera posición
      if (position < 3) expect(discoverRequests(backend)).toHaveLength(1);
      if (position === 3) {
        await waitFor(() => {
          expect(discoverRequests(backend)).toHaveLength(2);
        });
      }
      if (position < 8) await fireEvent.press(button(d.actions.dismiss));
    }

    expect(new Set(seen).size).toBe(8);
    expect(discoverRequests(backend).map((request) => request.search)).toEqual([
      `?homeId=${homeId}`,
      `?homeId=${homeId}&cursor=5`,
    ]);
    await fireEvent.press(button(d.actions.dismiss));
    expect(await screen.findByRole('header', { name: d.end.title })).toBeTruthy();
    expect(discoverRequests(backend)).toHaveLength(2);
  });

  it('no pide más páginas si la primera ya era la última', async () => {
    const backend = await open({ cards: zoneCards(2), pageSize: 5 });
    await cardWith('Zona 1');
    await fireEvent.press(button(d.actions.dismiss));
    await cardWith('Zona 2');

    expect(discoverRequests(backend)).toHaveLength(1);
  });

  it('una tarjeta que llega en dos páginas se muestra una sola vez', async () => {
    const cards = zoneCards(7);
    const repeated = [...cards.slice(0, 5), cards[0] as Card, ...cards.slice(5)];
    await open({ cards: repeated, pageSize: 5 });
    const areas: string[] = [];

    for (let position = 1; position <= 7; position += 1) {
      const card = await cardWith(`Zona ${String(position)}`);
      areas.push((card.props.accessibilityLabel as string).split('.')[0] ?? '');
      await fireEvent.press(button(d.actions.dismiss));
    }

    expect(new Set(areas).size).toBe(7);
    expect(await screen.findByRole('header', { name: d.end.title })).toBeTruthy();
  });

  it('si falla la página siguiente al llegar al final lo dice y deja reintentar', async () => {
    const backend = new FakeBackend({
      registered: true,
      profile: OWNER,
      homes: [published()],
      discoveryCards: zoneCards(6),
    });
    backend.discovery.pageSize = 3;
    backend.discovery.rejectNextPage(500);
    await renderSessionApp({ auth: new FakeAuthService({ initialUser: authUser() }), backend });
    await cardWith('Zona 1');
    await fireEvent.press(button(d.actions.dismiss));
    await cardWith('Zona 2');
    await fireEvent.press(button(d.actions.dismiss));
    await cardWith('Zona 3');
    await fireEvent.press(button(d.actions.dismiss));

    expect(await screen.findByText(d.errors.more)).toBeTruthy();
    await fireEvent.press(button(d.errors.retry));

    expect(await cardWith('Zona 4')).toBeTruthy();
  });
});

describe('Errores', () => {
  it('un fallo de red se explica con una acción y reintentar carga las tarjetas', async () => {
    const backend = new FakeBackend({
      registered: true,
      profile: OWNER,
      homes: [published()],
      discoveryCards: zoneCards(1),
    });
    backend.discovery.rejectNext(500);
    await renderSessionApp({ auth: new FakeAuthService({ initialUser: authUser() }), backend });

    expect(await screen.findByText(d.errors.load)).toBeTruthy();
    await fireEvent.press(button(d.errors.retry));

    expect(await cardWith('Zona 1')).toBeTruthy();
    expect(screen.queryByText(d.errors.load)).toBeNull();
  });

  it('si no se pueden leer las viviendas propias lo explica y deja reintentar', async () => {
    const backend = new FakeBackend({
      registered: true,
      profile: OWNER,
      homes: [published()],
      discoveryCards: zoneCards(1),
    });
    backend.homes.rejectNextList(500);
    await renderSessionApp({ auth: new FakeAuthService({ initialUser: authUser() }), backend });

    expect(await screen.findByText(d.errors.load)).toBeTruthy();
    expect(discoverRequests(backend)).toHaveLength(0);
    await fireEvent.press(button(d.errors.retry));

    expect(await cardWith('Zona 1')).toBeTruthy();
  });
});

describe('Preferencias de una vivienda', () => {
  it('cambiar las preferencias propias de una vivienda actualiza las tarjetas al volver a «Explorar»', async () => {
    const home = published();
    const backend = await open({ homes: [home], cards: zoneCards(1) });
    await cardWith('Zona 1');
    await fireEvent.press(await screen.findByRole('button', { name: es.tabs.homes }));
    await fireEvent.press(
      await screen.findByRole('link', {
        name: es.homes.card.open.replace('{{title}}', 'Piso en Malasaña'),
      }),
    );
    await screen.findByRole('header', { name: s.home.title });

    await fireEvent.press(button(s.home.define));
    await screen.findByRole('header', { name: s.home.sheetTitle });
    await fireEvent.press(button(s.sheet.save));

    await waitFor(() => {
      expect(discoverRequests(backend).length).toBeGreaterThanOrEqual(2);
    }, SAVE_TIMEOUT);
  });
});

describe('Estados vacíos con imagen', () => {
  it('Scenario: Sin más viviendas - el estado vacío lleva su imagen de ambiente', async () => {
    await open({ cards: [] });

    expect(await screen.findByRole('header', { name: d.end.title })).toBeTruthy();
    expect(screen.getByTestId('empty-state-image', { includeHiddenElements: true })).toBeTruthy();
  });
});
