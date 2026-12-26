## ADDED Requirements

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

## MODIFIED Requirements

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

## REMOVED Requirements

### Requirement: Compensación visible en cada tarjeta

**Reason**: lo que cada uno paga o recibe depende del acuerdo final, no de una estimación.
**Migration**: la tarjeta muestra el precio («Precio y lugar en cada tarjeta»).
