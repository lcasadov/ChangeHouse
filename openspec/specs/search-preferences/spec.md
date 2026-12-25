# search-preferences Specification

## Purpose
Lo que busca cada usuario —zonas, características y rango de precio—,
con la posibilidad de afinarlo para cada una de sus viviendas.

## Requirements

### Requirement: Preferencias propias de una vivienda

El propietario SHALL poder definir preferencias propias para cualquiera de sus
viviendas, que sustituyen por completo a las del usuario al buscar y emparejar
desde esa vivienda, y SHALL poder eliminarlas para volver a las del usuario.

#### Scenario: Preferencias distintas para una segunda vivienda
- **GIVEN** un propietario con preferencias por defecto en Madrid y una segunda vivienda en la costa
- **WHEN** define para la segunda vivienda preferencias en Valencia
- **THEN** buscar desde la segunda vivienda usa Valencia y buscar desde la primera sigue usando Madrid

#### Scenario: Volver a las del usuario
- **GIVEN** una vivienda con preferencias propias
- **WHEN** el propietario las elimina
- **THEN** consultar las preferencias de la vivienda responde 404 y la búsqueda desde ella usa las del usuario

#### Scenario: Vivienda ajena
- **GIVEN** una vivienda de otro usuario
- **WHEN** alguien intenta leer o cambiar sus preferencias
- **THEN** la API responde 404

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
