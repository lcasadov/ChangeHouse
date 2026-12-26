## MODIFIED Requirements

### Requirement: Cabeceras de seguridad de la web

La app web y la landing SHALL servirse con una `Content-Security-Policy` que solo
permita los orígenes propios, la API, Firebase, el almacenamiento de fotos y
Sentry, y que prohíba la incrustación (`frame-ancestors 'none'`). La app web SHALL
poder incrustar además el mapa de Google, y ningún otro marco. También SHALL
servirse con `X-Frame-Options: DENY`.

#### Scenario: Incrustar la app en otra página
- **GIVEN** una página de otro dominio
- **WHEN** intenta mostrar la app web en un iframe
- **THEN** el navegador lo bloquea por las cabeceras recibidas

#### Scenario: La app funciona con la política
- **GIVEN** la app web servida con la política
- **WHEN** un usuario inicia sesión, ve tarjetas con fotos, abre una ficha con mapa y abre un chat
- **THEN** todo funciona sin violaciones de la política en la consola
