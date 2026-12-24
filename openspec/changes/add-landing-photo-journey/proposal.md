# Proposal

## Why

La primera pantalla de la web pública muestra un vídeo de casas dibujadas. El
usuario pidió un diseño «único, interactivo» que atrape a quien llega, con
imágenes reales y no dibujos, y el 2026-12-24 aprobó un prototipo: un recorrido
por fotografías de dos casas que avanza al desplazar la página. Falta llevarlo a
la página principal con las garantías que ya exige la web: contraste,
accesibilidad, peso y seguridad.

## What Changes

- **Recorrido en la portada**, en lugar del vídeo de fondo:
  - Al desplazar la página, la cámara avanza por cinco fotografías con
    profundidad: tu salón con chimenea, el ventanal, el jardín, la casa de
    enfrente y su salón.
  - Seis paradas con un texto breve cada una. La primera conserva el titular, la
    frase y los botones actuales; la última lleva a la lista de espera.
  - Botones «Acercar» y «Alejar» para ir de parada en parada, y un enlace para
    saltar el recorrido.
  - El fuego y el agua se mueven. El sonido del fuego solo suena si se pide.
- **Alternativas al recorrido animado**:
  - Botón para detener el movimiento.
  - Fotos fijas por parada con «reducir movimiento» o sin aceleración gráfica.
  - Solo la primera foto con ahorro de datos, sin JavaScript o en ventanas muy
    bajas.
- **Velo solo bajo el texto**: sustituye en la portada al velo uniforme, para que
  las fotos se vean luminosas sin perder el 4,5:1 de contraste.
- **Fotografías reales** de Pexels, en dos tamaños, con su origen documentado y
  el aviso «Imágenes de ejemplo» a la vista.
- **Se retiran** el vídeo de fondo, su control, sus ficheros (5,3 MB) y la parte
  del generador que lo grababa.

Fuera de alcance: la carga de fotos con recorrido virtual en el alta de vivienda,
que irá en su propio change; las imágenes de las demás secciones de la web; y la
app.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `landing`: la primera pantalla pasa de un vídeo de fondo a un recorrido
  fotográfico ligado al desplazamiento, con sus alternativas, su control de
  movimiento y su presupuesto de peso.

## Impact

- `apps/landing`:
  - `Hero.astro` se sustituye por un componente del recorrido; cambia
    `index.astro`.
  - Módulo nuevo en `src/lib/journey/`; se elimina `src/lib/hero-video.ts`.
  - Textos en `src/i18n/es.ts`.
  - Recursos: `public/media/viaje/` nuevo; se borran `hero.webm`, `hero.mp4` y
    `hero-poster.jpg`.
  - Pruebas unitarias, de página y E2E.
- `scripts/media/`: se retira la grabación del vídeo y se añade la preparación de
  las fotos del recorrido.
- `docs/style-guide.md` y `docs/desarrollo-local.md`.
- Sin dependencias nuevas, sin cambios de API ni de datos. La CSP de
  `firebase.json` no cambia: todo se sirve desde el propio sitio.

**Capacidad principal**: `landing`

## Trazabilidad

| Nivel | Decisión | Motivo |
|---|---|---|
| Epic | existente #18 | Capacidad `landing` |
| Feature | existente #474 | Issue de este change, creado para dar nombre a la rama |
| Story | nuevo | Una por requisito añadido o modificado; las del vídeo (#404, #405) pertenecen a un change ya archivado |
| Task | nuevo | Una por línea de `tasks.md` |

| Requirement | Decisión | Story Points | Prioridad |
|---|---|---|---|
| Presentación de la propuesta de valor | nuevo | 3 | P1 |
| Recorrido fotográfico de la portada | nuevo | 8 | P1 |
| Navegación accesible del recorrido | nuevo | 3 | P1 |
| Control del movimiento y alternativas al recorrido | nuevo | 5 | P1 |
| Fotografías del recorrido | nuevo | 3 | P2 |

La retirada de «Vídeo de fondo del héroe» no lleva Story propia: la hace la tarea
que lo sustituye, en «Recorrido fotográfico de la portada».
