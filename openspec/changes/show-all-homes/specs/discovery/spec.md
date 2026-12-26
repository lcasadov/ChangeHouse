## ADDED Requirements

### Requirement: Aviso de vivienda que no encaja

Cada tarjeta de una búsqueda desde una vivienda propia SHALL decir si esa vivienda encaja
con la zona, los filtros y el precio que busca el dueño de la otra. Si no encaja, la
tarjeta y el detalle SHALL mostrar el aviso «Tu casa no encaja con lo que busca su
dueño», también a los lectores de pantalla, y SHALL permitir el «Me gusta». El aviso
MUST NOT revelar qué busca el dueño.

#### Scenario: No encaja por el precio
- **GIVEN** mi ático de 900.000 € y una candidata cuyo dueño busca hasta 380.000 €
- **WHEN** veo su tarjeta
- **THEN** aparece el aviso, sin el precio que busca, y puedo darle «Me gusta»

#### Scenario: Encaja
- **GIVEN** una candidata cuyo dueño busca una vivienda como la mía
- **WHEN** veo su tarjeta
- **THEN** no aparece el aviso

#### Scenario: Dueño que no ha buscado nada
- **GIVEN** una candidata cuyo dueño no ha guardado preferencias
- **WHEN** consulto mis tarjetas
- **THEN** cuenta como que encaja

#### Scenario: Orden
- **GIVEN** una vivienda que no encaja publicada hoy y otra que encaja publicada ayer
- **WHEN** consulto mis tarjetas
- **THEN** la que encaja aparece primero

## MODIFIED Requirements

### Requirement: Viviendas compatibles en zona, características y precio

Desde una vivienda propia publicada, el descubrimiento SHALL devolver todas las
viviendas publicadas que cumplen mis preferencias efectivas, sea cual sea el tipo, el
tamaño o el valor de la mía y busque lo que busque su dueño. Su valor, que es el punto
medio de su rango, SHALL entrar en mi rango de precio. SHALL ordenarlas con las que
encajan en los dos sentidos primero y, dentro de cada grupo, de la más reciente a la
más antigua, y paginarlas por cursor.

#### Scenario: Compatibles en ambos sentidos
- **GIVEN** mi vivienda en Getafe que vale 200.000 € y busca en Leganés, y una vivienda en Leganés que vale 220.000 € cuyo dueño busca en Getafe
- **WHEN** busco hasta 230.000 € y el otro dueño no ha puesto precio
- **THEN** la vivienda de Leganés aparece en mis tarjetas sin aviso

#### Scenario: Su dueño no busca en mi zona
- **GIVEN** una vivienda que cumple mis preferencias cuyo dueño solo busca en Valencia
- **WHEN** consulto mis tarjetas desde mi vivienda de Getafe
- **THEN** esa vivienda aparece, marcada como que no encaja

#### Scenario: Precio fuera de mi rango
- **GIVEN** una vivienda candidata que vale 260.000 €
- **WHEN** busco hasta 230.000 €
- **THEN** no aparece en mis tarjetas

#### Scenario: Mi vivienda fuera de su rango
- **GIVEN** mi vivienda que vale 200.000 € y una candidata cuyo dueño busca desde 250.000 €
- **WHEN** consulto mis tarjetas sin haber puesto precio
- **THEN** esa vivienda aparece, marcada como que no encaja

#### Scenario: Todos los precios
- **GIVEN** que ni yo ni los dueños de las candidatas hemos puesto precio
- **WHEN** consulto mis tarjetas
- **THEN** aparecen viviendas de cualquier valor, cada una con la diferencia estimada

#### Scenario: Paginación
- **GIVEN** más viviendas compatibles que el tamaño de página
- **WHEN** pido la página siguiente con el cursor recibido
- **THEN** recibo las siguientes sin repetir ninguna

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
- **THEN** la vivienda de Sevilla aparece en mis tarjetas sin aviso

#### Scenario: Su dueño busca en otra provincia
- **GIVEN** la misma candidata, cuyo dueño solo busca en la provincia de Cádiz
- **WHEN** busco en la provincia de Sevilla
- **THEN** aparece, marcada como que no encaja

#### Scenario: Vivienda sin provincia
- **GIVEN** una vivienda cuya dirección no trae código postal
- **WHEN** alguien busca en su provincia
- **THEN** no aparece, pero sí al buscar en su municipio
