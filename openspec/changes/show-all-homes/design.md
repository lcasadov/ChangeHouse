# Design

## Context

El descubrimiento filtraba en dos fases: PostgreSQL (zona, filtros y compatibilidad
inversa) y dominio (precio en los dos sentidos). La paginación usa un cursor con la fecha
de publicación y el id.

## Goals / Non-Goals

- **Goal**: que nadie vea «Explorar» vacío por lo que buscan los demás.
- **Goal**: que dos personas que se gustan tengan match, valgan lo que valgan sus casas.
- **Non-Goal**: puntuar o recomendar viviendas más allá de «encaja» o «no encaja».

## Decisions

1. **La compatibilidad inversa ordena en lugar de filtrar.** La consulta calcula `fits`:
   el dueño busca en mi zona, con filtros que cumple mi vivienda y un precio en el que
   entra su valor de referencia. Un dueño sin preferencias o sin zona busca cualquiera.
   Todo se calcula en SQL porque el orden depende de ello. Alternativa descartada: dos
   consultas, primero las que encajan y luego el resto, que complica el cursor igual.
2. **El orden es `fits`, fecha e id**, los tres descendentes, y el cursor del
   descubrimiento lleva los tres. Un cursor antiguo responde 400; solo vive en memoria.
   El encaje se calcula en cada petición: si un dueño cambia lo que busca mientras alguien
   pagina, una vivienda puede repetirse (la app la descarta) u omitirse hasta la búsqueda
   siguiente. Se acepta: fijar el orden exigiría guardar el listado de cada persona.
3. **Mi precio sigue filtrando** en el dominio, igual para dueños y buscadores.
4. **`fitsOwnerSearch` es booleano o `null`** (`null` sin vivienda publicada). No dice qué
   parte no encaja: revelaría lo que busca el dueño.
5. **El match solo exige reciprocidad, publicación y valor.** Dar «Me gusta» es aceptar
   esa vivienda; cada participante confirma después. RN-03 pasa a ser un filtro de
   búsqueda. Se eliminan el precio y el motivo `incompatible` del ciclo.
6. **Sin preferencias guardadas se usan unas vacías**, sin escribirlas en la base de datos.

## Risks / Trade-offs

- Se pueden gastar «Me gusta» en viviendas con pocas opciones: lo mitigan el orden y el aviso.
- Buscar en toda España examina más filas: el presupuesto de 300 ms con 50.000 viviendas
  se comprueba también sin zona.

## Migration Plan

La migración elimina una restricción y no toca datos. Para volver atrás habría que borrar
antes las preferencias sin zona.

## Open Questions

Ninguna.
