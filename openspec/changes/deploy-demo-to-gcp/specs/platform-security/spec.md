## ADDED Requirements

### Requirement: Despliegue completo del entorno

El despliegue SHALL aplicar las migraciones de la versión que se despliega antes de
publicar la API, y MUST NOT publicarla si fallan. La app web y la landing SHALL construirse
con la configuración del entorno. Un entorno que no es PROD SHALL pedir a los buscadores
que no lo indexen.

#### Scenario: Migraciones antes de la API
- **GIVEN** una versión con una migración nueva
- **WHEN** se despliega
- **THEN** la migración se aplica antes de publicar la API, y si falla la API anterior sigue en servicio

#### Scenario: La app usa la API del entorno
- **GIVEN** un despliegue en DES
- **WHEN** un usuario abre la app web
- **THEN** la app usa la API y el proyecto de Firebase de DES, sin emuladores

#### Scenario: DES fuera de los buscadores
- **GIVEN** la web y la app desplegadas en DES
- **WHEN** un buscador pide cualquiera de sus páginas
- **THEN** recibe la cabecera `X-Robots-Tag: noindex`

### Requirement: Datos de prueba en un entorno publicado

Los datos de prueba cargados en un entorno accesible desde internet SHALL usar
contraseñas propias de ese entorno, guardadas en el gestor de secretos, y la del
administrador SHALL ser distinta de las demás. La carga MUST NOT usar en la nube la
contraseña de los datos locales. La conexión a una base de datos accesible desde internet
SHALL ir cifrada y comprobar el certificado del servidor.

#### Scenario: Contraseña local rechazada en la nube
- **GIVEN** la carga apuntando a un proyecto de Google Cloud
- **WHEN** se le da la contraseña local, o la misma para el administrador y los demás
- **THEN** falla antes de crear ninguna cuenta

#### Scenario: Conexión a la base de datos autenticada
- **GIVEN** una cadena de conexión sin cifrado o que no comprueba el certificado
- **WHEN** se prepara el entorno
- **THEN** se corrige para exigir la comprobación del certificado antes de usarla
- **AND** la API y las migraciones no arrancan con una cadena remota sin corregir
