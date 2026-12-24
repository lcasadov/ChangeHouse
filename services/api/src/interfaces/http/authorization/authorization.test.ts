import type { FastifyInstance } from 'fastify';
import { afterEach, describe, expect, it } from 'vitest';

import { captureLogs, principalOf } from '../../../../test/http.js';
import type { Role } from '../../../domain/account/role.js';
import { buildApp } from '../app.js';
import { type Actor, decide, type Policy, policy as realPolicy } from './policy.js';

const testPolicy: Policy = {
  selfRead: { kind: 'roles', roles: ['seeker', 'owner', 'agency', 'admin'], denyStatus: 404 },
  adminListHomes: { kind: 'roles', roles: ['admin'] },
  anyone: { kind: 'authenticated' },
  openDoor: { kind: 'public' },
};

const opened: FastifyInstance[] = [];
afterEach(async () => {
  await Promise.all(opened.splice(0).map((instance) => instance.close()));
});

function setup(actor: Actor | 'anon') {
  const logs = captureLogs();
  const app = buildApp({
    logger: logs.options,
    security: {
      authenticate: () =>
        Promise.resolve(
          principalOf(actor === 'anon' || actor === 'unregistered' ? undefined : actor),
        ),
      policy: testPolicy,
    },
  });
  app.get('/me', { config: { operationId: 'selfRead' } }, () => ({ ok: true }));
  app.get('/admin/homes', { config: { operationId: 'adminListHomes' } }, () => ({ ok: true }));
  app.get('/anyone', { config: { operationId: 'anyone' } }, () => ({ ok: true }));
  app.get('/ghost', { config: { operationId: 'ghostOperation' } }, () => ({ ok: true }));
  app.get('/nameless', () => ({ ok: true }));
  opened.push(app);
  return { app, logs };
}

const get = (app: FastifyInstance, url: string, actor: Actor | 'anon') =>
  app.inject({
    method: 'GET',
    url,
    headers: actor === 'anon' ? {} : { authorization: 'Bearer token-de-prueba' },
  });

describe('decide', () => {
  it('una operación pública admite a cualquiera', () => {
    for (const actor of ['unregistered', 'seeker', 'owner', 'agency', 'admin'] as const) {
      expect(decide({ kind: 'public' }, actor)).toEqual({ allowed: true });
    }
  });

  it('una operación para cualquier autenticado admite también a quien no está dado de alta', () => {
    for (const actor of ['unregistered', 'seeker', 'owner', 'agency', 'admin'] as const) {
      expect(decide({ kind: 'authenticated' }, actor)).toEqual({ allowed: true });
    }
  });

  it('una operación por roles admite solo los listados y deniega con 403 por defecto', () => {
    const access = { kind: 'roles', roles: ['admin'] } as const;

    expect(decide(access, 'admin')).toEqual({ allowed: true });
    for (const actor of ['unregistered', 'seeker', 'owner', 'agency'] as const) {
      expect(decide(access, actor)).toEqual({ allowed: false, status: 403 });
    }
  });

  it('una operación puede declarar 404 como respuesta de denegación', () => {
    const access = { kind: 'roles', roles: ['seeker'], denyStatus: 404 } as const;

    expect(decide(access, 'unregistered')).toEqual({ allowed: false, status: 404 });
  });
});

describe('decide con una cuenta suspendida', () => {
  it('deniega con 403 y ACCOUNT_SUSPENDED toda operación por roles, aunque el rol baste', () => {
    for (const actor of ['seeker', 'owner', 'agency', 'admin'] as const) {
      expect(decide({ kind: 'roles', roles: [actor] }, actor, true)).toEqual({
        allowed: false,
        status: 403,
        code: 'ACCOUNT_SUSPENDED',
      });
    }
  });

  it('también deniega las operaciones para cualquier autenticado', () => {
    expect(decide({ kind: 'authenticated' }, 'seeker', true)).toEqual({
      allowed: false,
      status: 403,
      code: 'ACCOUNT_SUSPENDED',
    });
  });

  it('una operación que admite cuentas suspendidas sigue exigiendo el rol', () => {
    const access = { kind: 'roles', roles: ['seeker'], allowSuspended: true } as const;

    expect(decide(access, 'seeker', true)).toEqual({ allowed: true });
    expect(decide(access, 'owner', true)).toEqual({ allowed: false, status: 403 });
  });

  it('una operación pública no depende de la cuenta', () => {
    expect(decide({ kind: 'public' }, 'seeker', true)).toEqual({ allowed: true });
  });

  it('en la política real solo getMe, deleteMe y exportMyData admiten cuentas suspendidas', () => {
    const allowing = Object.entries(realPolicy)
      .filter(([, access]) => decide(access, 'seeker', true).allowed)
      .map(([operationId]) => operationId)
      .filter((operationId) => realPolicy[operationId]?.kind !== 'public');

    expect(allowing).toEqual(['getMe', 'deleteMe', 'exportMyData']);
  });
});

describe('política de autorización', () => {
  it('declara solo las operaciones implementadas, con la lista de roles de la matriz', () => {
    const everyone: Role[] = ['seeker', 'owner', 'agency', 'admin'];

    expect(realPolicy).toEqual({
      joinWaitlist: { kind: 'public' },
      upsertMe: { kind: 'authenticated' },
      // Admite una cuenta suspendida: la app la usa para mostrar la suspensión
      getMe: { kind: 'roles', roles: everyone, denyStatus: 404, allowSuspended: true },
      listMyConsents: { kind: 'roles', roles: everyone, denyStatus: 404 },
      acceptConsent: { kind: 'roles', roles: everyone, denyStatus: 404 },
      registerDevice: { kind: 'roles', roles: everyone, denyStatus: 404 },
      // Eliminar la cuenta y exportar los datos (RF-05): la propia; agency solo puede exportar. Un
      // suspendido conserva ambos derechos
      deleteMe: {
        kind: 'roles',
        roles: ['seeker', 'owner'],
        allowSuspended: true,
        checkRevoked: true,
      },
      exportMyData: {
        kind: 'roles',
        roles: ['seeker', 'owner', 'agency'],
        allowSuspended: true,
        checkRevoked: true,
      },
      // RC-19: agency y admin no publican ni gestionan viviendas; getHome añade al admin (forma pública)
      listMyHomes: { kind: 'roles', roles: ['seeker', 'owner'] },
      createHome: { kind: 'roles', roles: ['seeker', 'owner'] },
      updateHome: { kind: 'roles', roles: ['seeker', 'owner'] },
      submitHome: { kind: 'roles', roles: ['seeker', 'owner'], verifiedEmail: true },
      // Pausar y reactivar: mismos roles que la vivienda; el estado (409) lo resuelve el caso de uso
      pauseHome: { kind: 'roles', roles: ['seeker', 'owner'] },
      resumeHome: { kind: 'roles', roles: ['seeker', 'owner'] },
      createHomePhotoUpload: { kind: 'roles', roles: ['seeker', 'owner'] },
      completeHomePhotoUpload: { kind: 'roles', roles: ['seeker', 'owner'] },
      deleteHomePhoto: { kind: 'roles', roles: ['seeker', 'owner'] },
      getHome: { kind: 'roles', roles: ['seeker', 'owner', 'admin'] },
      // Preferencias de búsqueda: mismos roles que las viviendas; la propiedad de la vivienda la resuelve el caso de uso
      getMySearchPreferences: { kind: 'roles', roles: ['seeker', 'owner'] },
      putMySearchPreferences: { kind: 'roles', roles: ['seeker', 'owner'] },
      getHomeSearchPreferences: { kind: 'roles', roles: ['seeker', 'owner'] },
      putHomeSearchPreferences: { kind: 'roles', roles: ['seeker', 'owner'] },
      deleteHomeSearchPreferences: { kind: 'roles', roles: ['seeker', 'owner'] },
      // Descubrimiento: owner y seeker; la vivienda desde la que se busca la resuelve el caso de uso
      discoverHomes: { kind: 'roles', roles: ['seeker', 'owner'] },
      // Decisiones: el me gusta exige vivienda publicada (RN-01), es decir, owner; descartar y deshacer
      // también las puede hacer un seeker desde su cuenta
      likeHome: { kind: 'roles', roles: ['owner'], verifiedEmail: true },
      dismissHome: { kind: 'roles', roles: ['seeker', 'owner'] },
      undoLastAction: { kind: 'roles', roles: ['seeker', 'owner'] },
      // Matches: los propios; un seeker (p. ej. con su vivienda pausada) también los consulta
      listMyMatches: { kind: 'roles', roles: ['seeker', 'owner'] },
      // El detalle también lo consulta el admin (sin teléfonos ni direcciones); confirmar, retirarse y
      // compartir el teléfono son de participantes. La pertenencia al match la resuelve el caso de uso
      getMatch: { kind: 'roles', roles: ['seeker', 'owner', 'admin'] },
      confirmMatch: { kind: 'roles', roles: ['seeker', 'owner'] },
      withdrawFromMatch: { kind: 'roles', roles: ['seeker', 'owner'] },
      setPhoneSharing: { kind: 'roles', roles: ['seeker', 'owner'] },
      // Chat: solo participantes (seeker u owner); la pertenencia la resuelve el caso de uso con un 404
      getChatImageUrl: { kind: 'roles', roles: ['seeker', 'owner'] },
      createChatImageUpload: { kind: 'roles', roles: ['seeker', 'owner'] },
      sendMatchMessage: { kind: 'roles', roles: ['seeker', 'owner'] },
      // Moderación: solo el admin (RF-18, RF-93)
      adminListHomes: { kind: 'roles', roles: ['admin'], checkRevoked: true },
      adminModerateHome: { kind: 'roles', roles: ['admin'], checkRevoked: true },
      // Suspensión de usuarios: solo el admin (RF-90, RF-93)
      adminSetUserSuspension: { kind: 'roles', roles: ['admin'], checkRevoked: true },
      // Denuncias y bloqueos (RF-63): owner y seeker; la cola y su resolución, solo el admin
      createReport: { kind: 'roles', roles: ['seeker', 'owner'] },
      blockUser: { kind: 'roles', roles: ['seeker', 'owner'] },
      adminListReports: { kind: 'roles', roles: ['admin'], checkRevoked: true },
      adminResolveReport: { kind: 'roles', roles: ['admin'], checkRevoked: true },
      adminListUsers: { kind: 'roles', roles: ['admin'], checkRevoked: true },
      adminGetMetrics: { kind: 'roles', roles: ['admin'], checkRevoked: true },
      adminListAuditLog: { kind: 'roles', roles: ['admin'], checkRevoked: true },
      adminListWaitlist: { kind: 'roles', roles: ['admin'], checkRevoked: true },
    });
  });
});

describe('decide con el email sin verificar', () => {
  const access = { kind: 'roles', roles: ['owner'], verifiedEmail: true } as const;

  it('Scenario: Me gusta sin email verificado - deniega con 403 y EMAIL_NOT_VERIFIED', () => {
    expect(decide(access, 'owner', false, false)).toEqual({
      allowed: false,
      status: 403,
      code: 'EMAIL_NOT_VERIFIED',
    });
  });

  it('Scenario: Con el email verificado - admite al rol', () => {
    expect(decide(access, 'owner', false, true)).toEqual({ allowed: true });
  });

  it('una operación sin la bandera no exige el email verificado', () => {
    expect(decide({ kind: 'roles', roles: ['owner'] }, 'owner', false, false)).toEqual({
      allowed: true,
    });
    expect(decide({ kind: 'authenticated' }, 'unregistered', false, false)).toEqual({
      allowed: true,
    });
  });

  it('el rol se comprueba antes que el email: un rol no admitido recibe su denegación habitual', () => {
    expect(decide(access, 'seeker', false, false)).toEqual({ allowed: false, status: 403 });
    expect(decide({ ...access, denyStatus: 404 }, 'unregistered', false, false)).toEqual({
      allowed: false,
      status: 404,
    });
  });

  it('una cuenta suspendida y sin verificar recibe ACCOUNT_SUSPENDED', () => {
    expect(decide(access, 'owner', true, false)).toEqual({
      allowed: false,
      status: 403,
      code: 'ACCOUNT_SUSPENDED',
    });
  });

  it('una operación pública no exige el email', () => {
    expect(decide({ kind: 'public' }, 'unregistered', false, false)).toEqual({ allowed: true });
  });

  it('en la política real solo submitHome y likeHome exigen el email verificado', () => {
    const requiring = Object.entries(realPolicy)
      .filter(([, rule]) => rule.kind !== 'public' && rule.verifiedEmail === true)
      .map(([operationId]) => operationId);

    expect(requiring.sort()).toEqual(['likeHome', 'submitHome']);
  });

  it('en la política real comprueban la revocación las operaciones admin*, exportMyData y deleteMe', () => {
    const checking = Object.entries(realPolicy)
      .filter(([, rule]) => rule.kind !== 'public' && rule.checkRevoked === true)
      .map(([operationId]) => operationId);
    const expected = Object.keys(realPolicy).filter(
      (operationId) =>
        operationId.startsWith('admin') ||
        operationId === 'exportMyData' ||
        operationId === 'deleteMe',
    );

    expect(checking.sort()).toEqual(expected.sort());
  });
});

describe('autorización centralizada', () => {
  it('Scenario: Operación sin regla - un usuario autenticado recibe 403 y no se ejecuta', async () => {
    const { app } = setup('admin');

    const response = await get(app, '/ghost', 'admin');

    expect(response.statusCode).toBe(403);
    expect(response.headers['content-type']).toContain('application/problem+json');
  });

  it('Scenario: Operación sin regla - una ruta sin operationId también se deniega', async () => {
    const { app } = setup('admin');

    const response = await get(app, '/nameless', 'admin');

    expect(response.statusCode).toBe(403);
  });

  it('una operación sin regla pide antes la autenticación: sin token es 401, no 403', async () => {
    const { app } = setup('anon');

    const response = await get(app, '/ghost', 'anon');

    expect(response.statusCode).toBe(401);
  });

  it('Scenario: Endpoint de administración sin el rol - seeker y owner reciben 403 Problem con correlationId y queda registrado', async () => {
    for (const role of ['seeker', 'owner'] as const) {
      const { app, logs } = setup(role);

      const response = await app.inject({
        method: 'GET',
        url: '/admin/homes',
        headers: { authorization: 'Bearer token-de-prueba', 'x-correlation-id': `corr-${role}` },
      });

      expect(response.statusCode).toBe(403);
      expect(response.json()).toMatchObject({
        type: 'https://changehouse.app/problems/forbidden',
        status: 403,
        correlationId: `corr-${role}`,
      });
      expect(Object.keys(response.json<object>()).sort()).toEqual([
        'correlationId',
        'status',
        'title',
        'type',
      ]);
      expect(logs.parsed().find((entry) => entry['event'] === 'auth.forbidden')).toMatchObject({
        level: 40,
        correlationId: `corr-${role}`,
        userId: 'user-1',
        operationId: 'adminListHomes',
      });
    }
  });

  it('el admin accede a la administración', async () => {
    const { app } = setup('admin');

    expect((await get(app, '/admin/homes', 'admin')).statusCode).toBe(200);
  });

  it('quien no está dado de alta solo puede usar las operaciones para cualquier autenticado', async () => {
    const { app } = setup('unregistered');

    expect((await get(app, '/anyone', 'unregistered')).statusCode).toBe(200);
    expect((await get(app, '/admin/homes', 'unregistered')).statusCode).toBe(403);
  });

  it('las operaciones sobre la propia cuenta responden 404 a quien aún no tiene cuenta, sin distinguirse de una ruta inexistente', async () => {
    const { app } = setup('unregistered');

    const denied = await get(app, '/me', 'unregistered');
    const missing = await get(app, '/no-existe', 'unregistered');

    expect(denied.statusCode).toBe(404);
    expect({ ...denied.json<object>(), correlationId: '' }).toEqual({
      ...missing.json<object>(),
      correlationId: '',
    });
  });

  it('cualquier rol con cuenta accede a la operación sobre la propia cuenta', async () => {
    for (const role of ['seeker', 'owner', 'agency', 'admin'] as const) {
      const { app } = setup(role);

      expect((await get(app, '/me', role)).statusCode).toBe(200);
    }
  });

  it('el identificador del usuario se registra en el 404 de denegación, sin datos personales', async () => {
    const { app, logs } = setup('unregistered');

    await get(app, '/me', 'unregistered');

    const entry = logs.parsed().find((line) => line['event'] === 'auth.not-found');
    expect(entry).toMatchObject({ level: 30, operationId: 'selfRead' });
    expect(logs.text()).not.toContain('ana@example.com');
  });
});

describe('cuenta suspendida en el punto central de autorización', () => {
  function suspendedApp(role: Role = 'owner') {
    const logs = captureLogs();
    const app = buildApp({
      logger: logs.options,
      security: {
        authenticate: () => Promise.resolve(principalOf(role, 'user-9', true)),
        policy: {
          ...testPolicy,
          selfRead: { kind: 'roles', roles: ['seeker', 'owner'], allowSuspended: true },
          ownerAction: { kind: 'roles', roles: ['owner'] },
        },
      },
    });
    const executed: string[] = [];
    app.get('/me', { config: { operationId: 'selfRead' } }, () => ({ ok: true }));
    app.post('/likes', { config: { operationId: 'ownerAction' } }, () => {
      executed.push('ownerAction');
      return { ok: true };
    });
    app.get('/anyone', { config: { operationId: 'anyone' } }, () => ({ ok: true }));
    app.get('/door', { config: { operationId: 'openDoor' } }, () => ({ ok: true }));
    opened.push(app);
    return { app, logs, executed };
  }

  it('Scenario: Usuario suspendido usa la app - una operación responde 403 Problem con ACCOUNT_SUSPENDED y no se ejecuta', async () => {
    const { app, logs, executed } = suspendedApp();

    const response = await app.inject({
      method: 'POST',
      url: '/likes',
      headers: { authorization: 'Bearer token-de-prueba', 'x-correlation-id': 'corr-susp' },
    });

    expect(response.statusCode).toBe(403);
    expect(response.headers['content-type']).toContain('application/problem+json');
    expect(response.json()).toEqual({
      type: 'https://changehouse.app/problems/forbidden',
      title: 'Acceso denegado',
      status: 403,
      code: 'ACCOUNT_SUSPENDED',
      correlationId: 'corr-susp',
    });
    expect(executed).toEqual([]);
    expect(logs.parsed().find((entry) => entry['event'] === 'auth.suspended')).toMatchObject({
      level: 40,
      userId: 'user-9',
      operationId: 'ownerAction',
    });
  });

  it('Scenario: Usuario suspendido usa la app - la consulta de su cuenta sí responde', async () => {
    const { app } = suspendedApp();

    expect((await get(app, '/me', 'owner')).statusCode).toBe(200);
  });

  it('las operaciones para cualquier autenticado también se deniegan; las públicas no', async () => {
    const { app } = suspendedApp('seeker');

    const anyone = await get(app, '/anyone', 'seeker');
    const door = await get(app, '/door', 'seeker');

    expect(anyone.statusCode).toBe(403);
    expect(anyone.json()).toMatchObject({ code: 'ACCOUNT_SUSPENDED' });
    expect(door.statusCode).toBe(200);
  });

  it('una denegación por rol sin suspensión no lleva código', async () => {
    const { app } = setup('seeker');

    const response = await get(app, '/admin/homes', 'seeker');

    expect(response.statusCode).toBe(403);
    expect(response.json<object>()).not.toHaveProperty('code');
  });
});
