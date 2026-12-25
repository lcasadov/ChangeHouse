# Design

## Context

RN-03 comparaba la diferencia de valor entre dos viviendas con el máximo a pagar y
el mínimo a recibir de cada dueño, y valoraba cada vivienda en un punto de su rango
elegido por su dueño (`value_reference_pct`). La regla vive en
`domain/matching/compensation.ts` y en `domain/matching/cycle.ts`.

## Goals / Non-Goals

**Goals:** buscar por precio desde y hasta, opcionales; mantener la compatibilidad
en los dos sentidos y la diferencia visible.

**Non-Goals:** pedir un único valor al publicar una vivienda; búsqueda por provincia
o comunidad autónoma (change siguiente).

## Decisions

- **`minPriceCents` y `maxPriceCents`, omitidos si no hay límite.** En la base de
  datos son nulos. Un `0` o un valor muy alto como «sin límite» sería ambiguo.
- **Los límites se incluyen**: una casa de 300.000 € entra en «hasta 300.000 €».
- **Desde mayor que hasta** es un error de forma (400) señalado en `maxPriceCents`.
- **El precio que se compara es el punto medio del rango de valor** de la vivienda,
  el mismo con el que se calcula la diferencia: así la tarjeta y el filtro nunca se
  contradicen.
- **Una sola función de dominio** (`acceptsPrice`) para la búsqueda, el match directo
  y la cadena.
- **Sin vivienda publicada el precio también filtra**, ya que es una preferencia
  sobre lo que se ve y no una condición económica entre dos. Una vivienda sin valor
  declarado solo aparece si no se ha puesto precio.
- **La migración borra las tres columnas en el mismo paso.** `docs/datamodel.md`
  pide dos pasos cuando hay una versión anterior en marcha; no hay ningún entorno
  publicado. No se convierten los importes: dependían del valor de cada casa y unas
  preferencias por defecto pueden valer para varias.

## Risks / Trade-offs

- [Sin precio máximo salen casas que el usuario no puede compensar] → cada tarjeta
  dice cuánto pagaría.
- [Al pasar a «todos los precios» puede haber matches que antes no se formaban] →
  solo hay datos de prueba.

## Open Questions

No quedan preguntas abiertas.
