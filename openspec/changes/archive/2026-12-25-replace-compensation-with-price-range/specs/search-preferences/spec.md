## REMOVED Requirements

### Requirement: Preferencias por defecto del usuario

**Reason**: el máximo a pagar, el mínimo a recibir y el punto de referencia desaparecen.
**Migration**: lo sustituye «Búsqueda por zona y precio»; las preferencias guardadas quedan sin límites de precio.

## ADDED Requirements

### Requirement: Búsqueda por zona y precio

Un usuario SHALL poder guardar y consultar sus preferencias por defecto: zonas
(municipios o un punto con radio de hasta 200 km), filtros y un rango de precio con
un mínimo («desde») y un máximo («hasta»), los dos opcionales. Un límite sin indicar
SHALL significar que no hay límite por ese lado. Sin al menos una zona MUST NOT
guardarse, ni tampoco con un mínimo mayor que el máximo.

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
- **WHEN** no indica ningún municipio ni punto con radio
- **THEN** la API responde 422 y la app pide elegir una zona

#### Scenario: Rango de precio al revés
- **GIVEN** un usuario guardando preferencias
- **WHEN** envía un precio desde 300.000 € hasta 150.000 €
- **THEN** la API responde 400 señalando el precio hasta y la app lo explica junto al campo

## MODIFIED Requirements

### Requirement: Búsqueda en un toque

La app SHALL ofrecer una barra «¿Dónde quieres vivir?» con autocompletado de
municipios y lugares, chips de filtro que se activan con un toque y una hoja
con el resto de filtros y el rango de precio; el primer uso SHALL pedir la zona
antes de mostrar viviendas y SHALL ofrecer el precio como opcional.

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
- **THEN** ve el paso «¿Dónde quieres vivir?» antes de cualquier tarjeta y puede continuar sin indicar precio
