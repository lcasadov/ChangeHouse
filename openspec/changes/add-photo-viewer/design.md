# Design

## Context

`DetailGallery` pinta las fotos en una tira horizontal con `contentFit="cover"`. La usan la
ficha y el detalle del match.

## Goals / Non-Goals

- **Goal**: ver todas las fotos enteras, con ratón, dedo, teclado y lector de pantalla.
- **Non-Goal**: ampliar con los dedos.

## Decisions

1. **Visor propio sobre `Modal`**, sin dependencia nueva: ya da cierre con Escape o el botón
   atrás y retiene el foco.
2. **`ScrollView` paginado**: el gesto es el nativo. Los botones y el teclado saltan sin
   animación, así la posición no pasa por fotos intermedias.
3. **Siempre oscuro**, con los tokens del tema oscuro: la foto destaca igual en los dos temas.
4. **Solo se cargan la foto actual y sus vecinas**: una vivienda puede tener 20.
5. **Cada foto es un botón** («Ver en grande la foto 2 de 4…») con foco visible, y «Ver las N
   fotos» abre la primera. Dentro sigue la imagen con su texto alternativo.

## Risks / Trade-offs

- [Las fotos se guardan reducidas y en una pantalla grande no llenan todo] → se centran sin
  recortar.

## Migration Plan

No hay migración.

## Open Questions

Ninguna.
