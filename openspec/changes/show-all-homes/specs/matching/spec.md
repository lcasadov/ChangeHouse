## MODIFIED Requirements

### Requirement: Match directo

Al registrar un «Me gusta» de la vivienda A a la vivienda B, el sistema SHALL
crear un match directo si B ya tenía un «Me gusta» hacia A y ambas viviendas
siguen publicadas. La zona, los filtros y el precio de las preferencias de sus dueños
MUST NOT impedirlo: un «Me gusta» recíproco es suficiente. La creación SHALL ocurrir en
la misma transacción que el «Me gusta» y la respuesta SHALL incluir el match.

#### Scenario: Me gusta recíproco compatible
- **GIVEN** la vivienda B ya dio «Me gusta» a la vivienda A y el valor de cada una entra en el rango de precio del otro
- **WHEN** el dueño de A da «Me gusta» a B
- **THEN** la respuesta incluye un match directo con A y B, en estado `open`

#### Scenario: Me gusta recíproco incompatible
- **GIVEN** la vivienda B ya dio «Me gusta» a A, y B vale más que el precio máximo del dueño de A
- **WHEN** el dueño de A da «Me gusta» a B
- **THEN** se crea igualmente el match directo, con la compensación de cada uno

#### Scenario: Vivienda ya no publicada
- **GIVEN** la vivienda B dio «Me gusta» a A y después se pausó
- **WHEN** el dueño de A da «Me gusta» a B
- **THEN** no se crea ningún match

### Requirement: Match en cadena de tres

Al registrar un «Me gusta» de X a Y, si no se forma un match directo, el sistema SHALL
crear un match en cadena con una vivienda Z distinta de X e Y tal que Y tiene «Me gusta»
hacia Z y Z hacia X, las tres viviendas están publicadas y pertenecen a tres
propietarios distintos, sin exigir que el precio encaje. Cada «Me gusta» SHALL crear
como mucho un match, y MUST NOT formar ciclos de más de tres viviendas (RN-05) ni
duplicar un ciclo ya existente.

#### Scenario: Cadena compatible
- **GIVEN** B tiene «Me gusta» a C, C tiene «Me gusta» a A y cada uno recibe una vivienda dentro de su rango de precio
- **WHEN** el dueño de A da «Me gusta» a B
- **THEN** se crea un match en cadena con A, B y C, cuya suma de compensaciones es 0

#### Scenario: Un eslabón incompatible
- **GIVEN** la misma cadena, pero A vale menos que el precio mínimo del dueño de C
- **WHEN** el dueño de A da «Me gusta» a B
- **THEN** se crea igualmente el match en cadena

#### Scenario: Nunca más de tres
- **GIVEN** un grafo de «Me gusta» que solo forma un ciclo de cuatro viviendas
- **WHEN** se registra el «Me gusta» que lo cierra
- **THEN** no se crea ningún match

#### Scenario: Directo y en cadena a la vez
- **GIVEN** un «Me gusta» que cierra a la vez un ciclo de dos y uno de tres
- **WHEN** se registra
- **THEN** se crea solo el match directo, una sola vez, y la cadena no se crea con ese «Me gusta»
