# Design

## Context

La base de datos ya guarda el municipio, el código de provincia y el nombre visible. La
tarjeta se abre al tocar su parte inferior, pero nada lo indica. La ubicación se dibuja con
un plano esquemático sin mapa.

## Goals / Non-Goals

- **Goal**: que la tarjeta diga cuánto vale la casa y dónde está.
- **Goal**: que se vea cómo entrar en la ficha y que la ficha ayude a decidir.
- **Non-Goal**: cambiar cómo se detectan los matches.

## Decisions

1. **El precio es el rango de valor declarado**: «850.000 € – 950.000 €», o un solo importe
   si coinciden. No se muestra el punto medio, que nadie ha declarado.
2. **La API envía `provinceCode` y la app pone el nombre** con la lista compartida.
3. **`ownerName` solo va en la ficha (`getHome`)**, no en las tarjetas: así no se reparten
   nombres en bloque. La ficha pinta la tarjeta cargada y completa el nombre al llegar.
4. **El mapa es el de Google incrustado, sin clave**, en la web. En el móvil se conserva el
   plano y se abre Google Maps con un enlace: incrustarlo exige una dependencia nueva y una
   clave. La dirección sin clave no es una API con garantías; si Google la retira, queda el
   enlace. Antes de publicar conviene pasar a Maps Embed API con una clave restringida.
5. **El mapa usa el punto público**, nunca otro. Con visibilidad por zona se acerca menos y
   se avisa de que no es la posición de la casa. El marco va aislado (`sandbox`) y sin
   enviar la dirección de la página (`referrerPolicy`).
6. **La API conserva la compensación**; la app deja de mostrarla. Se puede recuperar.
7. **Lo que no se sabe no se afirma.** Garaje, ascensor y trastero son sí o no. Las
   características solo guardan lo marcado, así que la ficha lista las que hay y no dice «sin
   chimenea» de una casa cuyo dueño no ha contestado.
8. **`heatingEnergy` no se admite con `heating: none`**: sería una contradicción.
9. **El anillo de foco solo sale con el teclado**: al pulsar con el ratón enmarcaba media foto.

## Risks / Trade-offs

- El nombre visible se ve antes del match. Lo ha pedido el propietario del producto; solo lo
  ven personas con sesión. La política de privacidad debe decirlo antes del lanzamiento.
- El mapa carga contenido de un tercero al abrir la ficha.

## Migration Plan

Sin cambios de datos.

## Open Questions

Ninguna.
