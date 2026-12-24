import type { Role } from '../../../domain/account/role.js';

/** Quién hace la petición para la política: un rol con cuenta, o una identidad aún sin alta. */
export type Actor = Role | 'unregistered';

/** Respuesta con la que se deniega: 403 si la existencia de la operación no es secreta; 404 si no se revela. */
export type DenyStatus = 403 | 404;

/** Requisitos opcionales de las operaciones con token. */
interface Requirements {
  /** La sesión no puede estar revocada: se consulta a Firebase Auth en cada petición (más lento). */
  checkRevoked?: true;
  /** El email de la identidad debe estar verificado; si no, 403 `EMAIL_NOT_VERIFIED`. */
  verifiedEmail?: true;
}

export type Access =
  /** Sin token (`visitor`). La única operación pública es `joinWaitlist`. */
  | { kind: 'public' }
  /** Cualquier identidad verificada, esté o no dada de alta. */
  | ({ kind: 'authenticated' } & Requirements)
  /**
   * Solo los roles listados; quien aún no tiene cuenta nunca figura en la lista. Una cuenta
   * suspendida se deniega salvo que la operación lo admita expresamente (`allowSuspended`).
   */
  | ({
      kind: 'roles';
      roles: readonly Role[];
      denyStatus?: DenyStatus;
      allowSuspended?: true;
    } & Requirements);

/** Reglas por `operationId` del contrato (`docs/api/openapi.yaml`). Lo que no figura se deniega. */
export type Policy = Readonly<Record<string, Access>>;

/** Código estable de la denegación a una cuenta suspendida (`docs/rbac-matrix.md` §6). */
export const ACCOUNT_SUSPENDED = 'ACCOUNT_SUSPENDED';

/** Código estable de la denegación por email sin verificar (`docs/rbac-matrix.md` §6). */
export const EMAIL_NOT_VERIFIED = 'EMAIL_NOT_VERIFIED';

export type Decision =
  | { allowed: true }
  | {
      allowed: false;
      status: DenyStatus;
      code?: typeof ACCOUNT_SUSPENDED | typeof EMAIL_NOT_VERIFIED;
    };

const ALL_ACCOUNT_ROLES: readonly Role[] = ['seeker', 'owner', 'agency', 'admin'];
const HOME_OWNER_ROLES: readonly Role[] = ['seeker', 'owner'];

/**
 * Política de autorización como datos (`docs/rbac-matrix.md` §5). Cada change que añade una
 * operación añade aquí su regla y sus filas en `test/authorization/rbac-matrix.json`.
 */
export const policy: Policy = {
  joinWaitlist: { kind: 'public' },
  // `self`: cualquier usuario autenticado, también sin alta previa (es lo que crea la cuenta)
  upsertMe: { kind: 'authenticated' },
  // `self`: sin cuenta no hay nada que consultar, y no se distingue de un recurso inexistente. Es
  // una de las dos operaciones que admite una cuenta suspendida (la app la usa para mostrar la
  // suspensión; las otras son `exportMyData` y `deleteMe`)
  getMe: { kind: 'roles', roles: ALL_ACCOUNT_ROLES, denyStatus: 404, allowSuspended: true },
  listMyConsents: { kind: 'roles', roles: ALL_ACCOUNT_ROLES, denyStatus: 404 },
  acceptConsent: { kind: 'roles', roles: ALL_ACCOUNT_ROLES, denyStatus: 404 },
  // Eliminar la cuenta (RF-05): solo owner y seeker, como el resto de la gestión de viviendas; la
  // exportación también la hace `agency`. Siempre sobre la cuenta propia (`self`). Admite una cuenta
  // suspendida: la persona conserva su derecho de supresión (las denuncias y la auditoría se conservan)
  deleteMe: { kind: 'roles', roles: HOME_OWNER_ROLES, allowSuspended: true, checkRevoked: true },
  // Admite una cuenta suspendida: la persona conserva el derecho a llevarse sus datos
  exportMyData: {
    kind: 'roles',
    roles: [...HOME_OWNER_ROLES, 'agency'],
    allowSuspended: true,
    checkRevoked: true,
  },
  registerDevice: { kind: 'roles', roles: ALL_ACCOUNT_ROLES, denyStatus: 404 },
  // Viviendas: `agency` y `admin` no publican ni gestionan viviendas propias (RC-19); la propiedad
  // de cada vivienda (`resourceOwner`) y su visibilidad las resuelve el caso de uso con un 404
  listMyHomes: { kind: 'roles', roles: HOME_OWNER_ROLES },
  createHome: { kind: 'roles', roles: HOME_OWNER_ROLES },
  updateHome: { kind: 'roles', roles: HOME_OWNER_ROLES },
  // Publicar exige el email verificado: sin él cualquiera podría publicar con un correo ajeno
  submitHome: { kind: 'roles', roles: HOME_OWNER_ROLES, verifiedEmail: true },
  // Pausar y reactivar: mismos roles que el resto de la vivienda; un seeker solo tiene borradores o
  // viviendas en revisión, y pausarlos es un conflicto de estado (409) que resuelve el caso de uso
  pauseHome: { kind: 'roles', roles: HOME_OWNER_ROLES },
  resumeHome: { kind: 'roles', roles: HOME_OWNER_ROLES },
  // Fotos: mismas reglas que la vivienda a la que pertenecen (la propiedad la resuelve el caso de uso)
  createHomePhotoUpload: { kind: 'roles', roles: HOME_OWNER_ROLES },
  completeHomePhotoUpload: { kind: 'roles', roles: HOME_OWNER_ROLES },
  deleteHomePhoto: { kind: 'roles', roles: HOME_OWNER_ROLES },
  // El admin consulta viviendas ajenas en su forma pública; la ficha para moderar sale de adminListHomes
  getHome: { kind: 'roles', roles: [...HOME_OWNER_ROLES, 'admin'] },
  // Preferencias de búsqueda (RF-30 a RF-33): mismos roles que las viviendas; el ámbito propio y la
  // propiedad de la vivienda (`resourceOwner`) los resuelve el caso de uso con un 404
  getMySearchPreferences: { kind: 'roles', roles: HOME_OWNER_ROLES },
  putMySearchPreferences: { kind: 'roles', roles: HOME_OWNER_ROLES },
  getHomeSearchPreferences: { kind: 'roles', roles: HOME_OWNER_ROLES },
  putHomeSearchPreferences: { kind: 'roles', roles: HOME_OWNER_ROLES },
  deleteHomeSearchPreferences: { kind: 'roles', roles: HOME_OWNER_ROLES },
  // Descubrimiento (RF-40): owner y seeker; la vivienda desde la que se busca (propia y publicada)
  // la resuelve el caso de uso con un 404
  discoverHomes: { kind: 'roles', roles: HOME_OWNER_ROLES },
  // Decisiones (RF-41, RF-44, RF-45): el me gusta exige una vivienda publicada propia (RN-01), es decir,
  // el rol `owner`; descartar y deshacer también las puede hacer un `seeker` desde su cuenta. La
  // propiedad de `fromHomeId` y del destino las resuelve el caso de uso con un 404
  // Dar me gusta inicia un match: exige el email verificado, como publicar
  likeHome: { kind: 'roles', roles: ['owner'], verifiedEmail: true },
  dismissHome: { kind: 'roles', roles: HOME_OWNER_ROLES },
  undoLastAction: { kind: 'roles', roles: HOME_OWNER_ROLES },
  // Matches (RF-50): los propios. También un `seeker`, que puede tenerlos si pausó su vivienda; sin
  // matches ve la lista vacía. Que solo vea los suyos lo resuelve el caso de uso
  listMyMatches: { kind: 'roles', roles: HOME_OWNER_ROLES },
  // Detalle, confirmación, retirada y teléfono (RF-53, RF-54): el detalle también lo consulta el admin
  // (sin teléfonos ni direcciones exactas); el resto son de participantes. La pertenencia al match
  // (`participant`) la resuelve el caso de uso con un 404, sin revelar que existe
  getMatch: { kind: 'roles', roles: [...HOME_OWNER_ROLES, 'admin'] },
  confirmMatch: { kind: 'roles', roles: HOME_OWNER_ROLES },
  withdrawFromMatch: { kind: 'roles', roles: HOME_OWNER_ROLES },
  setPhoneSharing: { kind: 'roles', roles: HOME_OWNER_ROLES },
  // Chat (RF-52, RF-60): solo participantes; el admin no escribe. La pertenencia (`participant`) y el
  // estado del match los resuelve el caso de uso (404 / 409)
  getChatImageUrl: { kind: 'roles', roles: HOME_OWNER_ROLES },
  createChatImageUpload: { kind: 'roles', roles: HOME_OWNER_ROLES },
  sendMatchMessage: { kind: 'roles', roles: HOME_OWNER_ROLES },
  // Moderación (RF-18, RF-93): solo el admin; la decisión queda auditada
  adminListHomes: { kind: 'roles', roles: ['admin'], checkRevoked: true },
  adminModerateHome: { kind: 'roles', roles: ['admin'], checkRevoked: true },
  // Suspensión de usuarios (RF-90, RF-93): solo el admin; la decisión queda auditada
  adminSetUserSuspension: { kind: 'roles', roles: ['admin'], checkRevoked: true },
  // Denuncias y bloqueos (RF-63): owner y seeker; la cola de denuncias y su resolución, solo el admin
  createReport: { kind: 'roles', roles: HOME_OWNER_ROLES },
  blockUser: { kind: 'roles', roles: HOME_OWNER_ROLES },
  adminListReports: { kind: 'roles', roles: ['admin'], checkRevoked: true },
  adminResolveReport: { kind: 'roles', roles: ['admin'], checkRevoked: true },
  // Panel de administración (RF-90, RF-91, RF-93, RF-101): consultas de solo lectura, solo el admin.
  // Todas las operaciones `admin*` comprueban la revocación de la sesión (`checkRevoked`)
  adminListUsers: { kind: 'roles', roles: ['admin'], checkRevoked: true },
  adminGetMetrics: { kind: 'roles', roles: ['admin'], checkRevoked: true },
  adminListAuditLog: { kind: 'roles', roles: ['admin'], checkRevoked: true },
  adminListWaitlist: { kind: 'roles', roles: ['admin'], checkRevoked: true },
};

/**
 * Único punto de decisión: ¿puede este actor invocar una operación con este acceso? Una cuenta
 * suspendida solo pasa por las operaciones públicas y por las que la admiten expresamente. El orden
 * de las comprobaciones es: suspensión, rol y email verificado.
 */
export function decide(
  access: Access,
  actor: Actor,
  suspended = false,
  emailVerified = true,
): Decision {
  if (access.kind === 'public') return { allowed: true };
  const admitsSuspended = access.kind === 'roles' && access.allowSuspended === true;
  if (suspended && !admitsSuspended) {
    return { allowed: false, status: 403, code: ACCOUNT_SUSPENDED };
  }
  if (access.kind === 'roles' && (actor === 'unregistered' || !access.roles.includes(actor))) {
    return { allowed: false, status: access.denyStatus ?? 403 };
  }
  if (access.verifiedEmail === true && !emailVerified) {
    return { allowed: false, status: 403, code: EMAIL_NOT_VERIFIED };
  }
  return { allowed: true };
}
