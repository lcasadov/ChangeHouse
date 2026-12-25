## ADDED Requirements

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
- **THEN** la vivienda de Sevilla aparece en mis tarjetas

#### Scenario: Su dueño busca en otra provincia
- **GIVEN** la misma candidata, cuyo dueño solo busca en la provincia de Cádiz
- **WHEN** busco en la provincia de Sevilla
- **THEN** no aparece

#### Scenario: Vivienda sin provincia
- **GIVEN** una vivienda cuya dirección no trae código postal
- **WHEN** alguien busca en su provincia
- **THEN** no aparece, pero sí al buscar en su municipio
