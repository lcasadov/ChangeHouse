# Spec Delta

## ADDED Requirements

### Requirement: Límites de peticiones compartidos entre instancias

Los límites de peticiones de la API SHALL contarse en un almacén compartido por
todas las instancias, sobre la última ventana de tiempo, de modo que valgan igual
con varias instancias y tras un reinicio. Una petición rechazada MUST NOT consumir
cupo. El almacén MUST NOT guardar en claro la IP ni el identificador de la cuenta.

Afecta al alta en la lista de espera, las denuncias, la exportación de datos y
las subidas de imágenes del chat, que siguen respondiendo 429 con `Retry-After`.

#### Scenario: Dos instancias comparten el límite
- **GIVEN** un límite de 5 exportaciones por hora y dos instancias de la API
- **WHEN** una cuenta pide 3 exportaciones a una instancia y 3 a la otra
- **THEN** la sexta petición recibe 429 con `Retry-After`

#### Scenario: El límite sobrevive a un reinicio
- **GIVEN** una IP que ya ha agotado el límite del alta en la lista de espera
- **WHEN** la API se reinicia y esa IP vuelve a intentarlo dentro de la ventana
- **THEN** recibe 429

#### Scenario: Una petición rechazada no consume cupo
- **GIVEN** un participante que agotó sus 30 subidas de imágenes del chat y ha recibido un 429
- **WHEN** la subida más antigua sale de la ventana de una hora
- **THEN** su siguiente petición se admite

#### Scenario: Sin datos personales en claro
- **GIVEN** peticiones limitadas por IP y por cuenta
- **WHEN** se consulta el almacén de los límites
- **THEN** solo contiene hashes de las claves y fechas, sin IP ni identificadores

#### Scenario: Purga de entradas caducadas
- **GIVEN** entradas de límites con más de 24 horas
- **WHEN** se ejecuta la tarea de retención
- **THEN** esas entradas se borran

### Requirement: Permisos mínimos de las cuentas de servicio

El aprovisionamiento de cada entorno de GCP SHALL conceder a cada cuenta de
servicio solo los permisos que necesita para su función, nunca roles de
administración sobre el proyecto. El despliegue MUST NOT modificar la política
IAM del servicio: el acceso público de la API se concede una sola vez al
aprovisionar el entorno.

#### Scenario: La cuenta de despliegue no administra Cloud Run
- **GIVEN** el script de aprovisionamiento de un entorno
- **WHEN** concede los roles de la cuenta de despliegue
- **THEN** le da `roles/run.developer` y `roles/iam.serviceAccountUser` solo sobre la cuenta de la API, nunca `roles/run.admin`

#### Scenario: Notificaciones con un rol limitado
- **GIVEN** el script de aprovisionamiento de un entorno
- **WHEN** concede los roles de la cuenta de la API
- **THEN** usa un rol propio con el permiso `cloudmessaging.messages.create` y no `roles/firebasecloudmessaging.admin`

#### Scenario: El despliegue no cambia el acceso público
- **GIVEN** el workflow de despliegue de DES o PROD
- **WHEN** despliega una revisión nueva de la API
- **THEN** no pasa `--allow-unauthenticated` y la API sigue accesible por la política concedida al aprovisionar
