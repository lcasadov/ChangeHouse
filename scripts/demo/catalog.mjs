// Personas, viviendas, fotos y permutas de los datos de prueba (`pnpm seed:demo`). Las personas y las
// direcciones son inventadas; las fotos son de Pexels, sin personas, y `photos` lleva sus
// identificadores (https://www.pexels.com/photo/<id>/).

import {
  DEMO_PLACES,
  FIXTURE_PLACES,
  HEATING_ENERGIES,
  provinceOfAddress,
  REGIONS,
} from '../../packages/shared/dist/index.js';

const M = 'Comunidad de Madrid';
const C = 'Cataluña';
const V = 'Comunitat Valenciana';
const A = 'Andalucía';

const provinceCodes = (name) =>
  REGIONS.find((region) => region.name === name).provinces.map(({ code }) => code);

/** Las comunidades con viviendas de prueba y los códigos de sus provincias. */
export const COMMUNITIES = Object.freeze(
  Object.fromEntries([M, C, V, A].map((name) => [name, provinceCodes(name)])),
);

/** Límite diario de la API sin `LIKES_PER_DAY`. */
export const LIKES_PER_DAY = 10;
/** Cuánto se aparta del valor de su casa el precio que busca cada persona. */
const PRICE_MARGIN_EUROS = 150_000;

const flat = {
  hasLift: true,
  features: { exterior: true, heating: 'individual', condition: 'good' },
};
const house = {
  hasLift: false,
  garage: true,
  features: { garden: true, heating: 'individual', condition: 'good' },
};

/** Los lugares de prueba por su `placeId`. */
export const PLACES = new Map(
  [...FIXTURE_PLACES, ...DEMO_PLACES].map((place) => [place.placeId, place]),
);

/** `place` es el `placeId` del lugar, sin el prefijo; `[m² útiles, dormitorios, baños]` y precio en euros. */
export const home = (
  type,
  place,
  euros,
  [usefulM2, bedrooms, bathrooms],
  yearBuilt,
  base,
  extra = {},
) => ({
  ...base,
  ...extra,
  type,
  place: `fixture-${place}`,
  euros,
  usefulM2,
  builtM2: Math.round(usefulM2 * 1.15),
  bedrooms,
  bathrooms,
  yearBuilt,
  features: { ...base.features, ...extra.features },
});

/** Fotos en orden: exterior, salón, cocina y dormitorio. */
const one = (key, name, community, wants, homeData, photos, extra = {}) => ({
  key,
  name,
  community,
  provinceCode: provinceOfAddress(PLACES.get(homeData.place).formatted),
  wants,
  home: homeData,
  photos,
  ...extra,
});

const lift = (floor, features) => ({ floor, features });
const walkUp = (floor, features) => ({ floor, hasLift: false, features });
const likesYou = { likesYou: true };

/** Las escritas a mano. `likesYou`: ya ha dado «me gusta» a la vivienda de `yo`; al devolvérselo hay match. */
export const FIRST_PEOPLE = [
  // Madrid
  one(
    'yo',
    'Tú (cuenta de prueba)',
    M,
    [M, C, V, A],
    home('piso', 'malasana', 240_000, [78, 2, 1], 1965, flat, lift('3', { balcony: true })),
    [28295552, 6980724, 7166645, 6903157],
  ),
  one(
    'lucia',
    'Lucía',
    M,
    [M, V],
    home(
      'atico',
      'chamberi',
      260_000,
      [70, 2, 2],
      1972,
      flat,
      lift('6', { terrace: true, airConditioning: true }),
    ),
    [9826968, 27164969, 18285887, 34496701],
    likesYou,
  ),
  one(
    'marcos',
    'Marcos',
    M,
    [M, C],
    home('adosado', 'alcala', 230_000, [120, 4, 3], 2004, house, {
      features: { communalPool: true },
    }),
    [36394720, 8135496, 39017406, 8089268],
    likesYou,
  ),
  one(
    'carmen',
    'Carmen',
    M,
    [M, V, A],
    home(
      'duplex',
      'retiro',
      250_000,
      [95, 3, 2],
      2016,
      flat,
      lift('4', { terrace: true, condition: 'new' }),
    ),
    [16110999, 28586197, 7005291, 7147299],
    likesYou,
  ),
  one(
    'javier',
    'Javier',
    M,
    [M, A],
    home(
      'estudio',
      'lavapies',
      185_000,
      [38, 0, 1],
      1940,
      flat,
      walkUp('2', { balcony: true, condition: 'needs_renovation' }),
    ),
    [35839439, 276746, 8134987, 27469712],
  ),
  one(
    'elena',
    'Elena',
    M,
    [M, A, V],
    home('chalet', 'getafe', 320_000, [160, 5, 3], 2012, house, {
      storageRoom: true,
      features: { privatePool: true, airConditioning: true },
    }),
    [26859026, 280239, 7195739, 8082562],
  ),
  one(
    'pablo',
    'Pablo',
    M,
    [M, C, A],
    home(
      'bajo',
      'chamartin',
      225_000,
      [65, 2, 1],
      2008,
      flat,
      walkUp('Bajo', { garden: true, accessible: true }),
    ),
    [39833692, 39828938, 6908565, 8135505],
  ),
  one(
    'nuria',
    'Nuria',
    M,
    [M, C],
    home('piso', 'alcobendas', 275_000, [92, 3, 2], 2019, flat, {
      floor: '2',
      garage: true,
      features: { communalPool: true, condition: 'new' },
    }),
    [18153132, 7534561, 6969875, 6489093],
  ),
  one(
    'hugo',
    'Hugo',
    M,
    [M, C, A],
    home('piso', 'mostoles', 195_000, [74, 3, 1], 1998, flat, lift('5', { balcony: true })),
    [19577805, 7546648, 6527057, 8135118],
  ),
  // Barcelona
  one(
    'montse',
    'Montse',
    C,
    [C, M],
    home('piso', 'eixample', 310_000, [88, 3, 2], 1930, flat, lift('3', { balcony: true })),
    [14569289, 11296142, 8089079, 15456211],
  ),
  one(
    'jordi',
    'Jordi',
    C,
    [C, V],
    home('piso', 'gracia', 265_000, [68, 2, 1], 1925, flat, walkUp('2', { balcony: true })),
    [39584094, 7546557, 7546566, 6934170],
  ),
  one(
    'laia',
    'Laia',
    C,
    [C, M, A],
    home('duplex', 'poblenou', 295_000, [90, 2, 2], 2015, flat, {
      floor: '4',
      garage: true,
      features: { balcony: true, condition: 'new' },
    }),
    [12029115, 27023397, 6636316, 8092163],
  ),
  one(
    'oriol',
    'Oriol',
    C,
    [C, M, V],
    home(
      'atico',
      'sarria',
      325_000,
      [82, 2, 2],
      1985,
      flat,
      lift('7', { terrace: true, airConditioning: true }),
    ),
    [9584741, 19239905, 8146322, 6782479],
    likesYou,
  ),
  one(
    'neus',
    'Neus',
    C,
    [C, A, M],
    home('estudio', 'barceloneta', 200_000, [36, 0, 1], 1900, flat, walkUp('3', { balcony: true })),
    [19866599, 7587828, 19966809, 13043955],
  ),
  one(
    'pere',
    'Pere',
    C,
    [C, M],
    home('piso', 'hospitalet', 190_000, [72, 3, 1], 1974, flat, lift('8', { balcony: true })),
    [19190343, 8082227, 3926542, 15683265],
  ),
  one(
    'marta',
    'Marta',
    C,
    [C, V, M],
    home('piso', 'badalona', 215_000, [80, 3, 1], 1950, flat, lift('4', { balcony: true })),
    [19866632, 6920439, 6283972, 15743369],
  ),
  one(
    'arnau',
    'Arnau',
    C,
    [C, A, V, M],
    home('chalet', 'santcugat', 330_000, [170, 4, 3], 2018, house, {
      features: { privatePool: true, airConditioning: true, condition: 'new' },
    }),
    [40808027, 6480707, 7535070, 36411723],
  ),
  one(
    'clara',
    'Clara',
    C,
    [C, V, A],
    home('adosado', 'sitges', 300_000, [115, 3, 2], 2010, house, {
      features: { terrace: true, communalPool: true },
    }),
    [36808514, 7018400, 6265836, 6487947],
  ),
  // Valencia
  one(
    'vicent',
    'Vicent',
    V,
    [V, M],
    home('piso', 'ruzafa', 235_000, [85, 3, 2], 1935, flat, lift('2', { balcony: true })),
    [27397561, 6920628, 7587861, 11295765],
  ),
  one(
    'amparo',
    'Amparo',
    V,
    [V, C, M],
    home('estudio', 'elcarmen', 185_000, [40, 0, 1], 1890, flat, walkUp('3', { balcony: true })),
    [19866609, 6580396, 7214336, 7587293],
  ),
  one(
    'ximo',
    'Ximo',
    V,
    [V, M, C],
    home('piso', 'benimaclet', 198_000, [76, 3, 1], 1970, flat, lift('4', { balcony: true })),
    [35385482, 29252569, 41511196, 19966760],
    likesYou,
  ),
  one(
    'empar',
    'Empar',
    V,
    [V, A],
    home('bajo', 'cabanyal', 205_000, [70, 2, 1], 1920, flat, walkUp('Bajo', { accessible: true })),
    [27397552, 4857775, 7511695, 10450052],
  ),
  one(
    'sergi',
    'Sergi',
    V,
    [V, C],
    home('atico', 'ciutatarts', 315_000, [88, 3, 2], 2009, flat, {
      floor: '9',
      garage: true,
      features: { terrace: true, communalPool: true, airConditioning: true },
    }),
    [10031419, 30554297, 7214158, 19899090],
  ),
  one(
    'teresa',
    'Teresa',
    V,
    [V, M, A],
    home('chalet', 'paterna', 328_000, [165, 4, 3], 2006, house, {
      features: { privatePool: true, airConditioning: true },
    }),
    [24807128, 18470969, 6890395, 29640156],
  ),
  one(
    'raul',
    'Raúl',
    V,
    [V, C, M],
    home('adosado', 'torrent', 220_000, [110, 3, 2], 2002, house, {
      features: { terrace: true, communalPool: true },
    }),
    [22679779, 9494898, 30386965, 6980659],
  ),
  one(
    'ines',
    'Inés',
    V,
    [V, M, C],
    home(
      'piso',
      'gandia',
      188_000,
      [66, 2, 1],
      1988,
      flat,
      lift('10', { balcony: true, communalPool: true }),
    ),
    [32226825, 7614612, 19899084, 7045360],
  ),
  one(
    'andreu',
    'Andreu',
    V,
    [V, C, A],
    home('duplex', 'sagunto', 245_000, [105, 3, 2], 2011, flat, {
      floor: '1',
      garage: true,
      features: { terrace: true },
    }),
    [15422346, 8584020, 19857267, 5710702],
  ),
  // Málaga
  one(
    'rocio',
    'Rocío',
    A,
    [A, M],
    home(
      'piso',
      'malagacentro',
      255_000,
      [80, 2, 2],
      1960,
      flat,
      lift('3', { balcony: true, airConditioning: true }),
    ),
    [19866613, 12119237, 8092194, 7546567],
  ),
  one(
    'antonio',
    'Antonio',
    A,
    [A, M, C],
    home('piso', 'malagueta', 290_000, [86, 3, 2], 2007, flat, {
      floor: '6',
      garage: true,
      features: { airConditioning: true },
    }),
    [11631278, 8583841, 7061331, 7786785],
  ),
  one(
    'curro',
    'Curro',
    A,
    [A, C, M],
    home(
      'bajo',
      'pedregalejo',
      210_000,
      [60, 2, 1],
      1955,
      flat,
      walkUp('Bajo', { terrace: true, accessible: true }),
    ),
    [27775306, 7836571, 7546654, 31728409],
  ),
  one(
    'lola',
    'Lola',
    A,
    [A, M, C],
    home('piso', 'teatinos', 200_000, [78, 3, 2], 2005, flat, {
      floor: '4',
      garage: true,
      features: { communalPool: true },
    }),
    [18198183, 2079246, 6920452, 19899046],
  ),
  one(
    'remedios',
    'Remedios',
    A,
    [A, M, V],
    home('chalet', 'marbella', 330_000, [155, 4, 3], 1995, house, {
      features: { privatePool: true, airConditioning: true },
    }),
    [41375191, 36777507, 6956847, 7545788],
    likesYou,
  ),
  one(
    'paco',
    'Paco',
    A,
    [A, V],
    home('atico', 'fuengirola', 240_000, [72, 2, 1], 1990, flat, lift('5', { terrace: true })),
    [12870090, 30386991, 5556177, 7587777],
  ),
  one(
    'pilar',
    'Pilar',
    A,
    [A, C, M],
    home('adosado', 'benalmadena', 285_000, [118, 3, 2], 2003, house, {
      features: { terrace: true, communalPool: true },
    }),
    [36806784, 19227234, 10117730, 6588581],
  ),
  one(
    'dani',
    'Dani',
    A,
    [A, M, V],
    home('duplex', 'nerja', 230_000, [84, 2, 2], 1999, flat, walkUp('1', { terrace: true })),
    [33488843, 11125415, 29252561, 6956842],
  ),
  one(
    'salud',
    'Salud',
    A,
    [A, V, M],
    home('casa', 'mijas', 205_000, [92, 3, 1], 1930, house, {
      garage: false,
      features: { garden: false, terrace: true },
    }),
    [34672284, 7027771, 12870135, 7546276],
  ),
];

/** Nombres de las personas en serie, por comunidad y en el orden de sus lugares de `DEMO_PLACES`. */
export const MORE_NAMES = {
  [M]: 'Adrián Alba Alicia Álvaro Beatriz Blanca Bruno Carlos Celia César Clemente Daniela Diego Emma Esther Fabio Félix Gema Gonzalo Irene Iván Julia Leo Lidia Lorena Mario Marina Miriam Noelia Olga Óscar',
  [C]: 'Aina Albert Agnès Anna Arlet Berta Biel Blai Carla Cesc Dídac Esteve Eudald Ferran Gemma Gerard Guillem Helena Iolanda Ivet Jana Joan Judit Joaquima Lluc Mireia Martí Maria Meritxell Miquel Mariona',
  [V]: 'Adela Aitana Alfons Àngela Batiste Begoña Boro Carles Consuelo Desirée Eloi Enric Ernest Fani Ferrante Gabriel Isabel Jaume Joana Joaquim Josefa Lledó Llúcia Marc Mercedes Nela Nando Pasqual Pau Quim Remei',
  [A]: 'Alejandra Ángeles Araceli Bartolomé Borja Candela Cayetana Cristóbal Dolores Encarna Estrella Fali Fátima Fernando Francisco Gloria Inmaculada Jacinto José Juana Macarena Manuel Manuela Maribel Milagros Paloma Perico Rafael Reyes Triana Yolanda',
};

/** Lo que cambia de un tipo de vivienda a otro: precio y metros de partida, distribución y extras. */
export const TEMPLATES = [
  {
    type: 'piso',
    euros: 205_000,
    size: [74, 3, 1],
    base: flat,
    extra: lift('3', { balcony: true }),
  },
  {
    type: 'adosado',
    euros: 255_000,
    size: [112, 3, 2],
    base: house,
    extra: { features: { terrace: true, communalPool: true } },
  },
  {
    type: 'atico',
    euros: 250_000,
    size: [72, 2, 1],
    base: flat,
    extra: lift('6', { terrace: true, airConditioning: true }),
  },
  {
    type: 'bajo',
    euros: 195_000,
    size: [64, 2, 1],
    base: flat,
    extra: walkUp('Bajo', { accessible: true }),
  },
  {
    type: 'duplex',
    euros: 245_000,
    size: [98, 3, 2],
    base: flat,
    extra: { floor: '1', garage: true, features: { terrace: true } },
  },
  {
    type: 'chalet',
    euros: 300_000,
    size: [150, 4, 3],
    base: house,
    extra: { features: { privatePool: true, airConditioning: true } },
  },
  {
    type: 'estudio',
    euros: 180_000,
    size: [38, 0, 1],
    base: flat,
    extra: lift('2', { balcony: true }),
  },
  {
    type: 'piso',
    euros: 230_000,
    size: [86, 3, 2],
    base: flat,
    extra: { floor: '4', garage: true, features: { balcony: true } },
  },
];
/** Variaciones de precio, de metros y de año, para que dos viviendas del mismo tipo no sean iguales. */
const PRICE_STEPS = [0, 12_000, 24_000, 7_000, 31_000];
const SIZE_STEPS = [0, 4, 9];
const YEAR_STEPS = 11;
const FIRST_YEAR = 1962;
const YEAR_GAP = 5;

/** Con quién más busca cada persona en serie: su comunidad y una, dos o las tres restantes. */
const wantsOf = (community, index) => {
  const others = Object.keys(COMMUNITIES).filter((name) => name !== community);
  const first = index % others.length;
  const count = 1 + (index % others.length);
  return [community, ...[...others.slice(first), ...others.slice(0, first)].slice(0, count)];
};

/**
 * Fotos ya elegidas en otra combinación: el exterior, por turnos entre las viviendas del mismo tipo; el interior, de
 * tres distintas. Los pasos no comparten divisores con el número de viviendas, así no se repiten.
 */
const usedByType = new Map();
const photosOf = (type, index) => {
  const turn = usedByType.get(type) ?? 0;
  usedByType.set(type, turn + 1);
  const sameType = FIRST_PEOPLE.filter((person) => person.home.type === type);
  const at = (step, offset) => FIRST_PEOPLE[(index * step + offset) % FIRST_PEOPLE.length];
  const shift = Math.floor(index / FIRST_PEOPLE.length);
  return [
    sameType[turn % sameType.length].photos[0],
    at(1, 5).photos[1],
    at(5, 11 + shift).photos[2],
    at(7, 17 + shift * 2).photos[3],
  ];
};

export const keyOf = (name) =>
  name
    .normalize('NFD')
    .replaceAll(/\p{Diacritic}/gu, '')
    .toLowerCase();

export const communityOf = (place) => {
  const code = provinceOfAddress(place.formatted);
  return Object.keys(COMMUNITIES).find((name) => COMMUNITIES[name].includes(code));
};

/** Las personas en serie: una por lugar de `DEMO_PLACES`, sin ningún «me gusta». */
const MORE_PEOPLE = Object.keys(COMMUNITIES)
  .flatMap((community) => {
    const names = MORE_NAMES[community].split(' ');
    return DEMO_PLACES.filter((place) => communityOf(place) === community).map((place, order) => ({
      place,
      community,
      name: names[order],
    }));
  })
  .map(({ place, community, name }, index) => {
    const { type, euros, size, base, extra } = TEMPLATES[index % TEMPLATES.length];
    const [usefulM2, ...rooms] = size;
    return one(
      keyOf(name),
      name,
      community,
      wantsOf(community, index),
      home(
        type,
        place.placeId.replace('fixture-', ''),
        euros + PRICE_STEPS[index % PRICE_STEPS.length],
        [usefulM2 + SIZE_STEPS[index % SIZE_STEPS.length], ...rooms],
        FIRST_YEAR + (index % YEAR_STEPS) * YEAR_GAP,
        base,
        extra,
      ),
      photosOf(type, index),
    );
  });

/**
 * Buscan a cualquier precio la primera persona en serie de cada tipo de vivienda y comunidad que busca
 * en Madrid: así una casa mucho más cara también encaja con alguien en las cuatro comunidades.
 */
const openTo = new Set();
const withPriceLimits = (person) => {
  const group = `${person.community}:${person.home.type}`;
  if (!person.wants.includes(M) || openTo.has(group)) return person;
  openTo.add(group);
  return { ...person, anyPrice: true };
};

/** Casas con chimenea: las que tienen jardín y los áticos. */
const WITH_FIREPLACE = new Set(['chalet', 'adosado', 'pareado', 'casa', 'atico']);

/** La energía de la calefacción cambia de una casa a la siguiente; una de cada tres tiene armarios. */
export const withComforts = (person, index) => {
  const { home: details } = person;
  const features = {
    ...details.features,
    heatingEnergy: HEATING_ENERGIES[index % HEATING_ENERGIES.length],
    ...(WITH_FIREPLACE.has(details.type) ? { fireplace: true } : {}),
    ...(index % 3 === 0 ? { builtInWardrobes: true } : {}),
  };
  return { ...person, home: { ...details, features } };
};

export const PEOPLE = Object.freeze(
  [...FIRST_PEOPLE, ...MORE_PEOPLE.map(withPriceLimits)].map(withComforts),
);

/**
 * Permutas ya formadas: cada persona da «me gusta» a la siguiente y la última, a la primera.
 * `messages` son `[persona, texto]`; `confirmedBy`, quienes ya han confirmado su interés.
 */
export const EXCHANGES = Object.freeze([
  {
    people: ['yo', 'rocio'],
    messages: [
      ['rocio', '¡Hola! Me encanta tu piso de Malasaña. Vuelvo a Madrid por trabajo en primavera.'],
      ['yo', '¡Qué bien! Nosotros llevamos tiempo queriendo vivir cerca del mar.'],
      ['rocio', 'Está a diez minutos andando de la playa. ¿Hablamos y os lo enseño?'],
    ],
    confirmedBy: ['rocio'],
  },
  {
    people: ['yo', 'montse'],
    messages: [['montse', 'Hola, ¿el edificio tiene ascensor hasta tu planta?']],
  },
  {
    people: ['jordi', 'amparo'],
    messages: [
      ['jordi', 'Bon dia! Busco un estudio en El Carmen para mudarme a Valencia.'],
      ['amparo', 'Pues yo quiero volver a Gràcia. ¿Cuándo podrías venir a verlo?'],
    ],
  },
  { people: ['nuria', 'pere'], messages: [['nuria', '¿Os encajaría cerrar el cambio en verano?']] },
  { people: ['carmen', 'vicent'], messages: [], confirmedBy: ['vicent'] },
  { people: ['lola', 'paco'], messages: [['paco', '¡Vecina! ¿Cambiamos ciudad por playa?']] },
  {
    people: ['yo', 'neus', 'curro'],
    messages: [
      ['neus', '¡Una cadena de tres! Yo me iría a Pedregalejo.'],
      ['curro', 'Y yo a Malasaña. Solo faltas tú.'],
    ],
  },
  { people: ['hugo', 'laia', 'antonio'], messages: [] },
]);

/** Provincias donde busca una persona: todas las de cada comunidad que quiere. */
export const provincesOf = (person) => person.wants.flatMap((name) => COMMUNITIES[name]);

/** Precio desde y hasta que busca una persona, en euros; `null` si busca a cualquiera. */
export const priceRangeOf = ({ home, anyPrice = false }) =>
  anyPrice
    ? null
    : {
        min: Math.max(0, home.euros - PRICE_MARGIN_EUROS),
        max: home.euros + PRICE_MARGIN_EUROS,
      };

const accepts = (person, other) => {
  const price = priceRangeOf(person);
  return price === null || (other.home.euros >= price.min && other.home.euros <= price.max);
};

/** Dos viviendas encajan si cada persona busca donde está la otra y a su precio. */
export const compatible = (person, other) =>
  person.wants.includes(other.community) &&
  other.wants.includes(person.community) &&
  accepts(person, other) &&
  accepts(other, person);

/** «Me gusta» que se dan, en orden: los de las permutas y los que esperan respuesta de `yo`. */
export const likesOf = () => [
  ...EXCHANGES.flatMap((exchange) =>
    exchange.people.map((from, index) => ({
      from,
      to: exchange.people[(index + 1) % exchange.people.length],
      exchange,
    })),
  ),
  ...PEOPLE.filter((person) => person.likesYou).map(({ key }) => ({ from: key, to: 'yo' })),
];

const inLikes = new Set(likesOf().flatMap(({ from, to }) => [from, to]));

/** Sin ningún «me gusta», dado o recibido: para entrar con su cuenta y darlos a mano. */
export const FREE_PEOPLE = Object.freeze(PEOPLE.filter(({ key }) => !inLikes.has(key)));

/** Desde este día las viviendas de prueba llevan fotografías; las de antes, dibujos. */
const FIRST_PHOTOS_AT = Date.parse('2026-12-25T00:00:00Z');
/** Un UUID v7 empieza por el instante de creación: 48 bits, 12 cifras hexadecimales. */
const TIMESTAMP_DIGITS = 12;

/** La imagen es de una versión anterior de los datos de prueba, que las dibujaba. */
export const isDrawing = ({ id }) =>
  Number.parseInt(id.replaceAll('-', '').slice(0, TIMESTAMP_DIGITS), 16) < FIRST_PHOTOS_AT;
