import { PRIVACY_VERSION, TERMS_VERSION } from '@changehouse/shared';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { emulatorAvailable, type EmulatorUser, signUp } from '../../../../test/auth-emulator.js';
import { openSql, testConfig } from '../../../../test/fixtures.js';
import { createApi } from '../../../bootstrap.js';

const sql = openSql();
let app: FastifyInstance;
let close: () => Promise<void>;

interface Registered extends EmulatorUser {
  id: string;
}

interface AuditRow {
  actor_id: string | null;
  action: string;
  entity: string;
  entity_id: string | null;
  detail: Record<string, number> | null;
}

const call = (user: EmulatorUser, url: string) =>
  app.inject({ method: 'GET', url, headers: { authorization: `Bearer ${user.idToken}` } });

async function registered(assignedRole?: 'admin'): Promise<Registered> {
  const user = await signUp();
  const response = await app.inject({
    method: 'PUT',
    url: '/v1/me',
    headers: { authorization: `Bearer ${user.idToken}` },
    payload: {
      displayName: 'Ana',
      acceptedTermsVersion: TERMS_VERSION,
      acceptedPrivacyVersion: PRIVACY_VERSION,
    },
  });
  expect(response.statusCode).toBe(201);
  if (assignedRole) {
    await sql`UPDATE users SET assigned_role = ${assignedRole} WHERE firebase_uid = ${user.uid}`;
  }
  const [row] = await sql<{ id: string }[]>`SELECT id FROM users WHERE firebase_uid = ${user.uid}`;
  return { ...user, id: row?.id ?? '' };
}

const readEntries = () =>
  sql<AuditRow[]>`SELECT actor_id, action, entity, entity_id, detail
                  FROM audit_log WHERE action = 'admin.read' ORDER BY id`;

beforeAll(() => {
  ({ app, close } = createApi(testConfig()));
});

beforeEach(async () => {
  await sql`TRUNCATE users, waitlist CASCADE`;
});

afterAll(async () => {
  await close();
  await sql.end();
});

describe.skipIf(!emulatorAvailable())('auditoría de las consultas del panel con PostgreSQL', () => {
  it('Scenario: Consultar los usuarios deja rastro - admin, operación y recuento devuelto', async () => {
    const admin = await registered('admin');
    await registered();

    const response = await call(admin, '/v1/admin/users?q=ana');

    expect(response.statusCode, response.body).toBe(200);
    const { items } = response.json<{ items: unknown[] }>();
    expect(await readEntries()).toEqual([
      {
        actor_id: admin.id,
        action: 'admin.read',
        entity: 'adminListUsers',
        entity_id: null,
        detail: { count: items.length },
      },
    ]);
  });

  it('cada lista del panel deja su entrada, sin filtros ni datos personales', async () => {
    const admin = await registered('admin');
    await sql`INSERT INTO waitlist (id, email, municipality, home_type, looking_for, consent_at)
              VALUES (${crypto.randomUUID()}, 'espera@example.com', 'Getafe', 'piso', 'Un ático', now())`;

    for (const url of [
      '/v1/admin/homes?status=in_review',
      '/v1/admin/reports',
      '/v1/admin/waitlist?municipality=Getafe',
    ]) {
      const response = await call(admin, url);
      expect(response.statusCode, response.body).toBe(200);
    }

    const entries = await readEntries();
    expect(entries.map((entry) => [entry.entity, entry.entity_id, entry.detail])).toEqual([
      ['adminListHomes', null, { count: 0 }],
      ['adminListReports', null, { count: 0 }],
      ['adminListWaitlist', null, { count: 1 }],
    ]);
    expect(JSON.stringify(entries)).not.toMatch(/espera@example|Getafe|in_review/);
  });

  it('Scenario: Exportar la lista de espera deja rastro - entrada adminExportWaitlist con las filas exportadas', async () => {
    const admin = await registered('admin');
    await sql`INSERT INTO waitlist (id, email, municipality, home_type, looking_for, consent_at)
              VALUES (${crypto.randomUUID()}, 'espera@example.com', 'Getafe', 'piso', 'Un ático', now())`;

    const response = await app.inject({
      method: 'GET',
      url: '/v1/admin/waitlist?municipality=Getafe',
      headers: { authorization: `Bearer ${admin.idToken}`, accept: 'text/csv' },
    });

    expect(response.statusCode, response.body).toBe(200);
    expect(await readEntries()).toEqual([
      {
        actor_id: admin.id,
        action: 'admin.read',
        entity: 'adminExportWaitlist',
        entity_id: null,
        detail: { count: 1 },
      },
    ]);
  });

  it('Scenario: Consultas sin datos personales - métricas y auditoría no dejan entrada', async () => {
    const admin = await registered('admin');

    const metrics = await call(admin, '/v1/admin/metrics?from=2026-10-01&to=2026-10-31');
    const audit = await call(admin, '/v1/admin/audit-log');

    expect([metrics.statusCode, audit.statusCode]).toEqual([200, 200]);
    expect(await readEntries()).toEqual([]);
  });

  it('un usuario sin rol admin recibe 403 y no deja entrada', async () => {
    const owner = await registered();

    const response = await call(owner, '/v1/admin/users');

    expect(response.statusCode).toBe(403);
    expect(await readEntries()).toEqual([]);
  });

  it('Scenario: Sin auditoría no hay datos - si la entrada falla, 500 Problem sin datos', async () => {
    const admin = await registered('admin');
    await sql.unsafe(`
      CREATE FUNCTION fail_audit() RETURNS trigger LANGUAGE plpgsql AS $f$
      BEGIN RAISE EXCEPTION 'fallo simulado de auditoria'; END; $f$`);
    await sql.unsafe(
      'CREATE TRIGGER fail_audit BEFORE INSERT ON audit_log FOR EACH ROW EXECUTE FUNCTION fail_audit()',
    );

    try {
      const response = await call(admin, '/v1/admin/users');

      expect(response.statusCode).toBe(500);
      expect(response.headers['content-type']).toContain('application/problem+json');
      expect(response.body).not.toContain('auditoria');
      expect(response.body).not.toContain('@');
    } finally {
      await sql.unsafe('DROP TRIGGER fail_audit ON audit_log');
      await sql.unsafe('DROP FUNCTION fail_audit()');
    }
  });
});
