import { PRIVACY_VERSION, TERMS_VERSION } from '@changehouse/shared';

import type { components } from '../api/schema';
import type { Me } from '../features/account/account-api';
import type { Home } from '../features/homes/homes-api';
import type { SearchPreferences } from '../features/search/search-preferences-api';
import { FakeAdminPanel } from './fake-admin-panel';
import { FakeDecisions } from './fake-decisions';
import { FakeDiscovery } from './fake-discovery';
import { FakeHomes } from './fake-homes';
import { FakeMatches, type Match } from './fake-matches';
import { FakeModeration } from './fake-moderation';
import { FakeReports } from './fake-reports';
import { FakeSearchPreferences } from './fake-search-preferences';
import { json, problem } from './http-responses';

type DiscoveryCard = components['schemas']['DiscoveryCard'];
export type AdminUser = components['schemas']['AdminUser'];

/** Un usuario tal como lo ve el admin; cada prueba cambia solo lo que le importa. */
export function adminUser(overrides: Partial<AdminUser> = {}): AdminUser {
  return {
    id: '0198f3a0-0000-7000-8000-0000000000b2',
    email: 'beto@example.com',
    displayName: 'Beto',
    roles: ['owner'],
    suspended: false,
    createdAt: '2026-10-01T09:00:00.000Z',
    ...overrides,
  };
}

const SUSPENSION_PATH = /^\/admin\/users\/([^/]+)\/suspension$/;

export interface RecordedRequest {
  method: string;
  path: string;
  authorization: string | null;
  /** La cadena de consulta (`?status=…`); ausente si la petición no lleva. */
  search?: string;
  /** La cabecera `Accept` si la petición la fija (p. ej. `text/csv`). */
  accept?: string;
  body: unknown;
}

export function me(overrides: Partial<Me> = {}): Me {
  return {
    id: '0198f3a0-0000-7000-8000-000000000001',
    email: 'ana@example.com',
    displayName: 'Ana',
    roles: ['seeker'],
    meetsVppRequirements: false,
    isOver65: false,
    hasPublishedHome: false,
    suspended: false,
    ...overrides,
  };
}

type UpsertBody = { displayName: string } & Record<string, unknown>;

/** Como la API: lo omitido no se toca y un municipio en blanco se borra. */
function profileChangesOf(body: UpsertBody): Partial<Me> {
  const changes: Partial<Me> = { displayName: body.displayName };
  if (typeof body['municipality'] === 'string') {
    changes.municipality = body['municipality'] === '' ? null : body['municipality'];
  }
  // Como la API: `null` borra el teléfono y omitirlo no lo toca
  if (typeof body['phone'] === 'string' || body['phone'] === null) changes.phone = body['phone'];
  if (typeof body['meetsVppRequirements'] === 'boolean') {
    changes.meetsVppRequirements = body['meetsVppRequirements'];
  }
  if (typeof body['isOver65'] === 'boolean') changes.isOver65 = body['isOver65'];
  return changes;
}

/** Una búsqueda ya guardada: Getafe, 30.000 € a pagar y nada que recibir; el punto medio del rango. */
export const DEFAULT_SEARCH_PREFERENCES: SearchPreferences = {
  municipalities: ['Getafe'],
  filters: {},
  maxToPayCents: 3_000_000,
  minToReceiveCents: 0,
  valueReferencePct: 50,
};

/** Lo que la API exige verificar en el email: publicar una vivienda y dar me gusta. */
const NEEDS_VERIFIED_EMAIL = /^(POST \/homes\/[^/]+\/submit|POST \/me\/likes)$/;

const SUSPENDED_ALLOWED: ReadonlySet<string> = new Set(['GET /me', 'GET /me/export', 'DELETE /me']);

export type Failure = 'network' | 'server' | 'legal-outdated' | 'unauthorized' | 'invalid';

/**
 * La API en la frontera HTTP: un `fetch` que responde como `docs/api/openapi.yaml` y recuerda
 * cada petición. Mantiene un único usuario: `registered` pasa a `true` tras un `PUT /me` válido.
 */
export class FakeBackend {
  readonly requests: RecordedRequest[] = [];
  registered: boolean;
  failNext: Failure | null = null;
  /** `false`: la API responde 403 `EMAIL_NOT_VERIFIED` al publicar y al dar me gusta. */
  emailVerified = true;
  /** La cuenta se ha eliminado con `DELETE /me`. */
  deleted = false;
  profile: Me;
  /** Las viviendas del usuario, con las reglas de la API. */
  readonly homes: FakeHomes;
  /** Las preferencias de búsqueda del usuario y las de cada vivienda. */
  readonly searchPreferences: FakeSearchPreferences;
  /** El descubrimiento de viviendas ajenas desde esas mismas viviendas y preferencias. */
  readonly discovery: FakeDiscovery;
  /** Los me gusta, descartes y deshacer desde esas viviendas sobre las que ofrece el descubrimiento. */
  readonly decisions: FakeDecisions;
  /** Los matches del usuario y los «Me gusta» que cierran uno. */
  readonly matches: FakeMatches;
  /** Las denuncias y los bloqueos, y la cola de denuncias del admin. */
  readonly reports = new FakeReports();
  /** La cola de moderación sobre esas mismas viviendas. */
  private readonly moderation: FakeModeration;
  /** Los usuarios que el admin puede suspender o reactivar, por id. */
  readonly users = new Map<string, AdminUser>();
  /** Métricas, auditoría y lista de espera del panel; los usuarios son `users`. */
  readonly adminPanel = new FakeAdminPanel(() => [...this.users.values()]);

  constructor({
    registered = false,
    profile = me(),
    homes = [],
    searchPreferences = DEFAULT_SEARCH_PREFERENCES,
    discoveryCards = [],
    matches = [],
    users = [],
  }: {
    registered?: boolean;
    profile?: Me;
    homes?: readonly Home[];
    /** Las preferencias ya guardadas del usuario; `null` si aún no las ha definido (primer uso). */
    searchPreferences?: SearchPreferences | null;
    /** Las viviendas ajenas que ofrece «Explorar»; por defecto, ninguna. */
    discoveryCards?: readonly DiscoveryCard[];
    /** Los matches que ya tiene el usuario; por defecto, ninguno. */
    matches?: readonly Match[];
    /** Los usuarios que un admin puede suspender o reactivar; por defecto, ninguno. */
    users?: readonly AdminUser[];
  } = {}) {
    this.registered = registered;
    for (const user of users) this.users.set(user.id, user);
    this.profile = profile;
    this.homes = new FakeHomes(homes);
    this.searchPreferences = new FakeSearchPreferences(this.homes, searchPreferences);
    this.moderation = new FakeModeration(this.homes);
    this.matches = new FakeMatches(matches, () => this.profile.roles, {
      profile: () => this.profile,
      ownHomes: () => this.homes.all(),
      otherHome: (homeId) => this.discovery.publicCard(homeId),
    });
    this.decisions = new FakeDecisions(
      () => this.profile.roles,
      () => this.homes.all(),
      (homeId) => this.discovery.offers(homeId),
      (fromHomeId, targetHomeId) => this.matches.formFor(fromHomeId, targetHomeId),
    );
    this.discovery = new FakeDiscovery(
      discoveryCards,
      () => this.homes.all(),
      () => this.searchPreferences.mine !== null || this.searchPreferences.byHome.size > 0,
      (viewer, cardId) => this.decisions.isDecided(viewer, cardId),
    );
  }

  private gate: Promise<void> | null = null;
  private discoveryGate: Promise<void> | null = null;

  /** Retiene la siguiente respuesta hasta llamar a la función devuelta (para probar «en curso»). */
  hold(): () => void {
    let release: () => void = () => undefined;
    this.gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    return release;
  }

  /** Retiene la siguiente consulta de descubrimiento hasta llamar a la función devuelta. */
  holdDiscovery(): () => void {
    let release: () => void = () => undefined;
    this.discoveryGate = new Promise<void>((resolve) => {
      release = resolve;
    });
    return release;
  }

  readonly fetch = async (input: Request): Promise<Response> => {
    const raw = await input.text();
    const { pathname: path, search } = new URL(input.url);
    this.requests.push({
      method: input.method,
      path,
      ...(search ? { search } : {}),
      ...(input.headers.get('accept') ? { accept: input.headers.get('accept') ?? '' } : {}),
      authorization: input.headers.get('authorization'),
      body: raw === '' ? undefined : (JSON.parse(raw) as unknown),
    });
    const gate = this.gate;
    this.gate = null;
    await gate;
    if (path === '/discover') {
      const discoveryGate = this.discoveryGate;
      this.discoveryGate = null;
      await discoveryGate;
    }
    return this.respond(
      input.method,
      path,
      new URLSearchParams(search),
      raw === '' ? undefined : (JSON.parse(raw) as unknown),
      input.headers.get('accept'),
    );
  };

  requestsTo(method: string, path: string): RecordedRequest[] {
    return this.requests.filter((request) => request.method === method && request.path === path);
  }

  private respond(
    method: string,
    path: string,
    search: URLSearchParams,
    body: unknown,
    accept: string | null,
  ): Response {
    const failure = this.failNext;
    if (failure) {
      this.failNext = null;
      return this.fail(failure);
    }
    // Como la API: una cuenta suspendida solo consulta su cuenta, exporta sus datos y la elimina
    if (this.profile.suspended && !SUSPENDED_ALLOWED.has(`${method} ${path}`)) {
      return problem(403, { code: 'ACCOUNT_SUSPENDED' });
    }
    if (!this.emailVerified && NEEDS_VERIFIED_EMAIL.test(`${method} ${path}`)) {
      return problem(403, { code: 'EMAIL_NOT_VERIFIED' });
    }
    if (path.startsWith('/admin/')) {
      if (!this.profile.roles.includes('admin')) return problem(403);
      const suspension = SUSPENSION_PATH.exec(path);
      if (suspension && method === 'PUT') {
        return this.setSuspension(suspension[1] ?? '', body as { suspended: boolean });
      }
      return (
        this.adminPanel.respond(path, method, search, accept) ??
        this.reports.respondAdmin(path, method, search, body) ??
        this.moderation.respond(path, method, search, body)
      );
    }
    if (path.endsWith('/search-preferences')) {
      return this.searchPreferences.respond(method, path, body);
    }
    return this.respondToUserResource(method, path, search, body);
  }

  /** Como la API: denunciar una vivienda la retira de Explorar. */
  private retireIfHomeReported(path: string, report: Response, body: unknown): void {
    if (path !== '/reports' || !report.ok) return;
    const { targetType, targetId } = body as { targetType: string; targetId: string };
    if (targetType === 'home') this.homes.retireReported(targetId);
  }

  /** Lo que ve una persona con sesión: decisiones, descubrimiento, matches, viviendas y su cuenta. */
  private respondToUserResource(
    method: string,
    path: string,
    search: URLSearchParams,
    body: unknown,
  ): Response {
    const report = this.reports.respond(method, path, body);
    if (report) {
      // Como la API: bloquear a alguien cierra los matches abiertos con esa persona
      if (path === '/me/blocked-users' && report.ok) {
        this.matches.closeOnBlock((body as { userId: string }).userId);
      }
      this.retireIfHomeReported(path, report, body);
      return report;
    }
    const decision = this.decisions.respond(method, path, search, body);
    if (decision) return decision;
    if (path === '/discover') return this.discovery.respond(search);
    if (path === '/matches') return this.matches.respond(search);
    if (path.startsWith('/matches/')) return this.matches.respondToMatch(method, path, body);
    if (method === 'GET') {
      const others = this.discovery.publicHome(path);
      if (others) return others;
    }
    if (path === '/me/homes' || path.startsWith('/homes')) {
      return this.homes.respond(method, path, body);
    }
    return this.respondToAccount(method, path, body);
  }

  private respondToAccount(method: string, path: string, body: unknown): Response {
    if (path === '/me/devices') return new Response(null, { status: 204 });
    if (path === '/me/export' && method === 'GET') return json(200, this.exportOf());
    if (path !== '/me') return problem(404);
    if (method === 'DELETE') return this.deleteAccount();
    if (method === 'GET') return this.registered ? json(200, this.profile) : problem(404);
    return this.upsert(body as UpsertBody);
  }

  /** `adminSetUserSuspension` con sus reglas: ni a uno mismo ni a otro admin. */
  private setSuspension(userId: string, body: { suspended: boolean }): Response {
    if (userId === this.profile.id) return problem(409, { code: 'CANNOT_SUSPEND_SELF' });
    const user = this.users.get(userId);
    if (!user) return problem(404);
    if (user.roles.includes('admin')) return problem(409, { code: 'CANNOT_SUSPEND_ADMIN' });
    const updated = { ...user, suspended: body.suspended };
    this.users.set(userId, updated);
    return json(200, updated);
  }

  private deleteAccount(): Response {
    this.deleted = true;
    return new Response(null, { status: 204 });
  }

  /** Lo que exporta la API: los datos de la cuenta y de sus viviendas, nada de otras personas. */
  private exportOf(): Record<string, unknown> {
    return { account: this.profile, homes: this.homes.all() };
  }

  private upsert(body: UpsertBody): Response {
    const legalOk =
      body['acceptedTermsVersion'] === TERMS_VERSION &&
      body['acceptedPrivacyVersion'] === PRIVACY_VERSION;
    if (!this.registered && !legalOk) return problem(422, { code: 'LEGAL_ACCEPTANCE_REQUIRED' });
    const created = !this.registered;
    this.registered = true;
    this.profile = { ...this.profile, ...profileChangesOf(body) };
    return json(created ? 201 : 200, this.profile);
  }

  private fail(failure: Failure): Response {
    if (failure === 'network') throw new TypeError('Failed to fetch');
    if (failure === 'unauthorized') return problem(401);
    if (failure === 'invalid') {
      return problem(400, { errors: [{ field: 'displayName', message: 'no válido' }] });
    }
    if (failure === 'legal-outdated') return problem(422, { code: 'LEGAL_ACCEPTANCE_REQUIRED' });
    return problem(500);
  }
}
