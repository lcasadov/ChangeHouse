## ADDED Requirements

### Requirement: Acceso a la app desde la web

La landing SHALL mostrar en la cabecera de todas sus páginas un acceso a la app
para entrar o crear una cuenta cuando la dirección de la app esté configurada. Si
no lo está, MUST NOT mostrar un acceso que no lleve a ninguna parte.

#### Scenario: Llegar a la app desde la portada
- **GIVEN** un visitante sin sesión en la página principal
- **WHEN** activa «Entrar o crear cuenta» en la cabecera
- **THEN** se abre la app en su bienvenida, donde puede crear una cuenta o entrar con la suya

#### Scenario: Acceso en las demás páginas
- **GIVEN** un visitante en una guía o en una página legal
- **WHEN** mira la cabecera
- **THEN** encuentra el mismo acceso a la app

#### Scenario: Acceso en el móvil
- **GIVEN** una pantalla de 320 a 480 px de ancho
- **WHEN** se carga la portada
- **THEN** el acceso se ve como «Entrar», mide al menos 44 px de alto y no provoca desplazamiento horizontal

#### Scenario: App sin dirección configurada
- **GIVEN** una construcción para publicar sin la dirección de la app
- **WHEN** se abre cualquier página
- **THEN** la cabecera no muestra el acceso y la lista de espera sigue disponible
