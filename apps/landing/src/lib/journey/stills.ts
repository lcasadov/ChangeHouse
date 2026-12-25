import { PHOTO_IDS, photoAttributes, type PhotoId, STOP_PHOTOS } from './photos';

export interface Stills {
  /** Pide las fotos que faltan; avisa de cada una cuando se puede mostrar. */
  loadAll: () => void;
  /** Muestra la foto de una parada o, si no está disponible, la última anterior que sí lo esté. */
  show: (stop: number) => void;
  /** Fotos listas para mostrarse. */
  ready: () => Array<[PhotoId, HTMLImageElement]>;
}

/**
 * Fotos fijas de la portada. La primera ya viene en la página; las demás se añaden a su lado, así
 * el navegador elige el tamaño de todas con el mismo criterio.
 */
export function createStills(
  first: HTMLImageElement,
  decode: (image: HTMLImageElement) => Promise<void>,
  onReady: (photo: PhotoId, image: HTMLImageElement) => void,
): Stills {
  const available = new Map<PhotoId, HTMLImageElement>();
  let requested = false;
  let shown = first;

  const prepare = (photo: PhotoId, image: HTMLImageElement) => {
    decode(image).then(
      () => {
        available.set(photo, image);
        onReady(photo, image);
      },
      // Una foto que no carga no rompe el recorrido: se sigue viendo la anterior
      () => undefined,
    );
  };

  /** Copia la primera para heredar sus clases y sus atributos de imagen decorativa. */
  const add = (photo: PhotoId): HTMLImageElement => {
    const image = first.cloneNode() as HTMLImageElement;
    image.removeAttribute('data-shown');
    image.setAttribute('fetchpriority', 'low');
    const { src, srcset, sizes } = photoAttributes(photo);
    image.setAttribute('sizes', sizes);
    image.setAttribute('srcset', srcset);
    image.setAttribute('src', src);
    first.parentElement?.append(image);
    return image;
  };

  return {
    loadAll() {
      if (requested) return;
      requested = true;
      for (const photo of PHOTO_IDS) prepare(photo, photo === PHOTO_IDS[0] ? first : add(photo));
    },
    show(stop) {
      const photo = STOP_PHOTOS.slice(0, stop + 1).findLast((id) => available.has(id));
      const next = (photo && available.get(photo)) ?? first;
      if (next === shown) return;
      shown.removeAttribute('data-shown');
      next.setAttribute('data-shown', '');
      shown = next;
    },
    ready: () => [...available],
  };
}
