## MODIFIED Requirements

### Requirement: Detalle del match para sus participantes

Los participantes de un match (y un `admin`) SHALL ver su detalle: las viviendas
con todas sus fotos y su precio, el nombre visible de cada participante y el aviso de que
la compensación se acuerda entre las partes. La dirección postal exacta de
cada vivienda que se entrega SHALL mostrarse solo mientras el match está `open` o
`confirmed` y a quien no se ha retirado. En un match `closed` el detalle MUST NOT
incluir direcciones exactas ni teléfonos. Para cualquier otro usuario el match
MUST responder como inexistente (RN-08).

#### Scenario: Participante ve el detalle
- **GIVEN** un match abierto entre mi vivienda y otra
- **WHEN** abro su detalle
- **THEN** veo la dirección exacta de la otra vivienda, su galería completa, su precio y el nombre del otro participante

#### Scenario: Match cerrado sin datos de contacto
- **GIVEN** un match que se cerró porque un participante se retiró
- **WHEN** cualquiera de sus participantes abre su detalle
- **THEN** ve las viviendas, los nombres y los precios, pero ninguna dirección exacta ni ningún teléfono, y un aviso de que el match está cerrado

#### Scenario: Usuario ajeno
- **GIVEN** un match en el que no participo
- **WHEN** consulto su identificador
- **THEN** la API responde 404
