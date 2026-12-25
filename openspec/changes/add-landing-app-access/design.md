# Design

## Context

La cabecera (`Header.astro`) tiene dos enlaces: «Guías» y «Lista de espera». Sobre
la portada es blanca con velo y, en el móvil, cabe en una línea sin sitio libre.
La app web es otro sitio: `http://localhost:8081` en local y otro alojamiento al
publicar.

## Goals / Non-Goals

**Goals:** llegar a la bienvenida de la app con un clic desde cualquier página.

**Non-Goals:** alta o inicio de sesión dentro de la web; compartir la sesión entre
los dos sitios; cambiar la lista de espera o decidir cuándo se abre al público.

## Decisions

- **Un solo botón a la raíz de la app**, no dos a `/access`. La raíz ya enseña la
  bienvenida sin sesión y entra directamente con ella, y es la pantalla que pidió
  el usuario. Dos botones no caben en el móvil.
- **`PUBLIC_APP_URL`**, como `PUBLIC_API_URL`. La regla vive en `src/lib/app-url.ts`
  para poder medirla: devuelve la dirección configurada, la local en desarrollo o
  nada. Solo se aceptan direcciones `http` y `https`.
- **Enlace normal, en la misma pestaña**, para que «atrás» devuelva a la web.
- **En el móvil, sobre la portada, el acceso sustituye al enlace de la lista de
  espera**: el botón principal de la portada, justo debajo, lleva al mismo sitio.

## Risks / Trade-offs

- [Se publica sin configurar la variable] → el botón no aparece; nunca apunta a
  `localhost`.
- [La portada mide sus textos sobre el velo] → sus pruebas de navegador se
  ejecutan con el botón visible.
