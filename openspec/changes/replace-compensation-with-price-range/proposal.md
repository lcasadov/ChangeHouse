# Proposal

## Why

Al probar la búsqueda, el usuario no entendió los campos «Puedo pagar hasta»,
«Quiero recibir al menos» y «Punto de tu rango de valor», y pidió buscar «solo por
desde un precio hasta otro» y que, sin indicarlo, salgan todos. Los dos importes
son un filtro de precio que obliga a echar cuentas con el valor de la casa propia,
y además son obligatorios. El mínimo a recibir oculta las casas que valen casi lo
mismo, que son los cambios más fáciles. El punto del rango no hace nada cuando la
casa tiene un único valor, que es lo habitual.

## What Changes

- Las preferencias llevan **precio desde** y **precio hasta**, los dos opcionales.
  Vacío significa sin límite por ese lado.
- Desaparecen el máximo a pagar, el mínimo a recibir y el punto de referencia, en
  la app, el contrato, la API y la base de datos.
- Dos viviendas son compatibles en precio cuando el valor de cada una entra en el
  rango de precio del dueño de la otra. En una cadena de tres, cuenta el valor de
  la vivienda que recibe cada uno.
- El valor de una vivienda con mínimo y máximo es siempre su punto medio.
- La diferencia estimada («Tú pagas», «Tú recibes», «Cambio justo») se sigue
  viendo en cada tarjeta y en cada match.
- Quien no tiene vivienda publicada también filtra por precio.
- Las preferencias guardadas pasan a «todos los precios»: los importes antiguos no
  se convierten.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `search-preferences`: el rango de precio sustituye a la compensación y al punto.
- `discovery`: compatibilidad por precio en los dos sentidos.
- `matching`: aceptabilidad por precio en matches directos y cadenas.

## Impact

- `packages/shared`, `services/api` (dominio, casos de uso, persistencia),
  `db/migrations`, `docs/api/openapi.yaml`, `apps/mobile`, `scripts/seed-demo.mjs`.
- `README.md` (RF-32, RN-03), `docs/datamodel.md`, `docs/TESTING-STRATEGY.md`,
  `docs/backlog.md`, `docs/desarrollo-local.md`.
- El contrato de `SearchPreferences` cambia sin compatibilidad con el anterior; no
  hay ningún entorno publicado ni otro cliente que la app.

**Capacidad principal**: `search-preferences`

## Trazabilidad

| Nivel | Decisión | Motivo |
|---|---|---|
| Epic | existente #137 | Capacidad `search-preferences` |
| Feature | nuevo | Una por change |
| Story | nuevo | Una por requisito que cambia de comportamiento |
| Task | nuevo | Una por línea de `tasks.md` |

| Requirement | Decisión | Story Points | Prioridad |
|---|---|---|---|
| Búsqueda por zona y precio | nuevo | 5 | P1 |
| Viviendas compatibles en zona, características y precio | nuevo | 5 | P1 |

Los requisitos de `matching` y los demás de `discovery` y `search-preferences`
cambian solo por aplicar la misma regla y se cubren con las tareas de esas dos.

## Out of scope

- Cambiar la publicación de una vivienda a un valor único: sigue admitiendo mínimo
  y máximo.
- Buscar por provincia o comunidad autónoma: va en su propio change.
