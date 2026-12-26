## MODIFIED Requirements

### Requirement: Lista de matches

Un usuario SHALL ver en la pestaña «Matches» los matches en los que participa
alguna de sus viviendas, del más reciente al más antiguo, con las viviendas
implicadas, el precio de la que recibiría y el estado; MUST NOT ver matches ajenos.

#### Scenario: Ver mis matches
- **GIVEN** un usuario con dos matches
- **WHEN** abre «Matches»
- **THEN** ve los dos, el más reciente primero, cada uno con el precio de la otra vivienda

#### Scenario: Sin matches
- **GIVEN** un usuario sin matches
- **WHEN** abre «Matches»
- **THEN** ve un estado vacío que le anima a seguir explorando

### Requirement: Presentación de la cadena

La celebración, la lista de matches y el detalle SHALL mostrar las tres
viviendas de un match en cadena y quién entrega a quién; el detalle SHALL mostrar además
el precio de cada una.

#### Scenario: Celebración en triángulo
- **GIVEN** un «Me gusta» que crea un match en cadena
- **WHEN** responde la API
- **THEN** la celebración muestra tres casas en triángulo y explica «A tu casa le llega la de B, la tuya va a C»
