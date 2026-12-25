## REMOVED Requirements

### Requirement: Viviendas compatibles en los dos sentidos

**Reason**: la compatibilidad económica pasa de los límites de compensación al rango de precio.
**Migration**: lo sustituye «Viviendas compatibles en zona, características y precio».

## ADDED Requirements

### Requirement: Viviendas compatibles en zona, características y precio

Desde una vivienda propia publicada, el descubrimiento SHALL devolver solo
viviendas publicadas que cumplen mis preferencias efectivas y cuyo dueño busca
una como la mía. El precio SHALL encajar en los dos sentidos: el valor de cada
vivienda, que es el punto medio de su rango, entra en el rango de precio del otro
dueño (RN-03). La respuesta SHALL paginarse por cursor.

#### Scenario: Compatibles en ambos sentidos
- **GIVEN** mi vivienda en Getafe que vale 200.000 € y busca en Leganés, y una vivienda en Leganés que vale 220.000 € cuyo dueño busca en Getafe
- **WHEN** busco hasta 230.000 € y el otro dueño no ha puesto precio
- **THEN** la vivienda de Leganés aparece en mis tarjetas

#### Scenario: Su dueño no busca en mi zona
- **GIVEN** una vivienda que cumple mis preferencias cuyo dueño solo busca en Valencia
- **WHEN** consulto mis tarjetas desde mi vivienda de Getafe
- **THEN** esa vivienda no aparece

#### Scenario: Precio fuera de mi rango
- **GIVEN** una vivienda candidata que vale 260.000 €
- **WHEN** busco hasta 230.000 €
- **THEN** no aparece en mis tarjetas

#### Scenario: Mi vivienda fuera de su rango
- **GIVEN** mi vivienda que vale 200.000 € y una candidata cuyo dueño busca desde 250.000 €
- **WHEN** consulto mis tarjetas sin haber puesto precio
- **THEN** esa vivienda no aparece

#### Scenario: Todos los precios
- **GIVEN** que ni yo ni los dueños de las candidatas hemos puesto precio
- **WHEN** consulto mis tarjetas
- **THEN** aparecen viviendas de cualquier valor, cada una con la diferencia estimada

#### Scenario: Paginación
- **GIVEN** más viviendas compatibles que el tamaño de página
- **WHEN** pido la página siguiente con el cursor recibido
- **THEN** recibo las siguientes sin repetir ninguna

## MODIFIED Requirements

### Requirement: Compensación visible en cada tarjeta

Cada tarjeta de una búsqueda desde una vivienda propia SHALL indicar la
compensación estimada del usuario —«Tú recibes», «Tú pagas» o «Cambio justo»—
calculada con el punto medio del rango de valor de cada vivienda, y SHALL indicar que es una estimación orientativa.

#### Scenario: El usuario paga
- **GIVEN** mi vivienda valorada en 200.000 € y una candidata en 212.000 €
- **WHEN** veo su tarjeta
- **THEN** la píldora dice «Tú pagas 12.000 €»

#### Scenario: Cambio justo
- **GIVEN** una diferencia de valor que no supera el 1 % del mayor de los dos valores
- **WHEN** veo la tarjeta
- **THEN** la píldora dice «Cambio justo»

### Requirement: Descubrimiento sin vivienda publicada

Un usuario sin vivienda publicada SHALL ver las viviendas publicadas que cumplen
sus preferencias por defecto, incluido el rango de precio, sin filtro de compatibilidad inversa ni
compensación, y SHALL ver un aviso permanente de que sin vivienda publicada no
puede hacer match.

#### Scenario: Buscador mirando
- **GIVEN** un usuario `seeker` con preferencias en Madrid
- **WHEN** abre «Explorar»
- **THEN** ve viviendas de Madrid sin píldora de compensación y el aviso para publicar su vivienda

#### Scenario: Buscador con precio
- **GIVEN** un usuario `seeker` que busca hasta 230.000 €
- **WHEN** abre «Explorar»
- **THEN** no ve ninguna vivienda que valga más de 230.000 €

### Requirement: Tarjetas a pantalla completa

«Explorar» SHALL presentar las viviendas como tarjetas con carrusel de fotos y,
sobre un degradado legible, la compensación, la superficie, los dormitorios, los
baños y la zona. La tarjeta SHALL caber entera en el área visible junto a la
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
- **THEN** las tarjetas y sus compensaciones se recalculan para esa vivienda

#### Scenario: Sin más viviendas
- **GIVEN** que no quedan viviendas compatibles
- **WHEN** el usuario llega al final
- **THEN** ve un estado vacío con imagen que sugiere ampliar la zona o el precio, con acceso directo a los filtros
