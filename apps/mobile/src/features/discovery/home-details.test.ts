import { i18next } from '../../i18n';
import { discoveryCard } from '../../test-support/fake-discovery';
import { detailSectionsOf } from './home-details';

const t = i18next.t.bind(i18next);

/** Todo lo que dicen los apartados de la ficha: «Etiqueta: valor» y las características sueltas. */
const saysOf = (overrides: Parameters<typeof discoveryCard>[0]) =>
  Object.fromEntries(
    detailSectionsOf(t, discoveryCard(overrides)).map((section) => [
      section.title,
      [...section.rows.map((row) => `${row.label}: ${row.value}`), ...section.tags],
    ]),
  );

describe('detailSectionsOf', () => {
  it('Scenario: Ficha con chimenea y calefacción de gas - cada dato en su apartado', () => {
    expect(
      saysOf({
        type: 'adosado',
        usefulM2: 120,
        builtM2: 138,
        bedrooms: 4,
        bathrooms: 3,
        floor: null,
        hasLift: false,
        garage: true,
        storageRoom: true,
        energyRating: 'C',
        yearBuilt: 1998,
        features: {
          garden: true,
          fireplace: true,
          builtInWardrobes: true,
          airConditioning: true,
          heating: 'individual',
          heatingEnergy: 'gas',
          condition: 'good',
        },
      }),
    ).toEqual({
      Edificio: [
        'Tipo de vivienda: Adosado',
        'Régimen: Libre',
        'Año de construcción: 1998',
        'Estado de la vivienda: Buen estado',
        'Ascensor: No',
        'Certificado energético: C',
      ],
      Interior: [
        'Superficie útil: 120 m²',
        'Superficie construida: 138 m²',
        'Dormitorios: 4',
        'Baños: 3',
        'Trastero: Sí',
        'Chimenea',
        'Armarios empotrados',
      ],
      Climatización: ['Calefacción: Individual, gas natural', 'Aire acondicionado'],
      'Exterior y garaje': ['Garaje: Sí', 'Jardín'],
    });
  });

  it('Scenario: Dato sin indicar - no menciona lo que no consta y omite los apartados vacíos', () => {
    const says = saysOf({
      usefulM2: null,
      builtM2: null,
      bedrooms: null,
      bathrooms: null,
      floor: null,
      hasLift: null,
      garage: null,
      storageRoom: null,
      energyRating: null,
      yearBuilt: null,
      features: { fireplace: false },
    });

    expect(says).toEqual({ Edificio: ['Tipo de vivienda: Piso', 'Régimen: Libre'] });
  });

  it.each([
    [{ heating: 'none' }, 'Calefacción: Sin calefacción'],
    [{ heating: 'central' }, 'Calefacción: Central'],
    [{ heatingEnergy: 'heat_pump' }, 'Calefacción: Aerotermia'],
  ] as const)('con %j dice «%s»', (features, expected) => {
    expect(saysOf({ features })['Climatización']).toEqual([expected]);
  });
});
