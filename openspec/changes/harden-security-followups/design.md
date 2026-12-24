# Design

## Context

Los cinco hallazgos vienen de la auditoría de `harden-security-before-launch`
(#346) y se aplazaron con la indicación de abrir un change propio. Estado actual
observado en el código:

- **Límites.** `joinWaitlist`, `createReport` y `exportMyData` usan
  `@fastify/rate-limit` con su almacén en memoria (`routes/waitlist.ts`,
  `routes/reports.ts`, `routes/account-data.ts`). Las subidas de imágenes del chat
  usan `SlidingWindowRateLimiter` (`infrastructure/rate-limit/`), también en
  memoria y detrás del puerto síncrono `UploadRateLimiter`. Con N instancias de
  Cloud Run el límite efectivo es N veces el declarado.
- **Revocación.** `FirebaseIdentityVerifier.verify` llama a
  `verifyIdToken(token)` sin `checkRevoked`. La autenticación y la autorización
  viven en un único punto, `registerSecurity` (`authorization/security.ts`), que
  consulta la política por `operationId` (`authorization/policy.ts`).
- **Email.** `VerifiedIdentity.emailVerified` ya existe, pero solo lo usan las
  notificaciones por email. La app ya muestra `VerifyEmailBanner` con «Reenviar
  enlace» a quien no ha verificado.
- **Auditoría.** `audit_log` es de solo inserción, con `action` de texto libre y
  `detail` para recuentos (nunca datos personales). Las acciones del panel ya se
  auditan; las lecturas no.
- **IAM.** `bootstrap.sh` concede a la cuenta `deployer` `run.admin` e
  `iam.serviceAccountUser` sobre el proyecto, y a la cuenta `api`
  `firebasecloudmessaging.admin`. Los permisos de Storage ya están por bucket.
  `deploy.yml` despliega con `--allow-unauthenticated`, que exige
  `run.services.setIamPolicy`.

## Goals / Non-Goals

**Goals:**

- Que cada límite de peticiones valga lo mismo con una o con varias instancias.
- Que una sesión revocada no sirva para las operaciones sensibles.
- Que sin email verificado no se pueda publicar ni iniciar matches.
- Que toda lectura de datos personales desde el panel quede auditada.
- Que las cuentas de servicio tengan los permisos mínimos para su función.

**Non-Goals:**

- Cloud Armor o Memorystore: no hay presupuesto ni tráfico que lo justifique.
- Revocar las sesiones al suspender una cuenta: la suspensión ya se comprueba en
  cada petición contra la base de datos.
- Exigir el email verificado para darse de alta, preparar borradores o
  descartar.
- Auditar lecturas que no devuelven datos personales (`adminGetMetrics`,
  `adminListAuditLog`).

## Decisions

### D1. Límites en PostgreSQL con ventana deslizante

Una tabla `rate_limit_hits (key_hash text, at timestamptz)` con índice
`(key_hash, at)`. Cada petición, en una transacción:

1. `pg_advisory_xact_lock(hashtext(key_hash))` serializa las peticiones de la
   misma clave entre instancias.
2. Borra las entradas de esa clave fuera de la ventana.
3. Cuenta las restantes. Si llegan al límite, rechaza con
   `retryAfterSeconds = ceil((más antigua + ventana − ahora) / 1000)`, sin
   insertar: **una petición rechazada no consume cupo**, como hoy.
4. Si caben, inserta la nueva entrada.

`key_hash` es el SHA-256 de `<ámbito>:<clave>` (p. ej. `waitlist:<ip>`): la tabla
no guarda IP ni identificadores en claro.

El puerto `UploadRateLimiter` pasa a llamarse `RateLimiter` y su `hit` devuelve
una promesa. Un adaptador `PostgresRateLimitStore` implementa la interfaz de
almacén de `@fastify/rate-limit` (`incr` y `child`) sobre el mismo limitador, de
modo que las tres rutas conservan su configuración actual y solo cambian de
almacén. La tarea de retención borra las entradas de más de 24 horas, que
superan la ventana más larga (1 hora).

Alternativas descartadas:

- **Ventana fija con un contador por clave.** Más barata, pero en el borde de la
  ventana admite el doble del límite, y el spec del chat habla de «la última
  hora».
- **Memorystore (Redis).** Unos 35 €/mes como mínimo para un volumen de
  peticiones limitadas muy bajo.
- **Cloud Armor.** Solo ve IP, no usuarios, y no sirve para los límites por
  cuenta.

### D2. Revocación solo en las operaciones sensibles

La regla de la política admite `checkRevoked: true`. La llevan todas las
operaciones `admin*`, `exportMyData` y `deleteMe`. `registerSecurity` consulta la
regla **antes** de autenticar y pasa la opción a `authenticate(token, {
checkRevoked })`, que llega a `verifyIdToken(token, true)`. Un token revocado
lanza `auth/id-token-revoked`, que ya se traduce a `InvalidTokenError` y, por
tanto, a 401.

Alternativa descartada: comprobar la revocación en todas las peticiones. Añade
una consulta a Firebase Auth por petición (decenas de milisegundos) sin
beneficio claro en operaciones de solo lectura de los propios datos.

### D3. Email verificado como bandera de la política

La regla admite `verifiedEmail: true`, que llevan `submitHome` y `likeHome`.
`decide` deniega con 403 y `code: EMAIL_NOT_VERIFIED` si
`principal.identity.emailVerified` es falso. El orden de las comprobaciones es:
rol, suspensión y email; una cuenta suspendida sigue recibiendo
`ACCOUNT_SUSPENDED`.

Las cuentas de Google y Apple llegan con `email_verified: true`, así que solo
afecta al registro con email y contraseña.

La app reconoce `EMAIL_NOT_VERIFIED` en el cliente HTTP. Al publicar o al dar me
gusta muestra un mensaje que explica el motivo, con las acciones del banner
existente («Reenviar enlace» y «Ya lo he confirmado»). Así no hay que adelantar
la comprobación al cliente, que nunca decide permisos.

Los E2E y la semilla marcan los emails como verificados en el emulador de Auth
(`accounts:update` con `emailVerified: true`), como ya hace
`scripts/seed-demo.mjs`.

### D4. Auditoría de lecturas en los casos de uso

Las lecturas con datos personales son `adminListUsers`, `adminListReports`,
`adminExportWaitlist` (CSV de la lista de espera),
`adminListHomes`, `adminListWaitlist` y `getMatch` cuando lo pide un admin que no
participa en el match. Cada caso de uso, tras leer y antes de devolver, registra:

- `action: 'admin.read'`, `actorId`: el admin.
- `entity`: el `operationId` (p. ej. `adminListUsers`).
- `entityId`: el identificador del recurso si es uno solo (el match); si no,
  nulo.
- `detail: { count }`: cuántos elementos devuelve. Nunca filtros ni datos
  personales.

Si guardar la entrada falla, el error se propaga y la API responde 500 sin
datos. La responsabilidad proactiva del RGPD pide poder demostrar quién accedió;
una lectura que no deja rastro no debe ocurrir.

Alternativa descartada: un hook genérico en Fastify por `operationId`. No conoce
el recuento ni si el admin participa en el match, y pondría lógica en el
adaptador.

### D5. Permisos mínimos y servicios creados en el bootstrap

`bootstrap.sh`:

- Cuenta `deployer`: `roles/run.developer` en lugar de `roles/run.admin`, e
  `roles/iam.serviceAccountUser` **sobre la cuenta `api`**
  (`gcloud iam service-accounts add-iam-policy-binding`), no sobre el proyecto.
- Cuenta `api`: un rol propio `fcmSender` con el único permiso
  `cloudmessaging.messages.create`, en lugar de `firebasecloudmessaging.admin`.
- Crea el servicio `api` de Cloud Run, si no existe, con la imagen provisional
  pública `us-docker.pkg.dev/cloudrun/container/hello` y la cuenta `api`, y le
  concede `roles/run.invoker` a `allUsers`. Lo ejecuta una persona con permisos
  de propietario, una sola vez por entorno.

`deploy.yml` quita `--allow-unauthenticated` en DES y PROD: la política IAM del
servicio se conserva entre revisiones, así que el despliegue ya no necesita
cambiarla.

## Risks / Trade-offs

- **Latencia de los límites.** Una transacción más en cuatro operaciones poco
  frecuentes. Asumible.
- **Bloqueo consultivo por clave.** Solo serializa peticiones de la misma clave.
  Con el tráfico previsto no hay contención.
- **Revocación.** Unos 50 ms más en las operaciones sensibles, que son poco
  frecuentes.
- **Usuarios ya registrados sin verificar.** Al desplegar, quien no haya
  verificado no podrá publicar ni dar me gusta hasta hacerlo. Hoy no hay usuarios
  reales: el riesgo es nulo.
- **Primer despliegue.** Si alguien despliega sin haber ejecutado el nuevo
  `bootstrap.sh`, el servicio no existe y `run.developer` lo crea privado. Se
  documenta en `infra/gcp` y en el despliegue.

## Migration Plan

1. Migración de Drizzle que crea `rate_limit_hits` y su índice. No toca tablas
   existentes; se puede revertir con `DROP TABLE`.
2. Desplegar la API: los límites en memoria desaparecen, y los contadores
   empiezan vacíos.
3. En cada entorno de GCP, volver a ejecutar `bootstrap.sh` (es idempotente) y
   retirar a mano los roles antiguos (`run.admin`, `serviceAccountUser` del
   proyecto y `firebasecloudmessaging.admin`) si ya se concedieron. Hoy ningún
   entorno existe todavía, así que basta con el script nuevo.

## Open Questions

Ninguna. Las decisiones de producto (qué operaciones exigen el email verificado
y cuáles comprueban la revocación) siguen la propuesta de los issues.
