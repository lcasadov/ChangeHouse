/**
 * Comunidades autónomas y sus provincias, con los códigos del INE. De cada provincia, los municipios
 * principales que ofrece el recorrido «comunidad, provincia y municipio»; no es el catálogo completo.
 * Las comunidades y las provincias van en el orden de su código.
 */
export interface Province {
  /** Código INE de dos cifras: son las dos primeras del código postal. */
  readonly code: string;
  readonly name: string;
  /** La capital o la ciudad más conocida va primero. */
  readonly municipalities: readonly string[];
}

export interface Region {
  readonly code: string;
  readonly name: string;
  /** Otras formas de escribir su nombre, para encontrarla al teclear. */
  readonly aliases: readonly string[];
  readonly provinces: readonly Province[];
}

export const REGIONS: readonly Region[] = [
  {
    code: '01',
    name: 'Andalucía',
    aliases: [],
    provinces: [
      {
        code: '04',
        name: 'Almería',
        municipalities: ['Almería', 'Roquetas de Mar', 'El Ejido', 'Níjar', 'Vera', 'Mojácar'],
      },
      {
        code: '11',
        name: 'Cádiz',
        municipalities: [
          'Cádiz',
          'Jerez de la Frontera',
          'Algeciras',
          'San Fernando',
          'El Puerto de Santa María',
          'Chiclana de la Frontera',
          'Tarifa',
        ],
      },
      {
        code: '14',
        name: 'Córdoba',
        municipalities: ['Córdoba', 'Lucena', 'Puente Genil', 'Montilla', 'Priego de Córdoba'],
      },
      {
        code: '18',
        name: 'Granada',
        municipalities: ['Granada', 'Motril', 'Almuñécar', 'Armilla', 'Maracena', 'Baza'],
      },
      {
        code: '21',
        name: 'Huelva',
        municipalities: ['Huelva', 'Lepe', 'Almonte', 'Isla Cristina', 'Ayamonte', 'Punta Umbría'],
      },
      {
        code: '23',
        name: 'Jaén',
        municipalities: ['Jaén', 'Linares', 'Andújar', 'Úbeda', 'Baeza'],
      },
      {
        code: '29',
        name: 'Málaga',
        municipalities: [
          'Málaga',
          'Marbella',
          'Mijas',
          'Fuengirola',
          'Benalmádena',
          'Torremolinos',
          'Estepona',
          'Vélez-Málaga',
          'Nerja',
          'Ronda',
        ],
      },
      {
        code: '41',
        name: 'Sevilla',
        municipalities: [
          'Sevilla',
          'Dos Hermanas',
          'Alcalá de Guadaíra',
          'Utrera',
          'Mairena del Aljarafe',
          'Écija',
          'Tomares',
        ],
      },
    ],
  },
  {
    code: '02',
    name: 'Aragón',
    aliases: [],
    provinces: [
      { code: '22', name: 'Huesca', municipalities: ['Huesca', 'Monzón', 'Barbastro', 'Jaca'] },
      { code: '44', name: 'Teruel', municipalities: ['Teruel', 'Alcañiz', 'Andorra'] },
      {
        code: '50',
        name: 'Zaragoza',
        municipalities: ['Zaragoza', 'Calatayud', 'Utebo', 'Ejea de los Caballeros'],
      },
    ],
  },
  {
    code: '03',
    name: 'Principado de Asturias',
    aliases: ['Asturias'],
    provinces: [
      {
        code: '33',
        name: 'Asturias',
        municipalities: ['Oviedo', 'Gijón', 'Avilés', 'Siero', 'Langreo', 'Llanes'],
      },
    ],
  },
  {
    code: '04',
    name: 'Illes Balears',
    aliases: ['Islas Baleares', 'Baleares'],
    provinces: [
      {
        code: '07',
        name: 'Illes Balears',
        municipalities: [
          'Palma',
          'Calvià',
          'Eivissa',
          'Manacor',
          'Inca',
          'Maó',
          'Ciutadella de Menorca',
        ],
      },
    ],
  },
  {
    code: '05',
    name: 'Canarias',
    aliases: ['Islas Canarias'],
    provinces: [
      {
        code: '35',
        name: 'Las Palmas',
        municipalities: [
          'Las Palmas de Gran Canaria',
          'Telde',
          'San Bartolomé de Tirajana',
          'Arrecife',
          'Puerto del Rosario',
        ],
      },
      {
        code: '38',
        name: 'Santa Cruz de Tenerife',
        municipalities: [
          'Santa Cruz de Tenerife',
          'San Cristóbal de La Laguna',
          'Arona',
          'Adeje',
          'Puerto de la Cruz',
        ],
      },
    ],
  },
  {
    code: '06',
    name: 'Cantabria',
    aliases: [],
    provinces: [
      {
        code: '39',
        name: 'Cantabria',
        municipalities: ['Santander', 'Torrelavega', 'Castro-Urdiales', 'Camargo', 'Laredo'],
      },
    ],
  },
  {
    code: '07',
    name: 'Castilla y León',
    aliases: [],
    provinces: [
      { code: '05', name: 'Ávila', municipalities: ['Ávila', 'Arévalo', 'Arenas de San Pedro'] },
      {
        code: '09',
        name: 'Burgos',
        municipalities: ['Burgos', 'Miranda de Ebro', 'Aranda de Duero'],
      },
      {
        code: '24',
        name: 'León',
        municipalities: ['León', 'Ponferrada', 'San Andrés del Rabanedo', 'Astorga'],
      },
      { code: '34', name: 'Palencia', municipalities: ['Palencia', 'Aguilar de Campoo', 'Guardo'] },
      {
        code: '37',
        name: 'Salamanca',
        municipalities: ['Salamanca', 'Béjar', 'Ciudad Rodrigo', 'Santa Marta de Tormes'],
      },
      { code: '40', name: 'Segovia', municipalities: ['Segovia', 'Cuéllar', 'El Espinar'] },
      { code: '42', name: 'Soria', municipalities: ['Soria', 'Almazán', 'El Burgo de Osma'] },
      {
        code: '47',
        name: 'Valladolid',
        municipalities: [
          'Valladolid',
          'Laguna de Duero',
          'Medina del Campo',
          'Arroyo de la Encomienda',
        ],
      },
      { code: '49', name: 'Zamora', municipalities: ['Zamora', 'Benavente', 'Toro'] },
    ],
  },
  {
    code: '08',
    name: 'Castilla-La Mancha',
    aliases: [],
    provinces: [
      {
        code: '02',
        name: 'Albacete',
        municipalities: ['Albacete', 'Hellín', 'Villarrobledo', 'Almansa'],
      },
      {
        code: '13',
        name: 'Ciudad Real',
        municipalities: [
          'Ciudad Real',
          'Puertollano',
          'Tomelloso',
          'Alcázar de San Juan',
          'Valdepeñas',
        ],
      },
      { code: '16', name: 'Cuenca', municipalities: ['Cuenca', 'Tarancón', 'San Clemente'] },
      {
        code: '19',
        name: 'Guadalajara',
        municipalities: ['Guadalajara', 'Azuqueca de Henares', 'Alovera', 'Sigüenza'],
      },
      {
        code: '45',
        name: 'Toledo',
        municipalities: ['Toledo', 'Talavera de la Reina', 'Illescas', 'Seseña'],
      },
    ],
  },
  {
    code: '09',
    name: 'Cataluña',
    aliases: ['Catalunya'],
    provinces: [
      {
        code: '08',
        name: 'Barcelona',
        municipalities: [
          'Barcelona',
          "L'Hospitalet de Llobregat",
          'Badalona',
          'Terrassa',
          'Sabadell',
          'Mataró',
          'Sant Cugat del Vallès',
          'Castelldefels',
          'Sitges',
        ],
      },
      {
        code: '17',
        name: 'Girona',
        municipalities: ['Girona', 'Figueres', 'Blanes', 'Lloret de Mar', 'Roses', 'Olot'],
      },
      {
        code: '25',
        name: 'Lleida',
        municipalities: ['Lleida', 'Balaguer', 'Tàrrega', "La Seu d'Urgell"],
      },
      {
        code: '43',
        name: 'Tarragona',
        municipalities: ['Tarragona', 'Reus', 'Salou', 'Cambrils', 'El Vendrell', 'Tortosa'],
      },
    ],
  },
  {
    code: '10',
    name: 'Comunitat Valenciana',
    aliases: ['Comunidad Valenciana', 'C. Valenciana', 'País Valencià'],
    provinces: [
      {
        code: '03',
        name: 'Alicante',
        municipalities: [
          'Alicante',
          'Elche',
          'Torrevieja',
          'Orihuela',
          'Benidorm',
          'Alcoy',
          'Dénia',
          'Xàbia',
        ],
      },
      {
        code: '12',
        name: 'Castellón',
        municipalities: [
          'Castellón de la Plana',
          'Vila-real',
          'Burriana',
          'Benicàssim',
          'Peñíscola',
          'Vinaròs',
        ],
      },
      {
        code: '46',
        name: 'Valencia',
        municipalities: [
          'Valencia',
          'Torrent',
          'Gandia',
          'Paterna',
          'Sagunto',
          'Alzira',
          'Cullera',
          'Xàtiva',
        ],
      },
    ],
  },
  {
    code: '11',
    name: 'Extremadura',
    aliases: [],
    provinces: [
      {
        code: '06',
        name: 'Badajoz',
        municipalities: ['Badajoz', 'Mérida', 'Don Benito', 'Almendralejo', 'Zafra'],
      },
      {
        code: '10',
        name: 'Cáceres',
        municipalities: ['Cáceres', 'Plasencia', 'Navalmoral de la Mata', 'Trujillo'],
      },
    ],
  },
  {
    code: '12',
    name: 'Galicia',
    aliases: [],
    provinces: [
      {
        code: '15',
        name: 'A Coruña',
        municipalities: ['A Coruña', 'Santiago de Compostela', 'Ferrol', 'Oleiros', 'Arteixo'],
      },
      {
        code: '27',
        name: 'Lugo',
        municipalities: ['Lugo', 'Monforte de Lemos', 'Viveiro', 'Ribadeo'],
      },
      {
        code: '32',
        name: 'Ourense',
        municipalities: ['Ourense', 'Verín', 'O Barco de Valdeorras'],
      },
      {
        code: '36',
        name: 'Pontevedra',
        municipalities: ['Pontevedra', 'Vigo', 'Vilagarcía de Arousa', 'Sanxenxo', 'Cangas'],
      },
    ],
  },
  {
    code: '13',
    name: 'Comunidad de Madrid',
    aliases: ['C. Madrid', 'C. de Madrid'],
    provinces: [
      {
        code: '28',
        name: 'Madrid',
        municipalities: [
          'Madrid',
          'Móstoles',
          'Alcalá de Henares',
          'Fuenlabrada',
          'Leganés',
          'Getafe',
          'Alcorcón',
          'Torrejón de Ardoz',
          'Alcobendas',
          'San Sebastián de los Reyes',
          'Las Rozas de Madrid',
          'Pozuelo de Alarcón',
          'Rivas-Vaciamadrid',
          'Majadahonda',
        ],
      },
    ],
  },
  {
    code: '14',
    name: 'Región de Murcia',
    aliases: ['Murcia'],
    provinces: [
      {
        code: '30',
        name: 'Murcia',
        municipalities: [
          'Murcia',
          'Cartagena',
          'Lorca',
          'Molina de Segura',
          'San Javier',
          'Águilas',
        ],
      },
    ],
  },
  {
    code: '15',
    name: 'Comunidad Foral de Navarra',
    aliases: ['Navarra'],
    provinces: [
      {
        code: '31',
        name: 'Navarra',
        municipalities: ['Pamplona', 'Tudela', 'Barañáin', 'Estella'],
      },
    ],
  },
  {
    code: '16',
    name: 'País Vasco',
    aliases: ['Euskadi'],
    provinces: [
      { code: '01', name: 'Álava', municipalities: ['Vitoria-Gasteiz', 'Llodio', 'Amurrio'] },
      {
        code: '20',
        name: 'Gipuzkoa',
        municipalities: ['Donostia-San Sebastián', 'Irun', 'Errenteria', 'Zarautz', 'Eibar'],
      },
      {
        code: '48',
        name: 'Bizkaia',
        municipalities: ['Bilbao', 'Barakaldo', 'Getxo', 'Portugalete', 'Durango'],
      },
    ],
  },
  {
    code: '17',
    name: 'La Rioja',
    aliases: [],
    provinces: [
      { code: '26', name: 'La Rioja', municipalities: ['Logroño', 'Calahorra', 'Haro', 'Arnedo'] },
    ],
  },
  {
    code: '18',
    name: 'Ceuta',
    aliases: [],
    provinces: [{ code: '51', name: 'Ceuta', municipalities: ['Ceuta'] }],
  },
  {
    code: '19',
    name: 'Melilla',
    aliases: [],
    provinces: [{ code: '52', name: 'Melilla', municipalities: ['Melilla'] }],
  },
];

export const PROVINCES: readonly Province[] = REGIONS.flatMap(({ provinces }) => provinces);

export const MAX_PROVINCES = PROVINCES.length;

const CODES: ReadonlySet<string> = new Set(PROVINCES.map(({ code }) => code));

export const isProvinceCode = (code: string): boolean => CODES.has(code);

/** La provincia de un código postal español de cinco cifras; `undefined` si no lo es. */
export function provinceOfPostalCode(postalCode: string): string | undefined {
  const text = postalCode.trim();
  const code = text.slice(0, 2);
  return /^\d{5}$/.test(text) && isProvinceCode(code) ? code : undefined;
}

/** La provincia de una dirección escrita, por su código postal: el grupo de cinco cifras que lleva. */
export function provinceOfAddress(formatted: string): string | undefined {
  const postalCode = /\b\d{5}\b/.exec(formatted)?.[0];
  return postalCode === undefined ? undefined : provinceOfPostalCode(postalCode);
}
