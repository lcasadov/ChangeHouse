## ADDED Requirements

### Requirement: Búsqueda en toda España

Sin ninguna zona elegida, o sin preferencias guardadas, la búsqueda SHALL incluir las
viviendas de toda España, y «Explorar» SHALL mostrarlas sin pedir nada antes. La app
SHALL indicar que se busca en toda España mientras no haya zona.

#### Scenario: Cuenta nueva
- **GIVEN** un usuario sin preferencias guardadas
- **WHEN** abre «Explorar»
- **THEN** ve viviendas de cualquier provincia y el texto «Buscas en toda España»

#### Scenario: Quitar la última zona
- **GIVEN** un usuario que busca solo en «Alcalá de Henares»
- **WHEN** quita esa zona
- **THEN** las preferencias se guardan sin zona y ve viviendas de toda España

## MODIFIED Requirements

### Requirement: Búsqueda en un toque

La app SHALL ofrecer una barra «¿Dónde quieres vivir?» con autocompletado de
municipios y lugares, chips de filtro que se activan con un toque y una hoja
con el resto de filtros y el rango de precio. MUST NOT exigir una zona ni un precio
antes de mostrar viviendas.

#### Scenario: Escribir un sitio
- **GIVEN** la barra de búsqueda en «Explorar»
- **WHEN** el usuario escribe «Alcob» y elige «Alcobendas»
- **THEN** Alcobendas queda como zona y las preferencias se guardan

#### Scenario: Activar un chip
- **GIVEN** el chip «Garaje» desactivado
- **WHEN** el usuario lo toca
- **THEN** queda activado, se anuncia su estado a los lectores de pantalla y se guarda el filtro

#### Scenario: Primer uso
- **GIVEN** un usuario recién dado de alta sin preferencias
- **WHEN** entra en «Explorar»
- **THEN** ve directamente las tarjetas, con la barra y los filtros para acotar si quiere

### Requirement: Búsqueda por zona y precio

Un usuario SHALL poder guardar y consultar sus preferencias por defecto: zonas
(municipios o un punto con radio de hasta 200 km), filtros y un rango de precio con
un mínimo («desde») y un máximo («hasta»), todo opcional. Un límite sin indicar
SHALL significar que no hay límite por ese lado, y no indicar zona, que vale
cualquiera. MUST NOT guardarse un mínimo mayor que el máximo.

#### Scenario: Guardar preferencias
- **GIVEN** un usuario sin preferencias
- **WHEN** guarda «Getafe» como zona, 3 dormitorios mínimo y precio desde 150.000 € hasta 300.000 €
- **THEN** al consultarlas obtiene esos valores

#### Scenario: Sin precio
- **GIVEN** un usuario sin preferencias
- **WHEN** guarda «Getafe» como zona y deja vacíos los dos precios
- **THEN** se guardan y su búsqueda incluye viviendas de todos los precios

#### Scenario: Solo un límite
- **GIVEN** un usuario guardando preferencias
- **WHEN** indica solo el precio hasta 300.000 €
- **THEN** su búsqueda incluye cualquier vivienda que no supere 300.000 €

#### Scenario: Sin zona
- **GIVEN** un usuario guardando preferencias
- **WHEN** no indica ninguna provincia, municipio ni punto con radio
- **THEN** se guardan y su búsqueda incluye viviendas de toda España

#### Scenario: Rango de precio al revés
- **GIVEN** un usuario guardando preferencias
- **WHEN** envía un precio desde 300.000 € hasta 150.000 €
- **THEN** la API responde 400 señalando el precio hasta y la app lo explica junto al campo
