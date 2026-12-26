import type {
  HomeFeatures,
  HomeRegime,
  HomeStatus,
  HomeType,
  LocationVisibility,
} from '@changehouse/shared';

import type { GeoPoint, Home } from '../../domain/home/home.js';
import type { HomePhoto } from '../../domain/home/photo.js';

/** `Photo` del contrato: solo las fotos procesadas llegan a una vista. */
export interface PhotoView {
  id: string;
  url: string;
  position: number;
}

/** `PhotoUpload` del contrato: dónde subir el original y hasta cuándo vale la URL. */
export interface PhotoUploadView {
  photoId: string;
  uploadUrl: string;
  expiresAt: string;
}

/**
 * Forma pública de una vivienda (`HomePublic` en `docs/api/openapi.yaml`): sin dirección postal,
 * sin estado y sin datos del propietario. Los campos que aún no se han rellenado van a `null` (borrador).
 */
export interface HomePublicView {
  id: string;
  type: HomeType;
  regime: HomeRegime;
  usefulM2: number | null;
  builtM2: number | null;
  bedrooms: number | null;
  bathrooms: number | null;
  floor: string | null;
  hasLift: boolean | null;
  garage: boolean | null;
  storageRoom: boolean | null;
  features: HomeFeatures;
  energyRating: string | null;
  yearBuilt: number | null;
  valueMinCents: number | null;
  valueMaxCents: number | null;
  /** Tope legal del valor de una vivienda protegida, si se conoce: lo muestra su aviso (RN-06). */
  vppMaxLegalPriceCents: number | null;
  location: {
    visibility: LocationVisibility;
    /** El punto exacto solo si el propietario lo eligió; si no, el centro del barrio o zona. */
    point: GeoPoint;
    areaName: string;
    /** `null` si el servicio de direcciones no lo dio. */
    municipality: string | null;
    /** Código INE de la provincia, o `null` si no se conoce. */
    provinceCode: string | null;
  };
  photos: PhotoView[];
}

/** La ficha de una vivienda ajena (`HomePublicDetail`): su forma pública y cómo se llama su dueño. */
export interface HomePublicDetailView extends HomePublicView {
  /** El nombre visible del propietario: el único dato suyo que sale antes de un match (RN-08). */
  ownerName: string;
}

/** Ficha completa (`Home`): la ve su propietario. */
export interface HomeView extends HomePublicView {
  status: HomeStatus;
  isPrimaryResidence: boolean | null;
  mortgageOutstandingCents: number | null;
  vppQualificationDate: string | null;
  vppProtectionEnd: string | null;
  address: string;
  moderationNote: string | null;
  createdAt: string;
}

/** Los datos de una vivienda con los que se construye su forma pública: nunca la dirección ni el dueño. */
export type PublicHome = Pick<
  Home,
  | 'id'
  | 'type'
  | 'regime'
  | 'usefulM2'
  | 'builtM2'
  | 'bedrooms'
  | 'bathrooms'
  | 'floor'
  | 'hasLift'
  | 'garage'
  | 'storageRoom'
  | 'features'
  | 'energyRating'
  | 'yearBuilt'
  | 'valueMinCents'
  | 'valueMaxCents'
  | 'vppMaxLegalPriceCents'
  | 'locationVisibility'
  | 'location'
>;

/** Construida campo a campo, sin propagar la entidad: lo que no se nombra aquí no sale de la API. */
export function toHomePublicView(home: PublicHome, photos: readonly PhotoView[]): HomePublicView {
  const exact = home.locationVisibility === 'exact';
  return {
    id: home.id,
    type: home.type,
    regime: home.regime,
    usefulM2: home.usefulM2,
    builtM2: home.builtM2,
    bedrooms: home.bedrooms,
    bathrooms: home.bathrooms,
    floor: home.floor,
    hasLift: home.hasLift,
    garage: home.garage,
    storageRoom: home.storageRoom,
    features: home.features,
    energyRating: home.energyRating,
    yearBuilt: home.yearBuilt,
    valueMinCents: home.valueMinCents,
    valueMaxCents: home.valueMaxCents,
    vppMaxLegalPriceCents: home.vppMaxLegalPriceCents,
    location: {
      visibility: home.locationVisibility,
      point: exact ? home.location.exact : home.location.areaCenter,
      areaName: home.location.areaName,
      municipality: home.location.municipality ?? null,
      provinceCode: home.location.provinceCode ?? null,
    },
    photos: [...photos],
  };
}

export function toHomeView(home: Home, photos: readonly PhotoView[]): HomeView {
  return {
    ...toHomePublicView(home, photos),
    status: home.status,
    isPrimaryResidence: home.isPrimaryResidence,
    mortgageOutstandingCents: home.mortgageOutstandingCents,
    vppQualificationDate: home.vppQualificationDate,
    vppProtectionEnd: home.vppProtectionEnd,
    address: home.address,
    moderationNote: home.moderationNote,
    createdAt: home.createdAt.toISOString(),
  };
}

/**
 * Ficha completa para la administración: la del propietario, pero sin la dirección postal exacta
 * (el admin no la necesita para moderar y no se descifra fuera de su propietario). En `address`
 * va el barrio o zona.
 */
export function toAdminHomeView(home: Home, photos: readonly PhotoView[]): HomeView {
  return { ...toHomeView(home, photos), address: home.location.areaName };
}

/** Las fotos listas de una vivienda como las ve el cliente; `publicUrl` resuelve su dirección pública. */
export function toPhotoViews(
  photos: readonly HomePhoto[],
  publicUrl: (path: string) => string,
): PhotoView[] {
  return photos.flatMap((photo) =>
    photo.status === 'ready' && photo.position !== null
      ? [{ id: photo.id, url: publicUrl(photo.storagePath), position: photo.position }]
      : [],
  );
}
