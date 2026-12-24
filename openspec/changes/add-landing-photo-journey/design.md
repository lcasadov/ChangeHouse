# Design

## Context

Motivación en `proposal.md`. Lo que condiciona la solución:

- La portada actual es `Hero.astro` con `src/lib/hero-video.ts`. La cobertura se
  mide sobre `src/lib/**`, no sobre los `.astro`.
- La CSP de la web solo admite scripts, imágenes y conexiones del propio sitio, y
  Astro no incrusta scripts.
- El prototipo aprobado (`C:\tmp\changehouse-portada`, copia de
  https://claude.ai/artifact/4GMZqiLVaBMbtFD8ax79ip) es un único fichero de
  WebGL2 sin bibliotecas. Funciona, pero no tiene pruebas, no permite detener el
  fuego, oculta sus textos a los lectores de pantalla y usa un velo cuyo
  contraste no está garantizado.

Medidas de las cinco fotos en WebP con calidad 72: 1.062 KB a 1920 px de ancho y
771 KB a 1600 px. El vídeo actual pesa unos 2.650 KB en cada formato.

## Goals / Non-Goals

**Goals**
- La misma experiencia del prototipo aprobado, con lógica probada y tokens.
- Una primera pantalla que no depende de JavaScript ni de WebGL.

**Non-Goals**
- Recorrer viviendas reales de usuarios, o calcular la profundidad de una foto
  cualquiera: aquí el relieve se dibuja a mano para estas cinco.
- Una biblioteca 3D o un editor de recorridos.
- Rehacer las imágenes dibujadas de «Cómo funciona», «Cadenas de tres» y la lista
  de espera. Se notará la diferencia de estilo; ver riesgos.

## Decisions

**1. WebGL2 propio, sin biblioteca.** Se reescribe el prototipo en TypeScript, en
`src/lib/journey/`, separando lo que se puede probar sin navegador:

| Módulo | Responsabilidad |
|---|---|
| `timeline.ts` | Paradas, avance según el desplazamiento, parada más cercana y visibilidad de cada texto |
| `camera.ts` | Encuadre de cada foto para un avance y una proporción de pantalla |
| `photos.ts` | Datos de las cinco fotos: relieve, cristales y chimenea |
| `relief.ts` | Malla de profundidad a partir de los polígonos |
| `renderer.ts` | Único módulo que toca WebGL: programa, texturas y dibujo |
| `fire-sound.ts` | Sonido del fuego, creado al pedirlo |
| `mode.ts` | Decide entre `relief`, `stills` y `single` según el entorno |
| `stills.ts` | Muestra la foto fija de cada parada |
| `quality.ts` | Baja la resolución del dibujo, o lo da por inviable, según lo que tarda cada fotograma |
| `shaders.ts`, `math.ts` | Sombreadores y operaciones comunes |
| `journey.ts` | Une todo con el DOM y devuelve la función que lo retira |

El programa se compila en segundo plano si el navegador sabe hacerlo; mientras
tanto se ve la foto fija, sin parar la página.

`renderer.ts` se prueba con un contexto WebGL falso (orden de llamadas, liberación
de recursos, error de compilación y pérdida de contexto); no se excluye de la
cobertura. *Descartado:* three.js, que añade más de 100 KB para una malla y un
sombreador; y un vídeo ligado al desplazamiento, que pesa más y salta en iOS.

**2. El HTML ya es la versión segura.** Astro genera la primera foto como `<img>`
con `srcset`, `fetchpriority="high"` y `alt=""`, y las seis paradas en una lista.
Sin JavaScript, CSS muestra solo la primera parada en una pantalla de alto. El
script pone `data-journey="relief|stills|single"` en la sección, y es ese
atributo el que activa la altura del recorrido, el escenario fijo
(`position: sticky`) y los controles. Así no hay botones que no respondan.

| Modo | Cuándo | Qué se ve |
|---|---|---|
| `relief` | Caso normal | Recorrido animado |
| `stills` | Movimiento reducido, sin WebGL2, dibujo por software, equipo demasiado lento, error o pérdida de contexto | Una foto fija por parada, sin transición |
| `single` | Ahorro de datos (hasta pulsar «Ver el recorrido») ventana de menos de 480 px de alto, o algún texto que no cabe | Primera foto y primera parada |

El modo se recalcula al cambiar la preferencia de movimiento o el tamaño de la
ventana. Un móvil en horizontal cae en `single`: es el precio de no cortar texto.
Si los textos caben se mide en la página, no se supone: en un móvil pequeño, el
aviso de cookies abierto deja la portada en `single`, con el texto por encima del
aviso, y al cerrarlo empieza el recorrido.

Dibujar por software (máquinas virtuales, escritorios remotos) satura el
procesador y deja la página sin responder. Se reconoce por
`failIfMajorPerformanceCaveat` y por el nombre del dibujante, porque Chromium
acepta SwiftShader aunque se le pida lo contrario. Si aun así cada fotograma tarda
más de 80 ms con la calidad mínima, también se pasa a `stills`.

**3. Altura del recorrido: 900 % de la ventana**, como el prototipo. Cinco tramos
con espacio para leer. El enlace «Saltar el recorrido» está siempre a la vista, y
«Cómo funciona» sigue en la primera parada. El escenario mide la ventana con la
barra del navegador plegada (`lvh`) y reserva abajo lo que ocupa desplegada, para
que en el móvil no quede una franja sin foto.

**4. Velo solo bajo el texto.** El velo uniforme apagaría unas fotos elegidas por
su luz. En su lugar:
- cada texto se apoya en una zona con `color.photoVeil` completo, que ya da al
  menos 4,5:1 sobre blanco puro, y se difumina a transparente **fuera** de la caja
  del texto;
- la cabecera y la barra de controles llevan su propia franja con el mismo velo.

La garantía no depende de la foto. Las E2E la comprueban de dos formas: la caja de
cada texto visible queda dentro de la zona de velo pleno (390 × 844, 1280 × 760 y
1440 × 900), y los píxeles que hay bajo el texto dan al menos 4,5:1 con una foto
blanca. El velo de los controles va detrás de los textos para no apagarlos.
*Descartado:* el degradado del prototipo, que en su borde baja de 4,5:1, y la
sombra de texto, que no cuenta para el contraste.

**5. Textos accesibles sin duplicarlos.** Las paradas que no tocan se ocultan con
`opacity`, no con `visibility`, para que el lector de pantalla las lea. El único
enlace en una parada oculta es el de la última: al recibir el foco, el recorrido
va a esa parada. En los extremos, «Acercar» y «Alejar» usan `aria-disabled` y no
`disabled`, para no perder el foco del teclado. Los enlaces de la portada
y de su cabecera saltan sin animación. El lienzo es `aria-hidden`. Los textos son los del prototipo; la
primera parada conserva los actuales.

**6. Control de movimiento.** El fuego y el agua se mueven solos más de cinco
segundos, así que WCAG 2.2.2 exige poder pararlos. El botón cambia de nombre
(«Detener el movimiento» / «Reanudar el movimiento»), sin `aria-pressed`, como
hacía el del vídeo. También para el balanceo con el ratón. El de sonido sigue el
mismo patrón («Oír el fuego» / «Silenciar el fuego»), y el fuego calla mientras el
modo `single` esconde ese botón.

**7. Carga y consumo.**
- Dos anchos WebP, 1600 y 1920 px. Todos los navegadores de `$BROWSER_MATRIX`
  admiten WebP.
- Las otras cuatro fotos se piden en paralelo tras el evento `load`; en `single`,
  no se piden. Mientras falta una, se mantiene la última disponible.
- La resolución del lienzo se limita a 2 megapíxeles y baja si el equipo va justo,
  como en el prototipo.
- El dibujo se detiene cuando la portada no está a la vista o la pestaña está
  oculta. El prototipo no lo hacía. Al pasar a fotos fijas por falta de
  capacidad, se liberan las texturas.
- El relieve se calcula en el navegador fila a fila, recorriendo cada polígono una
  vez por fila: unos 30 ms por foto, frente a los 200–700 ms de hacerlo punto a
  punto, que dejaban la página parada.

**8. Fotografías.** Se versionan solo los WebP, en `public/media/viaje/`. Los
prepara `scripts/media/journey.mjs` a partir de los originales, que no se
versionan; el script no descarga nada. `docs/desarrollo-local.md` recoge el origen
(licencia de Pexels, https://www.pexels.com/license/):

| Fichero | Página en Pexels |
|---|---|
| `salon` | 8134818 |
| `chimenea` | 8134753 |
| `jardin` | 8134849 |
| `enfrente` | 7587882 |
| `salon2` | 36710315 |

**9. Retirada del vídeo.** Se borran `hero-video.ts`, los tres ficheros
`hero.*`/`hero-poster.jpg`, la grabación en `scripts/media/generate.mjs` y la
opción `--sin-video`.

## Risks / Trade-offs

- [Rendimiento en móviles de gama media, no probado en un teléfono real] →
  resolución adaptable, dibujo solo a la vista y revisión en un móvil antes de
  integrar.
- [Fotos de 1920 px ampliadas al cruzar una ventana] → se ven más blandas durante
  la transición, en movimiento. Si molesta, se sube solo esa foto dentro del
  presupuesto.
- [Recorrido largo para quien ya decidió] → botón de lista de espera en la primera
  parada y enlace para saltar.
- [Las fotos muestran casas ajenas] → aviso «Imágenes de ejemplo» siempre visible;
  se sustituirán por viviendas propias cambiando los ficheros y su relieve.
- [Contraste de estilo con las secciones dibujadas] → aceptado aquí; cambiarlas es
  un trabajo posterior.
- [Las E2E dibujan por software y van lentas] → la mayoría recorre la portada en
  `stills`; las de la animación permiten el dibujo por software, van en serie y al
  final, y no miden fotogramas por segundo. Si antes falla otra E2E, no se
  ejecutan: se acepta, porque el job ya queda en rojo y se repite tras corregirlo.

## Migration Plan

Se publica con el despliegue normal de la web. Para volver atrás basta con
revertir la integración: no hay datos ni API.

## Open Questions

- Fluidez en un teléfono real y aspecto en iOS 16: pendiente de probar antes de
  integrar.
