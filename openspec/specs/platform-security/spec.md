# platform-security Specification

## Purpose
Protecciones transversales de la plataforma ChangeHouse:
- cabeceras de seguridad de la web;
- reglas y almacenamiento iguales en todos los entornos;
- configuración obligatoria en la nube;
- registros sin datos personales;
- un despliegue que no ejecuta datos de entrada.

## Requirements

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

### Requirement: Reglas y almacenamiento desplegados en todos los entornos

Las reglas de Firestore y de Storage SHALL desplegarse en cada entorno (DES y
PROD) junto con la versión que se despliega. Los buckets de fotos SHALL crearse
por script con estas condiciones:
- los originales y las subidas del chat se borran automáticamente al día;
- el bucket público permite leer cada objeto pero MUST NOT permitir listar su
  contenido de forma anónima.

#### Scenario: Listado anónimo del bucket público
- **GIVEN** el bucket público de un entorno
- **WHEN** un cliente sin credenciales intenta listar su contenido
- **THEN** recibe un error de acceso, aunque puede leer una foto publicada por su URL

#### Scenario: Reglas en PROD
- **GIVEN** una promoción a PROD
- **WHEN** termina el despliegue
- **THEN** las reglas de Firestore y Storage de PROD son las del repositorio en esa versión

### Requirement: Configuración y registros seguros

En la nube la API MUST NOT arrancar sin los orígenes permitidos de la landing y de
la app. Los registros MUST NOT contener datos personales: ni parámetros de
búsqueda de la URL ni el detalle de los errores de la base de datos con valores
de filas.

#### Scenario: Falta un origen en la nube
- **GIVEN** la API en Cloud Run sin el origen de la app configurado
- **WHEN** arranca
- **THEN** falla al arrancar indicando la variable que falta

#### Scenario: Búsqueda de usuarios en los registros
- **GIVEN** un admin que busca usuarios por un prefijo de email
- **WHEN** se registra la petición
- **THEN** el registro contiene la ruta sin el texto buscado

### Requirement: Despliegue sin inyección

El workflow de despliegue MUST NOT interpolar datos de entrada en comandos. La
imagen que se promociona a PROD SHALL validarse contra el registro y el formato
de digest esperados antes de usarse, y la promoción a PROD SHALL permitirse solo
desde la rama de producción. Las acciones de terceros de los workflows SHALL
fijarse por SHA.

#### Scenario: Digest manipulado
- **GIVEN** una promoción a PROD lanzada a mano
- **WHEN** el campo de la imagen contiene texto que no es un digest del registro de DES
- **THEN** el workflow falla antes de desplegar nada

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
