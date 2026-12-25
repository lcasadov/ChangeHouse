# Design

## Context

Una vivienda guarda su municipio (texto) y sus puntos, pero no su provincia. Las
preferencias guardan municipios normalizados y un punto con radio, y el
descubrimiento los compara en los dos sentidos.

## Goals / Non-Goals

**Goals:** buscar por comunidad, provincia o municipio; que la provincia cuente en los
dos sentidos; datos de prueba suficientes en cada comunidad.

**Non-Goals:** catálogo completo de municipios; mostrar la provincia en la ficha.

## Decisions

- **Se guardan provincias, no comunidades.** `provinces` lleva códigos INE de dos
  cifras. Una comunidad es el conjunto de sus provincias, así que no hacen falta dos
  conceptos en la base de datos; la app muestra «Cataluña» si están las cuatro.
- **Catálogo estático en `packages/shared`**: 17 comunidades, Ceuta y Melilla, y sus 52
  provincias. La API rechaza con 400 un código que no exista.
- **La provincia sale del código postal**, cuyas dos primeras cifras son el código INE.
  Con Google se lee el componente `postal_code`; con los lugares de prueba, la
  dirección. Si falta, la vivienda solo cuenta por municipio y por radio.
- **Zonas que se suman**, como hasta ahora: una vivienda entra si cumple cualquiera. Al
  elegir un municipio dentro del recorrido se quita su provincia, y al elegir una
  provincia se quitan sus municipios conocidos: así «bajar» acota y «subir» amplía.
- **En «Explorar» el recorrido se abre desde un chip**, para que la tarjeta siga cabiendo
  entera en pantalla. En el primer uso y en la hoja va dentro del selector de zona.
- **Migración**: columnas nuevas sin valor obligatorio. La dirección está cifrada y no se
  puede leer desde SQL, así que a las viviendas existentes se les pone la provincia por
  su municipio. Solo hay datos locales, todos en municipios de prueba.
- **Fotos de los datos de prueba**: se reutilizan las 144 ya descargadas en combinaciones
  nuevas, sin descargar más. Por eso las fotos se repiten entre viviendas.

## Risks / Trade-offs

- [Dos municipios con el mismo nombre en provincias distintas] → ya pasaba; se compara
  por nombre. Se resolverá con el catálogo de municipios del INE.
- [Una provincia entera devuelve muchas viviendas] → índice parcial por provincia y la
  misma paginación.

## Open Questions

No quedan preguntas abiertas.
