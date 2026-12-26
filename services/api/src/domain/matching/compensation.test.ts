import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import {
  acceptsPrice,
  classifyCompensation,
  compensationCents,
  referenceValue,
} from './compensation.js';

const EUR = 100;
const euros = (amount: number) => amount * EUR;

/** Importes realistas en céntimos: hasta 100 millones de euros. */
const cents = fc.integer({ min: 0, max: 10_000_000_000 });
const positiveCents = fc.integer({ min: 1, max: 10_000_000_000 });

const range = fc
  .tuple(positiveCents, positiveCents)
  .map(([a, b]) => ({ valueMinCents: Math.min(a, b), valueMaxCents: Math.max(a, b) }));

describe('referenceValue', () => {
  it('es el punto medio del rango de valor', () => {
    expect(referenceValue({ valueMinCents: euros(180_000), valueMaxCents: euros(220_000) })).toBe(
      euros(200_000),
    );
  });

  it('con un único valor es ese valor', () => {
    expect(referenceValue({ valueMinCents: euros(200_000), valueMaxCents: euros(200_000) })).toBe(
      euros(200_000),
    );
  });

  it('se redondea al céntimo, con el medio céntimo hacia arriba', () => {
    expect(referenceValue({ valueMinCents: 1, valueMaxCents: 2 })).toBe(2);
    expect(referenceValue({ valueMinCents: 1, valueMaxCents: 3 })).toBe(2);
  });

  it('propiedad: es un céntimo entero dentro del rango', () => {
    fc.assert(
      fc.property(range, (values) => {
        const value = referenceValue(values);

        expect(Number.isSafeInteger(value)).toBe(true);
        expect(value).toBeGreaterThanOrEqual(values.valueMinCents);
        expect(value).toBeLessThanOrEqual(values.valueMaxCents);
      }),
    );
  });
});

describe('acceptsPrice', () => {
  const BETWEEN = { minPriceCents: euros(150_000), maxPriceCents: euros(300_000) };

  it.each([
    ['por debajo del mínimo', euros(150_000) - 1, false],
    ['igual al mínimo', euros(150_000), true],
    ['dentro', euros(200_000), true],
    ['igual al máximo', euros(300_000), true],
    ['por encima del máximo', euros(300_000) + 1, false],
  ])('desde 150.000 € hasta 300.000 €: un valor %s', (_name, value, accepted) => {
    expect(acceptsPrice(BETWEEN, value)).toBe(accepted);
  });

  it('Scenario: Solo un límite - el lado sin indicar no limita', () => {
    const upTo = { minPriceCents: null, maxPriceCents: euros(300_000) };
    const from = { minPriceCents: euros(150_000), maxPriceCents: null };

    expect(acceptsPrice(upTo, 1)).toBe(true);
    expect(acceptsPrice(upTo, euros(300_001))).toBe(false);
    expect(acceptsPrice(from, euros(9_000_000))).toBe(true);
    expect(acceptsPrice(from, euros(149_999))).toBe(false);
  });

  it('Scenario: Todos los precios - sin límites acepta cualquier valor', () => {
    fc.assert(
      fc.property(cents, (value) => {
        expect(acceptsPrice({ minPriceCents: null, maxPriceCents: null }, value)).toBe(true);
      }),
    );
  });
});

describe('compensationCents', () => {
  it('es el valor de la candidata menos el de la mía: positivo, pago yo', () => {
    expect(compensationCents(euros(200_000), euros(212_000))).toBe(euros(12_000));
    expect(compensationCents(euros(212_000), euros(200_000))).toBe(-euros(12_000));
  });

  it('GIVEN dos viviendas cualesquiera WHEN se calcula la compensación en ambos sentidos THEN una es la opuesta de la otra', () => {
    fc.assert(
      fc.property(cents, cents, (mine, theirs) => {
        expect(compensationCents(mine, theirs) + compensationCents(theirs, mine)).toBe(0);
      }),
    );
  });
});

describe('classifyCompensation', () => {
  it('Scenario: El usuario paga - mi vivienda vale 200.000 € y la candidata 212.000 €: pago 12.000 €', () => {
    expect(classifyCompensation(euros(200_000), euros(212_000))).toEqual({
      kind: 'pay',
      amountCents: euros(12_000),
    });
  });

  it('si la mía vale más, recibo la diferencia', () => {
    expect(classifyCompensation(euros(250_000), euros(200_000))).toEqual({
      kind: 'receive',
      amountCents: euros(50_000),
    });
  });

  it('Scenario: Cambio justo - una diferencia que no supera el 1 % del mayor de los dos valores es un cambio justo', () => {
    expect(classifyCompensation(euros(99_000), euros(100_000))).toEqual({
      kind: 'fair',
      amountCents: euros(1_000),
    });
    expect(classifyCompensation(euros(100_000), euros(99_000))).toMatchObject({ kind: 'fair' });
    expect(classifyCompensation(euros(200_000), euros(200_000))).toEqual({
      kind: 'fair',
      amountCents: 0,
    });
  });

  it('Scenario: Cambio justo - un céntimo por encima del 1 % ya no es cambio justo', () => {
    expect(classifyCompensation(euros(99_000) - 1, euros(100_000))).toEqual({
      kind: 'pay',
      amountCents: euros(1_000) + 1,
    });
  });

  it('propiedad: el importe es el valor absoluto de la diferencia y nunca es negativo', () => {
    fc.assert(
      fc.property(cents, cents, (mine, theirs) => {
        const { amountCents } = classifyCompensation(mine, theirs);

        expect(amountCents).toBe(Math.abs(theirs - mine));
      }),
    );
  });

  it('propiedad: lo que uno paga el otro lo recibe, y un cambio justo lo es para los dos', () => {
    const opposite = { pay: 'receive', receive: 'pay', fair: 'fair' } as const;
    fc.assert(
      fc.property(cents, cents, (mine, theirs) => {
        const forward = classifyCompensation(mine, theirs);
        const backward = classifyCompensation(theirs, mine);

        expect(backward).toEqual({
          kind: opposite[forward.kind],
          amountCents: forward.amountCents,
        });
      }),
    );
  });
});
