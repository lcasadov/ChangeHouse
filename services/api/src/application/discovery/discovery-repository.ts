import type { Home } from '../../domain/home/home.js';
import type { Money } from '../../domain/home/money.js';
import type { SearchPreferences } from '../../domain/search-preferences/search-preferences.js';
import type { PublicHome } from '../home/home-views.js';
import type { ModerationCursor } from '../moderation/cursor.js';

/** Posición en las tarjetas: si encaja, la fecha de publicación y el id que desempata (el cursor opaco). */
export interface DiscoveryPosition extends ModerationCursor {
  readonly fits: boolean;
}

/** Fase 1 del descubrimiento: lo que el almacén filtra con PostGIS antes de la economía. */
export interface CandidateQuery {
  /** Quien busca: sus viviendas nunca son candidatas. */
  readonly viewerId: string;
  /** Lo que busca: zona (provincias, municipios o punto con radio; sin ninguna, toda España) y filtros. */
  readonly preferences: SearchPreferences;
  /** Si el usuario declara cumplir los requisitos de acceso a VPP (RN-06). */
  readonly includeVpp: boolean;
  /**
   * Vivienda propia y publicada desde la que se busca: decide si encaja con lo que busca el dueño
   * de cada candidata, y excluye sus descartes y sus me gusta. En modo `seeker` (`null`) solo se
   * excluyen los descartes de su cuenta.
   */
  readonly origin: Home | null;
  /** Valor de la vivienda de `origin`, para compararlo con el precio que busca cada dueño. */
  readonly originValueCents: Money | null;
  /** Continúa tras esta posición (exclusiva). */
  readonly after: DiscoveryPosition | null;
  readonly limit: number;
}

/** Una vivienda candidata: las que encajan primero y, en cada grupo, de la más reciente a la más antigua. */
export interface DiscoveryCandidate {
  readonly home: PublicHome;
  readonly publishedAt: Date;
  /**
   * Si mi vivienda encaja con lo que busca su dueño en zona, filtros y precio (RN-02); `null` sin
   * vivienda propia (`origin`).
   */
  readonly fitsOwner: boolean | null;
}

/** Puerto de salida: la fase 1 del descubrimiento. */
export interface DiscoveryRepository {
  findCandidates(query: CandidateQuery): Promise<DiscoveryCandidate[]>;
}
