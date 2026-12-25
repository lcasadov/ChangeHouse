## ADDED Requirements

### Requirement: Búsqueda por comunidad autónoma, provincia y municipio

Un usuario SHALL poder elegir como zona una comunidad autónoma, una provincia o un
municipio, con un recorrido en ese orden que permite parar en cualquier nivel y con
la barra de búsqueda. Una comunidad SHALL equivaler a todas sus provincias. Una
provincia SHALL bastar como zona, y un código de provincia que no existe MUST NOT
guardarse.

#### Scenario: Comunidad entera
- **GIVEN** el recorrido por comunidades abierto
- **WHEN** el usuario elige «Comunitat Valenciana» y «Toda la comunidad»
- **THEN** su zona incluye Alicante, Castellón y Valencia y se muestra como «Comunitat Valenciana»

#### Scenario: Una provincia
- **GIVEN** el recorrido por comunidades abierto
- **WHEN** el usuario elige «Andalucía», «Málaga» y «Toda la provincia»
- **THEN** su zona es la provincia de Málaga y las preferencias se guardan sin ningún municipio

#### Scenario: Un municipio
- **GIVEN** un usuario que busca en toda la provincia de Valencia
- **WHEN** elige «Comunitat Valenciana», «Valencia» y «Torrent»
- **THEN** su zona pasa a ser solo Torrent

#### Scenario: Escribir la comunidad
- **GIVEN** la barra «¿Dónde quieres vivir?»
- **WHEN** el usuario escribe «c. valenciana»
- **THEN** la primera sugerencia es la «Comunitat Valenciana» entera

#### Scenario: Provincia desconocida
- **GIVEN** un usuario guardando preferencias
- **WHEN** envía el código de provincia 99
- **THEN** la API responde 400 señalando las provincias
