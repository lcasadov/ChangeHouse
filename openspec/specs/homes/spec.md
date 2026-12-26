# homes Specification

## Purpose
Fichas de las viviendas que los usuarios ofrecen en permuta: qué datos tienen,
cómo se crean y editan, quién puede ver qué y por qué estados pasan.

## Requirements

### Requirement: Alta de vivienda en borrador

Un usuario particular SHALL poder dar de alta una vivienda con tipo, dirección,
superficies útil y construida, dormitorios, baños, planta, ascensor, garaje,
trastero, características, certificado energético, año, rango de valor, hipoteca
pendiente y si es su vivienda habitual; la vivienda SHALL nacer en estado
`draft` y el avance SHALL guardarse en cada paso; el rango de valor MUST cumplir
mínimo > 0 y mínimo ≤ máximo.

#### Scenario: Asistente que guarda el avance
- **GIVEN** un usuario que empieza el alta y completa el primer paso
- **WHEN** cierra la app y vuelve a «Mis casas»
- **THEN** encuentra la vivienda en borrador con los datos del primer paso y puede continuar donde lo dejó

#### Scenario: Rango de valor incoherente
- **GIVEN** el paso de valor
- **WHEN** el usuario indica un mínimo mayor que el máximo
- **THEN** ve el error junto al campo y el paso no se guarda

#### Scenario: Cuentas de gestoría o administración
- **GIVEN** un usuario con rol asignado `agency` o `admin`
- **WHEN** intenta crear una vivienda
- **THEN** la API responde 403

### Requirement: Varias viviendas por usuario

Un usuario SHALL poder tener varias viviendas, cada una con su propio estado, y
SHALL verlas todas en la pestaña «Mis casas».

#### Scenario: Segunda vivienda
- **GIVEN** un usuario con una vivienda publicada
- **WHEN** da de alta otra vivienda
- **THEN** «Mis casas» muestra las dos, cada una con su estado

#### Scenario: Sin viviendas
- **GIVEN** un usuario sin viviendas
- **WHEN** abre «Mis casas»
- **THEN** ve un estado vacío que explica que sin vivienda publicada no hay matches y un botón para publicar la primera

### Requirement: Ubicación y dirección privada

El sistema SHALL obtener del autocompletado de direcciones el punto exacto y el
barrio o zona de la vivienda; el propietario SHALL elegir si su ubicación
exacta es pública o solo el barrio o zona (por defecto, barrio o zona); la
dirección postal MUST guardarse cifrada y MUST NOT aparecer en ninguna respuesta
para terceros fuera de un match.

#### Scenario: Ubicación por zona por defecto
- **GIVEN** un propietario que no cambia la visibilidad de la ubicación
- **WHEN** otro usuario ve su vivienda publicada
- **THEN** ve el nombre del barrio o zona y un punto en su centro, nunca el punto exacto ni la dirección

#### Scenario: Ubicación exacta elegida
- **GIVEN** un propietario que elige mostrar la ubicación exacta
- **WHEN** otro usuario ve su vivienda publicada
- **THEN** ve el punto exacto en el mapa, pero no la dirección postal

#### Scenario: Dirección no reconocida
- **GIVEN** el paso de dirección
- **WHEN** el usuario elige una dirección que el servicio de direcciones no puede resolver
- **THEN** ve un mensaje que le pide elegir otra sugerencia y la vivienda no se guarda con datos incompletos

### Requirement: Detalle de vivienda según quién la consulta

El propietario SHALL ver la ficha completa de sus viviendas en cualquier estado;
cualquier otro usuario SHALL ver solo viviendas publicadas y en su forma pública, con el
municipio, la provincia y el nombre visible del propietario, sin su email, teléfono ni
identificador; una vivienda ajena no publicada MUST responder como inexistente (404).

#### Scenario: El propietario ve su borrador
- **GIVEN** un propietario con una vivienda en `draft`
- **WHEN** abre su detalle
- **THEN** ve todos sus datos, incluida la dirección

#### Scenario: Vivienda ajena no publicada
- **GIVEN** una vivienda en `draft` de otro usuario
- **WHEN** un usuario la consulta por su identificador
- **THEN** la API responde 404, igual que si no existiera

#### Scenario: Vivienda ajena publicada
- **GIVEN** una vivienda publicada de Marcos en Alcalá de Henares
- **WHEN** otro usuario la consulta
- **THEN** recibe «Marcos», el municipio y la provincia, y ningún otro dato del propietario

### Requirement: Rol de propietario derivado de sus viviendas

El sistema SHALL considerar `owner` al usuario con al menos una vivienda en
`published`, `paused` o `in_operation`, y `seeker` en otro caso, sin que nadie
le asigne el rol.

#### Scenario: Sin vivienda publicada
- **GIVEN** un usuario con una única vivienda en `in_review`
- **WHEN** consulta su cuenta
- **THEN** su rol es `seeker` y `hasPublishedHome` es falso

### Requirement: Fotos de la vivienda

El propietario SHALL poder subir hasta 20 fotos por vivienda en formato JPEG,
PNG, HEIC o WebP y eliminarlas; una foto solo SHALL ser visible cuando su subida
se ha confirmado y procesado; una vivienda publicada MUST NOT quedarse con
menos de 3 fotos.

#### Scenario: Subir una foto
- **GIVEN** un propietario con una vivienda en borrador
- **WHEN** elige una foto de su galería
- **THEN** ve el progreso de la subida y, al terminar, la foto aparece en su vivienda

#### Scenario: Límite de 20 fotos
- **GIVEN** una vivienda con 20 fotos
- **WHEN** el propietario intenta añadir otra
- **THEN** la API responde 409 y la app le explica el límite

#### Scenario: Borrar por debajo del mínimo en una vivienda publicada
- **GIVEN** una vivienda publicada con 3 fotos
- **WHEN** el propietario intenta borrar una
- **THEN** la API responde 409 y la foto se mantiene

#### Scenario: Subida sin confirmar
- **GIVEN** una URL de subida emitida cuya subida nunca se confirma
- **WHEN** cualquier usuario consulta la vivienda
- **THEN** esa foto no aparece

### Requirement: Fotos sin metadatos de ubicación

Toda foto visible SHALL haberse procesado en el servidor: sin ningún metadato
EXIF (en particular sin coordenadas GPS), comprimida y con un lado mayor de
como máximo 2048 px.

#### Scenario: Foto con coordenadas GPS
- **GIVEN** una foto subida que contiene coordenadas GPS en sus metadatos
- **WHEN** se confirma la subida y se procesa
- **THEN** la imagen publicada no contiene metadatos EXIF y su lado mayor no supera 2048 px

#### Scenario: Fichero que no es una imagen
- **GIVEN** un fichero subido que no es una imagen válida
- **WHEN** se confirma la subida
- **THEN** la API responde 422, la foto no se publica y el fichero se elimina

### Requirement: Régimen de protección

Cada vivienda SHALL declarar su régimen —libre, VPPB, VPPL o VPO—; una vivienda
protegida MUST indicar la fecha de calificación definitiva y MAY indicar el fin
del plazo de protección y el precio máximo legal.

#### Scenario: VPP sin fecha de calificación
- **GIVEN** un propietario que marca su vivienda como VPPL
- **WHEN** intenta continuar sin fecha de calificación definitiva
- **THEN** ve el error junto al campo y la API rechaza la ficha con 400 si se envía

#### Scenario: Vivienda libre
- **GIVEN** un propietario que marca «Libre»
- **WHEN** continúa
- **THEN** no se le piden datos de protección

### Requirement: Precio máximo legal

Si una vivienda protegida declara precio máximo legal, su valor máximo declarado
MUST NOT superarlo (RN-06).

#### Scenario: Valor por encima del máximo legal
- **GIVEN** una VPO con precio máximo legal de 180.000 €
- **WHEN** el propietario declara un valor máximo de 200.000 €
- **THEN** la API responde 422 indicando el límite y la app lo muestra junto al campo

### Requirement: Aviso informativo de vivienda protegida

La ficha y el detalle de una vivienda protegida SHALL mostrar un aviso con su
régimen, el precio máximo legal si se conoce, la necesidad de visado o
autorización y que el adquirente debe cumplir los requisitos de acceso, e
indicar que el derecho de tanteo y retracto en permutas está pendiente de
confirmar.

#### Scenario: Detalle de una VPPL
- **GIVEN** una VPPL publicada con precio máximo legal
- **WHEN** un usuario que cumple los requisitos abre su detalle
- **THEN** ve el aviso de vivienda protegida con el precio máximo y los requisitos

### Requirement: Pausar y reactivar

El propietario SHALL poder pausar una vivienda publicada y reactivar una pausada;
mientras está pausada MUST NOT aparecer en el descubrimiento ni formar matches
nuevos, y SHALL conservar sus matches abiertos; pausar algo que no está publicado
o reactivar algo que no está pausado MUST responder 409.

#### Scenario: Pausar
- **GIVEN** una vivienda publicada con un match abierto
- **WHEN** su propietario la pausa
- **THEN** deja de aparecer en el descubrimiento, el match sigue abierto y «Mis casas» muestra «Pausada»

#### Scenario: Reactivar
- **GIVEN** una vivienda pausada
- **WHEN** su propietario la reactiva
- **THEN** vuelve a `published` y a aparecer en el descubrimiento

#### Scenario: Pausar un borrador
- **GIVEN** una vivienda en `draft`
- **WHEN** su propietario intenta pausarla
- **THEN** la API responde 409

### Requirement: Límites de las subidas de fotos

Cada fichero subido como foto de una vivienda MUST NOT superar 25 MB, y el
almacenamiento SHALL rechazar la subida si lo supera. Una vivienda MUST NOT tener
más de 25 fotos pendientes de confirmar a la vez. Una imagen de más de 40
megapíxeles MUST rechazarse al confirmar la foto con un error de validación, sin
llegar a procesarse.

#### Scenario: Fichero demasiado grande
- **GIVEN** una URL de subida de una foto
- **WHEN** se sube por ella un fichero de 30 MB
- **THEN** el almacenamiento rechaza la subida

#### Scenario: Demasiadas fotos pendientes
- **GIVEN** una vivienda con 25 fotos pendientes de confirmar
- **WHEN** su propietario pide otra URL de subida
- **THEN** la API responde 409 y no crea la foto

#### Scenario: Imagen con demasiados píxeles
- **GIVEN** una foto subida de 10.000 × 10.000 píxeles
- **WHEN** el propietario confirma la subida
- **THEN** la API la rechaza con un error de validación y la foto no se publica

### Requirement: Publicación al enviar

El propietario SHALL poder enviar una vivienda en `draft` cuando sus datos
obligatorios están completos y tiene al menos 3 fotos procesadas, y la vivienda
SHALL pasar directamente a `published`, sin esperar a un administrador. Una
vivienda rechazada antes por un administrador (con motivo de rechazo) SHALL
pasar a `in_review` al reenviarse. Una vivienda incompleta MUST NOT poder
enviarse y la API SHALL indicar qué falta.

#### Scenario: Envío de una ficha completa
- **GIVEN** una vivienda en `draft`, nunca rechazada, con todos los datos obligatorios y 3 fotos procesadas
- **WHEN** el propietario la publica
- **THEN** pasa a `published` con su fecha de publicación, aparece en el descubrimiento y «Mis casas» muestra «Publicada»

#### Scenario: Reenvío de una vivienda rechazada
- **GIVEN** una vivienda en `draft` que un administrador rechazó con el motivo «Las fotos no corresponden a la vivienda», ya corregida
- **WHEN** el propietario la reenvía
- **THEN** pasa a `in_review` y entra en la cola de moderación

#### Scenario: Envío de una ficha incompleta
- **GIVEN** una vivienda en `draft` sin rango de valor
- **WHEN** el propietario intenta publicarla
- **THEN** la API responde 422 indicando los campos que faltan y sigue en `draft`

#### Scenario: Envío con menos de 3 fotos
- **GIVEN** una vivienda en `draft` completa con 2 fotos
- **WHEN** el propietario intenta publicarla
- **THEN** la API responde 422 indicando que faltan fotos y sigue en `draft`

#### Scenario: Edición de una vivienda en operación
- **GIVEN** una vivienda en `in_operation` o `closed`
- **WHEN** su propietario intenta modificarla
- **THEN** la API responde 409 y no cambia nada

### Requirement: Cambios relevantes sin nueva revisión

Editar el valor, las fotos, las características o el régimen de protección de
una vivienda publicada o pausada MUST NOT cambiar su estado: SHALL seguir
publicada o pausada y SHALL actualizar la fecha de cambio relevante. La app
MUST NOT avisar de que la vivienda volverá a revisión.

#### Scenario: Cambiar el valor de una vivienda publicada
- **GIVEN** una vivienda publicada
- **WHEN** su propietario cambia su rango de valor
- **THEN** sigue publicada, se actualiza su fecha de cambio relevante y la app guarda sin pedir confirmación de revisión

#### Scenario: Añadir una foto a una vivienda pausada
- **GIVEN** una vivienda pausada
- **WHEN** su propietario añade una foto
- **THEN** sigue pausada y la pantalla de fotos no muestra ningún aviso de revisión

### Requirement: Características completas de la vivienda

El propietario SHALL poder indicar si su vivienda tiene chimenea y armarios empotrados, y
la energía de su calefacción: gas, electricidad, aerotermia, gasóleo o biomasa. Una
vivienda sin calefacción MUST NOT tener energía de calefacción. La ficha SHALL mostrar
por apartados todos los datos que constan, incluidos garaje, ascensor, trastero, tipo y
energía de la calefacción, estado y certificado energético, y MUST NOT afirmar que falta
algo que el propietario no ha indicado.

#### Scenario: Ficha con chimenea y calefacción de gas
- **GIVEN** una vivienda con garaje, chimenea y calefacción individual de gas
- **WHEN** abro su ficha
- **THEN** leo «Garaje: Sí», «Chimenea» y «Calefacción: Individual, gas natural»

#### Scenario: Dato sin indicar
- **GIVEN** una vivienda cuyo dueño no ha indicado si tiene chimenea
- **WHEN** abro su ficha
- **THEN** la ficha no menciona la chimenea

#### Scenario: Energía sin calefacción
- **GIVEN** una vivienda sin calefacción
- **WHEN** se intenta guardar con energía de gas
- **THEN** la API responde 400
