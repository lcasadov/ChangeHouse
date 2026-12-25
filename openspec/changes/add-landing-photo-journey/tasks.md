# Tasks

Feature: #474

## 1. Fotografías

- [x] T1 Escribir las pruebas de las fotografías del recorrido: existen los dos anchos de cada una en WebP, la primera pesa ≤ 150 KB y las cinco ≤ 1.300 KB a 1920 px y ≤ 900 KB a 1600 px; `journey.mjs` produce el ancho pedido. Comprobar que fallan. ref: Fotografías del recorrido · est: 2h · disc: qa
  - GIVEN los ficheros de `public/media/viaje/` WHEN se suman los de 1600 px THEN no superan 900 KB
- [x] D1 Implementar `scripts/media/journey.mjs`, generar y versionar los WebP, y documentar el origen y la licencia de cada foto en `docs/desarrollo-local.md`. Verificar que pasan las pruebas de T1. ref: Fotografías del recorrido · est: 2h · disc: devops
  - GIVEN la documentación WHEN se busca una foto del recorrido THEN consta su página de origen y su licencia

## 2. Lógica del recorrido

- [x] T2 Escribir las pruebas unitarias de `timeline`, `camera`, `relief`, `photos` y `mode`: paradas, avance acotado, visibilidad de textos, encuadre siempre dentro de la foto en vertical y en horizontal, profundidad entre 0,05 y 1, y modo según movimiento reducido, WebGL2, ahorro de datos y alto de ventana. Comprobar que fallan. ref: Recorrido fotográfico de la portada · est: 5h · disc: qa
  - GIVEN una ventana de 390 × 844 y cualquier avance WHEN se calcula el encuadre THEN nunca se ve más allá del borde de la foto
- [x] F1 Implementar `timeline`, `camera`, `relief`, `photos` y `mode` en `src/lib/journey/` a partir del prototipo, y verificar que pasan las pruebas de T2. ref: Recorrido fotográfico de la portada · est: 5h · disc: front
  - GIVEN ahorro de datos declarado WHEN se decide el modo THEN es `single`
- [x] T3 Escribir las pruebas de `renderer` con un contexto WebGL falso (orden de dibujo, fallo de compilación, pérdida de contexto y liberación de recursos) y de `fire-sound` (nada suena sin pedirlo; se apaga al alejarse, al ocultar la pestaña y al silenciar). Comprobar que fallan. ref: Control del movimiento y alternativas al recorrido · est: 3h · disc: qa
  - GIVEN un contexto que se pierde WHEN se avisa al recorrido THEN pasa a `stills`
- [x] F2 Implementar `renderer` y `fire-sound`, con límite de resolución y calidad adaptable, y verificar que pasan las pruebas de T3. ref: Control del movimiento y alternativas al recorrido · est: 5h · disc: front
  - GIVEN un sombreador que no compila WHEN se crea el dibujo THEN devuelve un fallo controlado y no una pantalla vacía

## 3. Portada

- [x] T4 Escribir las pruebas de la portada: unitarias de `journey.ts` (controles, foco en la última parada, carga tras `load`, foto que falla, parada fuera de la vista, retirada de escuchas), de página (un solo `h1`, seis textos en orden, primera foto prioritaria, textos desde `i18n`) y E2E de cada escenario del spec, con axe en los dos temas y el velo pleno bajo cada texto. Sustituyen a las pruebas del vídeo, cuyo requisito se retira. Comprobar que fallan. ref: Recorrido fotográfico de la portada · est: 8h · disc: qa
  - GIVEN la portada en 1280 × 760 WHEN se pulsa «Acercar» cinco veces THEN se pasa por las seis paradas en orden y «Acercar» queda deshabilitado
- [x] F3 Crear el componente de la portada con su HTML seguro sin JavaScript, el velo bajo el texto, la cabecera legible y los textos en `es.ts`, y usarlo en `index.astro`. Verificar que pasan las pruebas de T4 de la primera pantalla, del contraste y sin JavaScript. ref: Presentación de la propuesta de valor · est: 5h · disc: front
  - GIVEN JavaScript desactivado WHEN se abre la página THEN se ven la primera foto y los botones, y después «Cómo funciona»
- [x] F4 Implementar `journey.ts` con las paradas, «Acercar», «Alejar», «Saltar el recorrido» y la carga por orden, y verificar que pasan las pruebas de T4 del recorrido. ref: Navegación accesible del recorrido · est: 5h · disc: front
  - GIVEN el foco en el botón de la última parada WHEN llega con el teclado THEN el recorrido muestra esa parada
- [x] F5 Implementar el control de movimiento, el de sonido, «Ver el recorrido» con ahorro de datos y los cambios de modo en caliente, y verificar que pasan las pruebas de T4 de las alternativas. ref: Control del movimiento y alternativas al recorrido · est: 3h · disc: front
  - GIVEN el recorrido animado WHEN se activa «reducir movimiento» en el sistema THEN pasa a fotos fijas sin recargar
- [x] F6 Retirar `Hero.astro`, `hero-video.ts`, los ficheros del vídeo y su grabación en `scripts/media/generate.mjs`, y comprobar con una búsqueda que nada los nombra fuera de los changes archivados. ref: Recorrido fotográfico de la portada · est: 1h · disc: front
  - GIVEN el sitio construido WHEN se busca `hero.mp4` THEN no aparece

## 4. Documentación y verificación

- [x] D2 Actualizar `docs/style-guide.md` (concepto de la landing, uso de `photoVeil` bajo el texto) y `docs/desarrollo-local.md` (generación de imágenes sin vídeo). ref: Presentación de la propuesta de valor · est: 1h · disc: docs
  - GIVEN la guía de estilo WHEN se lee la sección «Landing» THEN describe el recorrido fotográfico
- [x] Q1 Ejecutar la puerta de calidad completa (formato, lint, tipos, cobertura, build y E2E) y revisar el recorrido entero en 390 × 844, 1280 × 760 y 1440 × 900, en los dos temas, y en un móvil real si hay uno disponible. ref: Control del movimiento y alternativas al recorrido · est: 3h · disc: qa
  - GIVEN la rama del change WHEN se ejecuta la puerta THEN todo pasa con cobertura ≥ 80 %
