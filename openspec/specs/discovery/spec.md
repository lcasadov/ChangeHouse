# discovery Specification

## Purpose
Descubrimiento de viviendas: qué se propone a cada usuario desde cada una de sus
viviendas, por qué encaja y cuánto costaría el cambio.

## Requirements

### Requirement: Viviendas excluidas

El descubrimiento MUST NOT mostrar las viviendas del propio usuario, las que no
están publicadas (incluidas las que están en operación), las ya descartadas
desde esa vivienda salvo que su valor o sus fotos hayan cambiado después del
descarte, ni viviendas VPP a usuarios que no declaran cumplir los requisitos de
acceso (RN-06, RN-11).

#### Scenario: Vivienda en operación
- **GIVEN** una vivienda compatible que pasa a `in_operation`
- **WHEN** consulto mis tarjetas
- **THEN** ya no aparece

#### Scenario: Descarte y cambio relevante
- **GIVEN** una vivienda que descarté y cuyo dueño después cambia su rango de valor
- **WHEN** consulto mis tarjetas
- **THEN** vuelve a aparecer

#### Scenario: VPP sin requisitos
- **GIVEN** una vivienda VPP compatible y un usuario que no declara cumplir los requisitos
- **WHEN** consulta sus tarjetas
- **THEN** la vivienda VPP no aparece

### Requirement: Descubrimiento sin vivienda publicada

Un usuario sin vivienda publicada SHALL ver las viviendas publicadas que cumplen
sus preferencias por defecto, incluido el rango de precio, sin aviso de encaje, y SHALL
ver un aviso permanente de que sin vivienda publicada no puede hacer match.

#### Scenario: Buscador mirando
- **GIVEN** un usuario `seeker` con preferencias en Madrid
- **WHEN** abre «Explorar»
- **THEN** ve viviendas de Madrid con su precio y el aviso para publicar su vivienda

#### Scenario: Buscador con precio
- **GIVEN** un usuario `seeker` que busca hasta 230.000 €
- **WHEN** abre «Explorar»
- **THEN** no ve ninguna vivienda que valga más de 230.000 €

### Requirement: Tarjetas a pantalla completa

«Explorar» SHALL presentar las viviendas como tarjetas con carrusel de fotos y,
sobre un degradado legible, el precio, el lugar, la superficie, los dormitorios y los
baños. La tarjeta SHALL caber entera en el área visible junto a la
búsqueda y a los filtros, que van en una fila desplazable. SHALL abrir el
detalle al tocarla y permitir elegir desde qué vivienda propia se busca.

#### Scenario: Tarjeta entera en pantalla
- **GIVEN** una ventana de 390 × 844 o de 1280 × 720 con tarjetas disponibles
- **WHEN** se abre «Explorar»
- **THEN** la tarjeta completa, con sus datos y los botones de decisión, queda visible sin desplazar la página

#### Scenario: Filtros en una fila
- **GIVEN** la barra de filtros de «Explorar» en una pantalla estrecha
- **WHEN** los filtros no caben en el ancho
- **THEN** se mantienen en una sola fila que se desplaza en horizontal y todos siguen alcanzables con teclado

#### Scenario: Ver el detalle
- **GIVEN** una tarjeta en pantalla
- **WHEN** el usuario la toca
- **THEN** se abre el detalle con todas las fotos y características, sin dirección postal

#### Scenario: Elegir la vivienda desde la que se busca
- **GIVEN** un propietario con dos viviendas publicadas
- **WHEN** cambia la vivienda seleccionada en «Explorar»
- **THEN** las tarjetas y su encaje se recalculan para esa vivienda

#### Scenario: Sin más viviendas
- **GIVEN** que no quedan viviendas que cumplan la búsqueda
- **WHEN** el usuario llega al final
- **THEN** ve un estado vacío con imagen que sugiere ampliar la zona o el precio, con acceso directo a los filtros

### Requirement: Me gusta desde una vivienda propia

Un usuario con al menos una vivienda publicada SHALL poder marcar «Me gusta» en
una vivienda publicada ajena desde una de sus viviendas publicadas; el sistema
SHALL registrar la arista desde su vivienda hacia la otra; MUST NOT admitirse
desde una vivienda ajena o no publicada, ni hacia su propia vivienda, ni de un
usuario sin vivienda publicada (RN-01, RN-02).

#### Scenario: Me gusta válido
- **GIVEN** un propietario con su vivienda publicada viendo una vivienda compatible
- **WHEN** marca «Me gusta»
- **THEN** la API responde 201 y la vivienda deja de aparecer en sus tarjetas

#### Scenario: Usuario sin vivienda publicada
- **GIVEN** un usuario `seeker`
- **WHEN** intenta marcar «Me gusta»
- **THEN** la API responde 403 y la app le invita a publicar su vivienda

#### Scenario: Desde una vivienda que no es suya o no está publicada
- **GIVEN** un `fromHomeId` de otro usuario o de una vivienda propia en borrador
- **WHEN** se envía el me gusta
- **THEN** la API responde 404 si es ajena y 409 si es propia no publicada

#### Scenario: Me gusta repetido
- **GIVEN** un me gusta ya registrado entre las mismas viviendas
- **WHEN** se repite
- **THEN** la API responde 409 y sigue habiendo una sola arista

### Requirement: Límite diario de me gusta

El sistema SHALL limitar a 10 los «Me gusta» por usuario y día natural (hora de
Madrid), sumando todas sus viviendas, con el valor configurable por entorno; al
superarlo SHALL responder 429 con `Retry-After` hasta la medianoche.

#### Scenario: Undécimo me gusta del día
- **GIVEN** un usuario que hoy ya ha dado 10 me gusta
- **WHEN** da otro
- **THEN** la API responde 429 con `Retry-After` y la app le dice cuándo podrá seguir

### Requirement: Descartar

Un usuario SHALL poder descartar una vivienda; desde esa vivienda propia (o
desde su cuenta si es `seeker`) dejará de verla hasta que cambie su valor o sus
fotos.

#### Scenario: Descartar
- **GIVEN** una tarjeta en pantalla
- **WHEN** el usuario la descarta
- **THEN** desaparece y no vuelve en sus tarjetas mientras la vivienda no cambie

### Requirement: Deshacer la última acción

Un usuario SHALL poder deshacer su último «Me gusta» o descarte desde la misma
vivienda, salvo que el «Me gusta» haya formado ya un match; al deshacer, la
vivienda vuelve a la pila.

#### Scenario: Deshacer un descarte
- **GIVEN** un descarte recién hecho
- **WHEN** el usuario pulsa «Deshacer» en los 5 segundos siguientes
- **THEN** la tarjeta vuelve a la pila y el descarte deja de existir

#### Scenario: No se deshace un match
- **GIVEN** un me gusta que ya ha formado un match
- **WHEN** se intenta deshacer
- **THEN** la API responde 409 y el match se mantiene

### Requirement: Decidir con un gesto

En «Explorar», deslizar la tarjeta a la derecha SHALL equivaler a «Me gusta» y a
la izquierda a «Descartar»; ambas acciones SHALL estar también disponibles como
botones grandes siempre visibles y accesibles por teclado y lector de pantalla;
cada decisión SHALL confirmarse con háptica y animación que respeta «reducir
movimiento».

#### Scenario: Deslizar a la derecha
- **GIVEN** una tarjeta en pantalla
- **WHEN** el usuario la desliza a la derecha más allá del umbral
- **THEN** se registra «Me gusta» y aparece la siguiente tarjeta

#### Scenario: Sin gestos
- **GIVEN** un usuario de lector de pantalla
- **WHEN** activa el botón «Me gusta» de la tarjeta
- **THEN** se registra la acción y se anuncia el resultado

#### Scenario: Reducir movimiento
- **GIVEN** «reducir movimiento» activado en el sistema
- **WHEN** el usuario decide sobre una tarjeta
- **THEN** la tarjeta se sustituye con un fundido, sin animación de vuelo

### Requirement: Viviendas compatibles en zona, características y precio

Desde una vivienda propia publicada, el descubrimiento SHALL devolver todas las
viviendas publicadas que cumplen mis preferencias efectivas, sea cual sea el tipo, el
tamaño o el valor de la mía y busque lo que busque su dueño. Su valor, que es el punto
medio de su rango, SHALL entrar en mi rango de precio. SHALL ordenarlas con las que
encajan en los dos sentidos primero y, dentro de cada grupo, de la más reciente a la
más antigua, y paginarlas por cursor.

#### Scenario: Compatibles en ambos sentidos
- **GIVEN** mi vivienda en Getafe que vale 200.000 € y busca en Leganés, y una vivienda en Leganés que vale 220.000 € cuyo dueño busca en Getafe
- **WHEN** busco hasta 230.000 € y el otro dueño no ha puesto precio
- **THEN** la vivienda de Leganés aparece en mis tarjetas sin aviso

#### Scenario: Su dueño no busca en mi zona
- **GIVEN** una vivienda que cumple mis preferencias cuyo dueño solo busca en Valencia
- **WHEN** consulto mis tarjetas desde mi vivienda de Getafe
- **THEN** esa vivienda aparece, marcada como que no encaja

#### Scenario: Precio fuera de mi rango
- **GIVEN** una vivienda candidata que vale 260.000 €
- **WHEN** busco hasta 230.000 €
- **THEN** no aparece en mis tarjetas

#### Scenario: Mi vivienda fuera de su rango
- **GIVEN** mi vivienda que vale 200.000 € y una candidata cuyo dueño busca desde 250.000 €
- **WHEN** consulto mis tarjetas sin haber puesto precio
- **THEN** esa vivienda aparece, marcada como que no encaja

#### Scenario: Todos los precios
- **GIVEN** que ni yo ni los dueños de las candidatas hemos puesto precio
- **WHEN** consulto mis tarjetas
- **THEN** aparecen viviendas de cualquier valor, cada una con la diferencia estimada

#### Scenario: Paginación
- **GIVEN** más viviendas compatibles que el tamaño de página
- **WHEN** pido la página siguiente con el cursor recibido
- **THEN** recibo las siguientes sin repetir ninguna

### Requirement: Viviendas de la provincia buscada

El descubrimiento SHALL tratar cada provincia de las preferencias como una zona más,
tanto al buscar viviendas como al comprobar que el dueño de la candidata busca una
como la mía. La provincia de una vivienda SHALL obtenerse de su dirección, y MUST NOT
añadirse a la forma pública de la vivienda.

#### Scenario: Toda la comunidad
- **GIVEN** viviendas publicadas en Alicante, Castellón, Valencia y Madrid
- **WHEN** alguien sin vivienda busca en las tres provincias valencianas
- **THEN** ve las de Alicante, Castellón y Valencia y no la de Madrid

#### Scenario: Su dueño busca en mi provincia
- **GIVEN** mi vivienda en Getafe y una candidata en Sevilla cuyo dueño busca en la provincia de Madrid
- **WHEN** busco en la provincia de Sevilla
- **THEN** la vivienda de Sevilla aparece en mis tarjetas sin aviso

#### Scenario: Su dueño busca en otra provincia
- **GIVEN** la misma candidata, cuyo dueño solo busca en la provincia de Cádiz
- **WHEN** busco en la provincia de Sevilla
- **THEN** aparece, marcada como que no encaja

#### Scenario: Vivienda sin provincia
- **GIVEN** una vivienda cuya dirección no trae código postal
- **WHEN** alguien busca en su provincia
- **THEN** no aparece, pero sí al buscar en su municipio

### Requirement: Aviso de vivienda que no encaja

Cada tarjeta de una búsqueda desde una vivienda propia SHALL decir si esa vivienda encaja
con la zona, los filtros y el precio que busca el dueño de la otra. Si no encaja, la
tarjeta y el detalle SHALL mostrar el aviso «Tu casa no encaja con lo que busca su
dueño», también a los lectores de pantalla, y SHALL permitir el «Me gusta». El aviso
MUST NOT revelar qué busca el dueño.

#### Scenario: No encaja por el precio
- **GIVEN** mi ático de 900.000 € y una candidata cuyo dueño busca hasta 380.000 €
- **WHEN** veo su tarjeta
- **THEN** aparece el aviso, sin el precio que busca, y puedo darle «Me gusta»

#### Scenario: Encaja
- **GIVEN** una candidata cuyo dueño busca una vivienda como la mía
- **WHEN** veo su tarjeta
- **THEN** no aparece el aviso

#### Scenario: Dueño que no ha buscado nada
- **GIVEN** una candidata cuyo dueño no ha guardado preferencias
- **WHEN** consulto mis tarjetas
- **THEN** cuenta como que encaja

#### Scenario: Orden
- **GIVEN** una vivienda que no encaja publicada hoy y otra que encaja publicada ayer
- **WHEN** consulto mis tarjetas
- **THEN** la que encaja aparece primero

### Requirement: Precio y lugar en cada tarjeta

Cada tarjeta SHALL mostrar el precio de la vivienda —su rango de valor declarado o un
solo importe si coinciden—, su barrio o zona, su municipio y su provincia. MUST NOT
indicar cuánto pagaría o recibiría el usuario: depende del acuerdo entre las partes.

#### Scenario: Precio en lugar de compensación
- **GIVEN** mi vivienda de 900.000 € y una candidata de 230.000 €
- **WHEN** veo su tarjeta
- **THEN** dice «230.000 €» y no dice cuánto recibiría yo

#### Scenario: Rango de precio
- **GIVEN** una candidata con un valor de 850.000 € a 950.000 €
- **WHEN** veo su tarjeta
- **THEN** muestra los dos importes

#### Scenario: Municipio y provincia
- **GIVEN** una vivienda en el centro histórico de Alcalá de Henares
- **WHEN** veo su tarjeta
- **THEN** dice «Alcalá de Henares, Madrid»

### Requirement: Ficha con mapa y propietario

La tarjeta SHALL ofrecer un acceso visible a la ficha. La ficha SHALL mostrar el precio,
el municipio y la provincia, el nombre visible del propietario y la ubicación pública en
un mapa de Google, o un enlace a Google Maps donde no se pueda incrustar. MUST NOT
mostrar la dirección postal ni datos de contacto.

#### Scenario: Entrar en la ficha
- **GIVEN** una tarjeta en pantalla
- **WHEN** pulso «Ver ficha completa»
- **THEN** se abre la ficha con el nombre visible del propietario, el precio y el mapa

#### Scenario: Ubicación por zona
- **GIVEN** un propietario que solo muestra el barrio
- **WHEN** abro la ficha
- **THEN** el mapa se centra en el barrio y avisa de que no es la posición exacta

### Requirement: Visor de fotos en la ficha

La ficha de una vivienda SHALL ofrecer un acceso visible para ver todas sus fotos a
pantalla completa, enteras y sin recortar. El visor SHALL indicar la posición y permitir
pasar de foto con botones, deslizando y con las flechas del teclado, y cerrarse para volver
a la ficha.

#### Scenario: Abrir el visor
- **GIVEN** la ficha de una vivienda con 4 fotos
- **WHEN** pulso «Ver las 4 fotos»
- **THEN** se abre el visor con la primera foto entera y la posición «Foto 1 de 4»

#### Scenario: Abrir por una foto
- **GIVEN** la ficha de una vivienda con 4 fotos
- **WHEN** pulso la tercera
- **THEN** el visor se abre en «Foto 3 de 4»

#### Scenario: Recorrer las fotos
- **GIVEN** el visor en la primera foto
- **WHEN** paso a la siguiente con el botón, el gesto o la flecha derecha
- **THEN** veo la segunda y en la última no se ofrece seguir

#### Scenario: Cerrar el visor
- **GIVEN** el visor abierto
- **WHEN** lo cierro
- **THEN** vuelvo a la ficha

#### Scenario: Una foto que tarda o falla
- **GIVEN** el visor abierto
- **WHEN** la foto no llega
- **THEN** se avisa mientras carga y, si falla, puedo reintentarlo
