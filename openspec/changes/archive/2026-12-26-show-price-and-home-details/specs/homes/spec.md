## ADDED Requirements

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

## MODIFIED Requirements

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
