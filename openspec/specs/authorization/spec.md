# authorization Specification

## Purpose
Control de acceso de la API de ChangeHouse: quién es quien hace cada petición y
qué puede hacer, decidido siempre en el servidor y denegado por defecto.

## Requirements

### Requirement: Autenticación de las peticiones

La API SHALL verificar el ID token de Firebase de cada petición a una operación
protegida y SHALL responder 401 en formato `Problem`, sin detallar el motivo,
cuando falta, es inválido o ha caducado; MUST NOT registrar el token. En las
operaciones sensibles (las de administración, la exportación de datos y la
eliminación de la cuenta) SHALL comprobar además que la sesión no se ha revocado
y SHALL responder 401 si lo está.

#### Scenario: Petición sin token
- **GIVEN** una operación protegida
- **WHEN** llega una petición sin cabecera `Authorization`
- **THEN** la API responde 401 en formato `Problem` sin indicar el motivo

#### Scenario: Token caducado o manipulado
- **GIVEN** un token caducado o con la firma alterada
- **WHEN** se usa en una petición
- **THEN** la API responde 401 y el registro no contiene el token

#### Scenario: Única operación pública
- **GIVEN** la operación de alta en la lista de espera
- **WHEN** llega sin token
- **THEN** se procesa con normalidad

#### Scenario: Sesión revocada en una operación sensible
- **GIVEN** un admin cuyas sesiones se han revocado y que conserva un ID token aún no caducado
- **WHEN** usa ese token para consultar los usuarios del panel
- **THEN** la API responde 401

#### Scenario: Sesión revocada en una operación no sensible
- **GIVEN** un usuario cuyas sesiones se han revocado y que conserva un ID token aún no caducado
- **WHEN** usa ese token para listar sus viviendas
- **THEN** la API responde con normalidad hasta que el token caduque

### Requirement: Roles y denegación por defecto

La API SHALL decidir cada operación en un único punto de autorización a partir
del rol del usuario —`seeker` u `owner`, derivados de si tiene vivienda
publicada; `agency` o `admin`, asignados— y de su relación con el recurso;
toda operación sin regla explícita MUST denegarse; y la decisión SHALL coincidir
celda a celda con `docs/rbac-matrix.md`.

#### Scenario: Operación sin regla
- **GIVEN** una operación de la API sin regla en la política de autorización
- **WHEN** cualquier usuario autenticado la invoca
- **THEN** la API la deniega

#### Scenario: Endpoint de administración sin el rol
- **GIVEN** un usuario con rol `seeker` u `owner`
- **WHEN** invoca una operación `/admin/*`
- **THEN** recibe 403 en formato `Problem` y queda registrada la denegación con su `correlationId`

#### Scenario: La matriz se cumple entera
- **GIVEN** la matriz de permisos como datos (operación, actor, resultado esperado)
- **WHEN** se ejecuta la prueba que la recorre
- **THEN** cada operación implementada devuelve el resultado esperado para cada actor, y una operación implementada sin filas hace fallar la prueba

#### Scenario: El cliente no fija roles
- **GIVEN** un usuario autenticado
- **WHEN** envía en su alta un campo de rol o de estado
- **THEN** la API lo rechaza con 400 y su rol no cambia

### Requirement: Email verificado para publicar e iniciar matches

La API SHALL exigir un email verificado para publicar una vivienda y para dar me
gusta a una vivienda, que es lo que inicia un match; sin él SHALL responder 403
con `code: EMAIL_NOT_VERIFIED`. Darse de alta, editar el perfil, preparar
borradores y descartar MUST NOT exigirlo. Una cuenta suspendida SHALL seguir
recibiendo `ACCOUNT_SUSPENDED`. La app SHALL explicar el motivo y ofrecer
reenviar el enlace de verificación.

#### Scenario: Publicar sin email verificado
- **GIVEN** una persona registrada con email y contraseña que no ha verificado su email y tiene un borrador completo
- **WHEN** lo envía a publicar
- **THEN** la API responde 403 con `code: EMAIL_NOT_VERIFIED` y la vivienda sigue en borrador

#### Scenario: Me gusta sin email verificado
- **GIVEN** un `owner` cuyo email no está verificado
- **WHEN** da me gusta a una vivienda del descubrimiento
- **THEN** la API responde 403 con `code: EMAIL_NOT_VERIFIED` y no se guarda la decisión

#### Scenario: Con el email verificado
- **GIVEN** una persona con el email verificado y un borrador completo
- **WHEN** lo envía a publicar
- **THEN** la vivienda queda publicada

#### Scenario: Preparar un borrador sin verificar
- **GIVEN** una persona dada de alta que no ha verificado su email
- **WHEN** crea un borrador de vivienda
- **THEN** la API lo guarda con normalidad

#### Scenario: La app explica el motivo
- **GIVEN** una persona sin el email verificado en el detalle de su borrador completo
- **WHEN** pulsa «Publicar» y la API responde `EMAIL_NOT_VERIFIED`
- **THEN** la app le explica que debe confirmar su email y le ofrece reenviar el enlace
