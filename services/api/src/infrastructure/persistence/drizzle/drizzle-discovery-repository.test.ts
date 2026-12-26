import { PgDialect } from 'drizzle-orm/pg-core';
import { describe, expect, it } from 'vitest';

import type { CandidateQuery } from '../../../application/discovery/discovery-repository.js';
import { type Home, newDraft } from '../../../domain/home/home.js';
import { newSearchPreferences } from '../../../domain/search-preferences/search-preferences.js';
import type { Database } from './database.js';
import { candidateQuerySql, DrizzleDiscoveryRepository } from './drizzle-discovery-repository.js';

const dialect = new PgDialect();
const PRICES = { maxPriceCents: 230_000_00 };
const ORIGIN: Home = {
  ...newDraft({
    id: '0199c1a2-0000-7000-8000-00000000e000',
    ownerId: '0199c1a2-0000-7000-8000-00000000d001',
    now: new Date('2026-10-01T09:00:00.000Z'),
    type: 'piso',
    address: 'Calle Mayor, 1',
    location: {
      exact: { lat: 40.3, lng: -3.7 },
      areaName: 'Getafe Centro',
      areaCenter: { lat: 40.31, lng: -3.71 },
    },
  }),
  status: 'published',
};

function queryOf(overrides: Partial<CandidateQuery> = {}): CandidateQuery {
  return {
    viewerId: ORIGIN.ownerId,
    preferences: newSearchPreferences({ ...PRICES, municipalities: ['Leganés'] }),
    includeVpp: true,
    origin: null,
    originValueCents: null,
    after: null,
    limit: 21,
    ...overrides,
  };
}

/** La consulta con sus parámetros; `where` es solo la parte de las condiciones. */
function render(overrides: Partial<CandidateQuery> = {}) {
  const { sql, params } = dialect.sqlToQuery(candidateQuerySql(queryOf(overrides)));
  return { sql, params, where: sql.slice(sql.indexOf('WHERE')) };
}

describe('candidateQuerySql', () => {
  it('en modo seeker no cruza las preferencias de la candidata y solo excluye los descartes de su cuenta', () => {
    const { sql, params } = render();

    expect(sql).not.toContain('LEFT JOIN search_preferences');
    expect(sql).toContain('FROM account_dismissals ad');
    expect(sql).not.toContain('FROM dismissals d');
    expect(sql).not.toContain('FROM likes');
    expect(params).toContain(ORIGIN.ownerId);
    expect(sql).not.toContain("h.regime = 'libre'");
    expect(sql).toContain('h.municipality_normalized IN');
    expect(params).toContain('leganes');
  });

  it('desde una vivienda añade la compatibilidad inversa y los descartes; sin VPP filtra el régimen', () => {
    const { sql, params } = render({ origin: ORIGIN, includeVpp: false });

    expect(sql).toContain('LEFT JOIN search_preferences');
    expect(sql).toContain('FROM dismissals d');
    expect(sql).toContain('FROM likes l');
    expect(sql).not.toContain('FROM account_dismissals');
    expect(sql).toContain("h.regime = 'libre'");
    // Sin municipio en la vivienda de origen, la zona inversa solo puede cumplirse por radio
    expect(params).toContain(null);
  });

  it('con un punto y un radio mide desde el punto público y en metros', () => {
    const preferences = newSearchPreferences({
      ...PRICES,
      center: { lat: 40.4, lng: -3.7 },
      radiusKm: 2.5,
    });

    const { sql, params } = render({ preferences });

    expect(sql).toContain('ST_DWithin(h.exact_location');
    expect(sql).toContain('ST_DWithin(h.approx_location');
    expect(sql).not.toContain('h.municipality_normalized IN');
    expect(params).toContain(2500);
  });

  it('aplica solo los filtros presentes, y los booleanos solo si están activados', () => {
    const preferences = newSearchPreferences({
      ...PRICES,
      municipalities: ['Leganés'],
      filters: { types: [], minUsefulM2: 70, garage: false, lift: true, exterior: true },
    });

    const { where } = render({ preferences });

    expect(where).not.toContain('h.type::text IN');
    expect(where).toContain('h.useful_m2 >=');
    expect(where).not.toContain('h.garage');
    expect(where).toContain('h.has_lift');
    expect(where).toContain('"exterior": true');
  });

  it('el cursor continúa tras (fecha de publicación, id)', () => {
    const at = new Date('2026-10-05T00:00:00.000Z');

    const { sql, params } = render({ after: { fits: true, at, id: ORIGIN.id } });

    expect(sql).toContain('(h.published_at, h.id) <');
    expect(params).toEqual(expect.arrayContaining([at.toISOString(), ORIGIN.id]));
  });

  it('desde una vivienda ordena primero las que encajan y el cursor lo tiene en cuenta', () => {
    const at = new Date('2026-10-05T00:00:00.000Z');

    const { sql } = render({ origin: ORIGIN, after: { fits: false, at, id: ORIGIN.id } });

    expect(sql).toContain('(f.fits, h.published_at, h.id) <');
    expect(sql).toContain('ORDER BY f.fits DESC, h.published_at DESC, h.id DESC');
  });

  it('Scenario: Sin zona - no pone ninguna condición de lugar', () => {
    const { where } = render({ preferences: newSearchPreferences({}) });

    expect(where).not.toContain('municipality_normalized');
    expect(where).not.toContain('province_code');
    expect(where).not.toContain('ST_DWithin');
  });

  it.each([[null], [ORIGIN]])(
    'excluye en los dos sentidos a los usuarios bloqueados (origen %#)',
    (origin) => {
      const { sql, params } = render({ origin });
      expect(sql).toContain('FROM user_blocks ub');
      expect(sql).toContain('ub.blocked_id = h.owner_id');
      expect(sql).toContain('ub.blocker_id = h.owner_id');
      expect(params).toContain(ORIGIN.ownerId);
    },
  );
});

describe('DrizzleDiscoveryRepository', () => {
  const row = {
    id: 'h1',
    type: 'piso',
    regime: 'libre',
    useful_m2: 80,
    built_m2: 95,
    bedrooms: 3,
    bathrooms: 2,
    floor: null,
    has_lift: true,
    garage: false,
    storage_room: false,
    features: {},
    energy_rating: null,
    year_built: null,
    value_min_cents: 100,
    value_max_cents: 200,
    location_visibility: 'area',
    area_name: 'Leganés Centro',
    exact_lat: 40.3,
    exact_lng: -3.7,
    approx_lat: 40.31,
    approx_lng: -3.71,
    published_ms: 1_790_000_000_123.9,
  };

  function repositoryReturning(rows: object[]) {
    const db = { execute: () => Promise.resolve(rows) } as unknown as Database;
    return new DrizzleDiscoveryRepository(db);
  }

  it('convierte cada fila en una candidata, con la fecha truncada al milisegundo', async () => {
    const [candidate] = await repositoryReturning([{ ...row, fits: false }]).findCandidates(
      queryOf(),
    );

    expect(candidate).toMatchObject({
      home: {
        id: 'h1',
        location: {
          exact: { lat: 40.3, lng: -3.7 },
          areaName: 'Leganés Centro',
          areaCenter: { lat: 40.31, lng: -3.71 },
        },
      },
      fitsOwner: false,
    });
    expect(candidate?.publishedAt.getTime()).toBe(1_790_000_000_123);
  });

  it('en modo seeker no se dice si encaja', async () => {
    const [candidate] = await repositoryReturning([{ ...row, fits: null }]).findCandidates(
      queryOf(),
    );

    expect(candidate?.fitsOwner).toBeNull();
  });
});
