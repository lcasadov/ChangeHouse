# Proposal

## Why

El usuario abrió «Explorar» sin haber buscado nada y no vio ninguna de las 160
viviendas: «deberían aparecerme todas las que haya, ¿no?». La app obliga a elegir una
zona y oculta las viviendas cuyo dueño no busca una como la suya. Con un ático de
900.000 € el resultado era cero en toda España. Además pidió «poder cambiar por una más
pequeña y que no sea ático. Se debe poder permutar por cualquiera».

## What Changes

- La **zona pasa a ser opcional**: sin zona, o sin preferencias guardadas, se busca en
  toda España. Desaparece el paso obligatorio del primer uso.
- El descubrimiento muestra **todas las viviendas que cumplen mi búsqueda**, aunque su
  dueño busque otra cosa. Primero van las que encajan en los dos sentidos.
- Las demás llevan el aviso «Tu casa no encaja con lo que busca su dueño».
- **Un «Me gusta» recíproco basta para el match**, directo o en cadena: la zona, el tipo,
  el tamaño y el precio son filtros de búsqueda y no lo impiden.
- Los datos de prueba tienen en cada comunidad dueños sin límite de precio.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `search-preferences`: la zona es opcional y no hay paso previo.
- `discovery`: todas las viviendas de mi búsqueda, con orden y aviso.
- `matching`: el precio deja de ser una condición del match.

## Impact

- **Contrato**: `DiscoveryCard.fitsOwnerSearch`; `discoverHomes` deja de responder 422 y
  guardar preferencias sin zona deja de responder `SEARCH_PREFERENCES_INCOMPLETE`.
- **Base de datos**: se elimina la restricción `search_preferences_has_zone`.
- **Reglas**: RN-02 y RN-03 y RF-40, RF-50 y RF-51 del README.
- **App**: «Explorar», tarjeta, detalle, fin de las tarjetas y preferencias.
- **Privacidad**: el aviso dice que no encaja, nunca qué busca el dueño ni su precio.

## Trazabilidad

| Nivel | Decisión | Detalle |
|---|---|---|
| Epic | existente #137 | Capacidad `search-preferences` |
| Feature | nuevo | Una por change |
| Story | nuevo | Una por requisito nuevo |
| Task | nuevo | Una por línea de `tasks.md` |

| Requirement | Decisión | Story Points | Prioridad |
|---|---|---|---|
| Aviso de vivienda que no encaja | nuevo | 5 | P1 |
| Búsqueda en toda España | nuevo | 5 | P1 |

## Out of scope

- Avisar a un dueño de que alguien fuera de su búsqueda le ha dado «Me gusta».
- Las viviendas protegidas siguen ocultas a quien no declara cumplir los requisitos (RN-06).
- El límite de 10 «Me gusta» al día no cambia.
