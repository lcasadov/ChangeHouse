# Spec Delta

## ADDED Requirements

### Requirement: Recorrido fotográfico de la portada

La portada SHALL ofrecer un recorrido por fotografías reales de dos viviendas que
avanza y retrocede con el desplazamiento de la página. SHALL tener seis paradas,
en este orden: tu salón, la chimenea junto al ventanal, el jardín, la casa de
enfrente, su salón y la invitación a la lista de espera. Cada parada SHALL
mostrar su propio texto.

#### Scenario: Avanzar con el desplazamiento
- **GIVEN** un visitante en la primera parada, sin preferencia de movimiento reducido ni de ahorro de datos
- **WHEN** desplaza la página hacia abajo hasta el final del recorrido
- **THEN** ve pasar las seis paradas en orden, cada una con su fotografía y su texto, y después continúa en «Cómo funciona»

#### Scenario: Retroceder
- **GIVEN** un visitante en la parada del jardín
- **WHEN** desplaza la página hacia arriba
- **THEN** el recorrido vuelve a la parada del ventanal

#### Scenario: Final en la lista de espera
- **GIVEN** un visitante en la última parada
- **WHEN** activa «Apúntate a la lista de espera»
- **THEN** llega al formulario de la lista de espera de la misma página

### Requirement: Navegación accesible del recorrido

El recorrido SHALL ofrecer controles para ir a la parada siguiente y a la
anterior, y un enlace para saltarlo, utilizables con ratón, toque y teclado. Los
textos de las seis paradas SHALL estar disponibles para los lectores de pantalla
en el orden del recorrido, sin necesidad de desplazarse.

#### Scenario: Ir de parada en parada
- **GIVEN** un visitante en la primera parada
- **WHEN** activa «Acercar» con ratón, toque o teclado
- **THEN** llega a la segunda parada; «Alejar» lo devuelve a la primera, donde «Alejar» aparece deshabilitado

#### Scenario: Saltar el recorrido
- **GIVEN** un visitante en cualquier parada
- **WHEN** activa el enlace para saltar el recorrido
- **THEN** llega a «Cómo funciona» sin pasar por las paradas que faltan

#### Scenario: Foco visible con teclado
- **GIVEN** un visitante que solo usa el teclado y está en la primera parada
- **WHEN** el foco llega al botón de la última parada
- **THEN** el recorrido se sitúa en esa parada y el botón y su foco quedan a la vista

#### Scenario: Lector de pantalla
- **GIVEN** un visitante con lector de pantalla
- **WHEN** lee la portada sin desplazarse
- **THEN** encuentra el titular como único encabezado de nivel 1 y los textos de las otras cinco paradas en orden, y la imagen animada queda oculta por ser decorativa

### Requirement: Control del movimiento y alternativas al recorrido

La portada SHALL ofrecer durante todo el recorrido un control para detener y
reanudar lo que se mueve solo (fuego y agua). MUST NOT emitir sonido salvo que el
visitante lo pida, y SHALL permitir silenciarlo. Cuando el recorrido animado no
sea posible o el visitante haya pedido menos movimiento o menos datos, SHALL
mostrar fotografías fijas y SHALL conservar el titular, la frase y las llamadas a
la acción.

#### Scenario: Detener y reanudar el movimiento
- **GIVEN** el fuego en movimiento
- **WHEN** el visitante activa el control de movimiento con ratón, toque o teclado
- **THEN** el fuego y el agua se detienen, el control cambia su nombre para ofrecer reanudarlos y el desplazamiento sigue llevando de parada en parada

#### Scenario: Movimiento reducido
- **GIVEN** un dispositivo con «reducir movimiento» activado
- **WHEN** el visitante recorre la portada
- **THEN** cada parada muestra su fotografía fija, sin avance de cámara, fuego ni agua animados, y los cambios de parada son inmediatos

#### Scenario: Sin aceleración gráfica
- **GIVEN** un navegador que no puede dibujar el recorrido con profundidad, o que pierde esa capacidad a mitad de la visita
- **WHEN** el visitante recorre la portada
- **THEN** ve la fotografía fija de cada parada con su texto

#### Scenario: Ahorro de datos
- **GIVEN** un navegador que declara ahorro de datos
- **WHEN** se abre la página principal
- **THEN** se muestra solo la primera fotografía, no se descargan las demás y un botón permite iniciar el recorrido

#### Scenario: Sin JavaScript
- **GIVEN** un navegador con JavaScript desactivado
- **WHEN** se abre la página principal
- **THEN** se ve la primera fotografía con el titular, la frase y los botones, seguida directamente de «Cómo funciona», sin controles que no respondan

#### Scenario: Ventana muy baja
- **GIVEN** una ventana de 320 × 256 px, equivalente a ampliar la página al 400 %
- **WHEN** se abre la página principal
- **THEN** la portada muestra la primera fotografía sin recorrido y ningún texto ni control queda cortado

#### Scenario: Sonido solo a petición
- **GIVEN** un visitante que abre la portada
- **WHEN** recorre las paradas sin activar «Oír el fuego»
- **THEN** no suena nada; si lo activa, el fuego se oye junto a la chimenea y se apaga al alejarse, al ocultar la pestaña o al silenciarlo

#### Scenario: Una fotografía no carga
- **GIVEN** un fallo de red al pedir la fotografía de una parada
- **WHEN** el visitante llega a ella
- **THEN** sigue viendo la última fotografía disponible y el texto de la parada se lee con el mismo contraste

### Requirement: Fotografías del recorrido

El recorrido SHALL usar fotografías reales con licencia que permita su uso
comercial y SHALL avisar a la vista de que son imágenes de ejemplo. SHALL servir
un tamaño acorde a la pantalla. La primera fotografía SHALL pesar como máximo
150 KB y las cinco juntas 1.300 KB en pantallas anchas y 900 KB en móviles. Las
fotografías que no son la primera MUST NOT retrasar la carga de la primera
pantalla.

#### Scenario: Aviso de imágenes de ejemplo
- **GIVEN** un visitante en cualquier parada, en móvil o en escritorio
- **WHEN** mira la portada
- **THEN** lee el aviso «Imágenes de ejemplo»

#### Scenario: Carga por orden
- **GIVEN** un visitante que abre la página principal con una conexión normal
- **WHEN** carga la primera pantalla
- **THEN** la primera fotografía se pide con prioridad y las otras cuatro solo después de que la página haya terminado de cargar

#### Scenario: Peso limitado
- **GIVEN** los ficheros del recorrido que se publican
- **WHEN** se suma lo que descarga cada tamaño de pantalla
- **THEN** no supera el máximo fijado para ese tamaño

#### Scenario: Origen documentado
- **GIVEN** las cinco fotografías publicadas
- **WHEN** se consulta la documentación del proyecto
- **THEN** consta la página de origen y la licencia de cada una

## MODIFIED Requirements

### Requirement: Presentación de la propuesta de valor

La landing SHALL mostrar en la primera pantalla, a pantalla completa y sobre una
fotografía real, la promesa «Cambia de casa sin vender primero», una explicación
de una frase y una llamada a la acción hacia la lista de espera. SHALL incluir en
la misma página las secciones «Cómo funciona» (tres pasos), «Cadenas de tres»,
ventajas, historia del fundador y preguntas frecuentes.

#### Scenario: Primera pantalla
- **GIVEN** un visitante que abre la página principal
- **WHEN** la página termina de cargar
- **THEN** ve el titular «Cambia de casa sin vender primero», la frase que lo explica y un botón que lleva a la sección de lista de espera, sobre el fondo fotográfico y sin desplazarse

#### Scenario: Texto legible sobre el fondo
- **GIVEN** cualquier parada de la portada, en el tema claro o en el oscuro
- **WHEN** se mide el contraste del titular, los textos de las paradas, la cabecera y el aviso de imágenes
- **THEN** el texto blanco descansa sobre un velo que garantiza al menos 4,5:1 sea cual sea la fotografía que haya detrás

#### Scenario: Cómo funciona en tres pasos
- **GIVEN** un visitante en la página principal
- **WHEN** navega a la sección «Cómo funciona»
- **THEN** ve exactamente tres pasos: publicar tu casa, marcar las que te gustan y cerrar el cambio con una gestoría

#### Scenario: Preguntas frecuentes desplegables
- **GIVEN** la sección de preguntas frecuentes
- **WHEN** el visitante activa una pregunta con ratón, toque o teclado
- **THEN** se muestra su respuesta y el control indica su estado expandido a los lectores de pantalla

#### Scenario: Sin promesas fiscales indebidas
- **GIVEN** cualquier texto de la landing
- **WHEN** se revisa su contenido
- **THEN** no aparece ninguna referencia a «ahorro fiscal» ni a escriturar por debajo del valor de mercado (RN-07)

## REMOVED Requirements

### Requirement: Vídeo de fondo del héroe

**Reason**: el usuario descartó las casas dibujadas y aprobó en su lugar un
recorrido por fotografías reales.

**Migration**: lo sustituyen «Recorrido fotográfico de la portada» y «Control del
movimiento y alternativas al recorrido», que conservan la pausa, el movimiento
reducido, el ahorro de datos y la página sin JavaScript. Se borran los ficheros
del vídeo; nada más los usa.
