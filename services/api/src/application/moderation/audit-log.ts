/** Acciones que se auditan (`audit_log.action`). */
export type AuditAction =
  | 'home.approve'
  | 'home.reject'
  /** Una vivienda retirada a revisión por una denuncia; el actor es quien denuncia. */
  | 'home.report_retire'
  | 'match.withdraw'
  /** Un match cerrado por la suspensión de uno de sus participantes; el actor es el admin. */
  | 'match.close'
  /** Un match cerrado porque uno de sus participantes bloqueó a otro; el actor es quien bloqueó. */
  | 'match.block_close'
  | 'user.suspend'
  | 'user.reactivate'
  | 'user.delete'
  | 'report.resolve'
  | 'report.dismiss'
  /** Purga programada de retención (chat o lista de espera); sin actor: la hace el sistema. */
  | 'retention.purge'
  /** Lectura de datos personales por un admin; la entidad es la operación que se consultó. */
  | 'admin.read';

/** Operaciones de lectura que se auditan con `admin.read`: la entidad de la entrada es su `operationId`. */
export type AdminReadOperation =
  | 'adminListUsers'
  | 'adminListReports'
  | 'adminListHomes'
  | 'adminListWaitlist'
  | 'adminExportWaitlist'
  | 'getMatch';

export type AuditEntity =
  'home' | 'match' | 'user' | 'report' | 'chat' | 'waitlist' | AdminReadOperation;

/**
 * Deja constancia de que un admin leyó datos personales: operación, recurso (si es uno solo) y
 * cuántos elementos devolvió. Nunca filtros ni datos personales. Si falla, el error se propaga para
 * que la consulta no devuelva nada.
 */
export function recordAdminRead(
  audit: AuditLog,
  entry: {
    adminId: string;
    operation: AdminReadOperation;
    entityId: string | null;
    count: number;
    at: Date;
  },
): Promise<void> {
  return audit.record({
    actorId: entry.adminId,
    action: 'admin.read',
    entity: entry.operation,
    entityId: entry.entityId,
    detail: { count: entry.count },
    at: entry.at,
  });
}

/**
 * Una entrada del registro de auditoría: quién, qué, sobre qué y cuándo. Nunca lleva datos de la
 * decisión (como el motivo de un rechazo): esos viven en la entidad.
 */
export interface AuditEntry {
  /** `null` cuando la hace el sistema (la purga de retención). */
  actorId: string | null;
  action: AuditAction;
  entity: AuditEntity;
  /** `null` cuando la acción no recae en una sola entidad (la purga de un conjunto). */
  entityId: string | null;
  /** Recuentos de la acción (p. ej. cuántos chats se purgaron); nunca datos personales. */
  detail?: Readonly<Record<string, number>>;
  at: Date;
}

/** Puerto de salida: registro de auditoría de solo inserción. */
export interface AuditLog {
  record(entry: AuditEntry): Promise<void>;
}
