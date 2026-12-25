# Proposal

## Why

La primera pantalla de la web pública muestra un vídeo de casas dibujadas. El
usuario pidió un diseño «único, interactivo», con imágenes reales, y el
2026-12-24 aprobó un prototipo: un recorrido por fotografías de dos casas que
avanza al desplazar la página. Falta llevarlo a la página principal con las
garantías de la web: contraste, accesibilidad, peso y seguridad.

## What Changes

- **Recorrido en la portada**, en lugar del vídeo de fondo:
  - Cinco fotografías con profundidad: tu salón, el ventanal, el jardín, la casa
    de enfrente y su salón.
  - Seis paradas con un texto breve. La primera conserva el titular y los botones
    actuales; la última lleva a la lista de espera.
  - Botones «Acercar» y «Alejar», y un enlace para saltarlo.
  - Fuego y agua en movimiento. El sonido, solo si se pide.
- **Alternativas**: botón para detener el movimiento; fotos fijas con «reducir
  movimiento» o sin aceleración gráfica; solo la primera foto con ahorro de datos,
  sin JavaScript o en ventanas muy bajas.
- **Velo solo bajo el texto**, sin perder el 4,5:1 de contraste.
- **Fotografías reales** de Pexels, con su origen documentado y el aviso «Imágenes
  de ejemplo».
- **Se retiran** el vídeo, su control, sus ficheros (5,3 MB) y su grabación.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `landing`: la primera pantalla pasa de un vídeo de fondo a un recorrido
  fotográfico, con sus alternativas y su presupuesto de peso.

## Impact

- `apps/landing`: componente del recorrido, `src/lib/journey/`, textos, imágenes y
  pruebas.
- `scripts/media/`: preparación de las fotos en lugar de la grabación del vídeo.
- `docs/style-guide.md` y `docs/desarrollo-local.md`.
- Sin dependencias nuevas ni cambios de API, datos o CSP.

## Out of scope

- La carga de fotos con recorrido virtual en el alta de vivienda, que irá en su
  propio change.
- Las imágenes de las demás secciones de la web.
- La app.

## Trazabilidad

Epic #18 y Feature #474, existentes. Stories nuevas:

| Requirement | SP | Prioridad |
|---|---|---|
| Presentación de la propuesta de valor | 3 | P1 |
| Recorrido fotográfico de la portada | 8 | P1 |
| Navegación accesible del recorrido | 3 | P1 |
| Control del movimiento y alternativas al recorrido | 5 | P1 |
| Fotografías del recorrido | 3 | P2 |
