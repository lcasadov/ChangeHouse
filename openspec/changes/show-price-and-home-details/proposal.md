# Proposal

## Why

Al ver la tarjeta «Tú recibes 670.000 € · Adosado en Centro histórico», el usuario pidió:
«debe poner la provincia y municipio y se debe poder entrar a ver más cosas. Mapa de
Google, nombre del vendedor… No debe poner lo que yo recibo sino el precio. Lo que cada
uno recibe dependerá del acuerdo final».

Después añadió: «en la ficha interna puede poner más detalles de la casa. Si tiene garaje,
chimenea, qué tipo de calefacción, etc.».

## What Changes

- La tarjeta muestra **el precio de la vivienda** en lugar de «Tú pagas» o «Tú recibes».
- La tarjeta y la ficha dicen **municipio y provincia**, además del barrio.
- La tarjeta tiene un acceso visible, **«Ver ficha completa»**.
- La ficha añade **un mapa de Google** y **el nombre visible del propietario**.
- La ficha ordena **todos los datos de la casa** por apartados: edificio, interior,
  climatización y exterior.
- El alta de vivienda pregunta además por **chimenea, armarios empotrados y energía de la
  calefacción** (gas, electricidad, aerotermia, gasóleo o biomasa).
- La celebración, la lista y el detalle de un match muestran el precio de cada vivienda y
  dicen que la compensación se acuerda entre las partes, sin calcular importes.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `discovery`: precio, municipio y provincia en la tarjeta; ficha con mapa y propietario.
- `homes`: nuevas características; la forma pública incluye municipio y provincia, y la ficha, el nombre visible.
- `matching` y `matches`: precio de cada vivienda en lugar de la compensación estimada.
- `platform-security`: la app web puede incrustar el mapa de Google.

## Impact

- **Contrato**: `HomePublic.location.municipality` y `provinceCode`; `getHome` devuelve
  `ownerName` a quien no es el propietario; `HomeFeatures` añade `fireplace`,
  `builtInWardrobes` y `heatingEnergy`. Sin migración: las características van en `jsonb`.
- **App**: tarjeta, ficha, celebración, lista y detalle del match.
- **Seguridad**: `frame-src https://www.google.com` en la política de la app web.
- **Privacidad**: el nombre visible del propietario deja de estar reservado al match. Google
  recibe el punto público de la vivienda (el centro del barrio salvo que su dueño eligiera
  la ubicación exacta) y la conexión de quien abre la ficha.

## Trazabilidad

| Nivel | Decisión | Detalle |
|---|---|---|
| Epic | existente #150 | Capacidad `discovery` |
| Feature | nuevo | Una por change |
| Story | nuevo | Una por requisito nuevo |
| Task | nuevo | Una por línea de `tasks.md` |

| Requirement | Decisión | Story Points | Prioridad |
|---|---|---|---|
| Precio y lugar en cada tarjeta | nuevo | 5 | P1 |
| Ficha con mapa y propietario | nuevo | 5 | P1 |
| Características completas de la vivienda | nuevo | 5 | P1 |

## Out of scope

- Quitar la compensación de la API y de la base de datos: el match la sigue guardando.
- Negociar o registrar el importe acordado.
- Mostrar el teléfono, el email o la dirección postal antes del match.
