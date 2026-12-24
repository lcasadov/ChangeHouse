# Spec Delta

## ADDED Requirements

### Requirement: Auditoría de las consultas de datos personales

Cada consulta del panel que devuelve datos personales (usuarios, denuncias,
viviendas a moderar, lista de espera y su exportación, y el detalle de un match ajeno) SHALL dejar
una entrada `admin.read` en la auditoría, sin datos personales. Si la entrada no
se puede guardar, la consulta MUST NOT devolver los datos.

#### Scenario: Consultar los usuarios deja rastro
- **GIVEN** un admin en el panel
- **WHEN** consulta la lista de usuarios y recibe 3
- **THEN** la auditoría tiene una entrada `admin.read` con ese admin, la operación `adminListUsers` y el recuento 3

#### Scenario: Detalle de un match ajeno
- **GIVEN** un admin que no participa en un match
- **WHEN** consulta su detalle
- **THEN** la auditoría tiene una entrada `admin.read` con la operación `getMatch` y el identificador del match

#### Scenario: Sin auditoría no hay datos
- **GIVEN** que el registro de auditoría no está disponible
- **WHEN** un admin consulta la lista de denuncias
- **THEN** la API responde 500 y no devuelve ninguna denuncia

#### Scenario: Consultas sin datos personales
- **GIVEN** un admin en el panel
- **WHEN** consulta las métricas o la propia auditoría
- **THEN** no se añade ninguna entrada `admin.read`

#### Scenario: Exportar la lista de espera deja rastro
- **GIVEN** un admin en el panel
- **WHEN** exporta la lista de espera en CSV con 4 personas
- **THEN** la auditoría tiene una entrada `admin.read` con la operación `adminExportWaitlist` y el recuento 4
