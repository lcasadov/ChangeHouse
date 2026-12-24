# Tasks

## 1. Límites de peticiones compartidos

- [x] T1 Escribir las pruebas del limitador en PostgreSQL (integración con Testcontainers): dos instancias del limitador sobre la misma base comparten el cupo; una petición rechazada no consume cupo y devuelve `retryAfterSeconds`; la tabla solo guarda hashes; la purga borra las entradas de más de 24 horas. Y las de rutas: dos apps sobre la misma base agotan juntas el límite de `exportMyData`, y el del alta en la lista de espera sobrevive a recrear la app. Comprobar que fallan. ref: Límites de peticiones compartidos entre instancias · est: 3h · disc: qa
  - GIVEN dos limitadores sobre la misma base con límite 5 WHEN se piden 3 en cada uno THEN el sexto se rechaza con `retryAfterSeconds` mayor que 0
- [x] B1 Crear la migración de `rate_limit_hits`, el puerto asíncrono `RateLimiter`, el adaptador `PostgresRateLimiter`, el almacén `PostgresRateLimitStore` para `@fastify/rate-limit`, conectarlos en `waitlist`, `reports`, `account-data` y las subidas del chat, y añadir la purga a la tarea de retención. Verificar que pasan las pruebas de T1 y las existentes de límites. ref: Límites de peticiones compartidos entre instancias · est: 5h · disc: back
  - GIVEN la API arrancada sobre PostgreSQL WHEN se supera el límite de denuncias THEN responde 429 con `Retry-After` y la tabla tiene una entrada por petición admitida

## 2. Revocación de sesiones

- [ ] T2 Escribir las pruebas de la revocación: `FirebaseIdentityVerifier` pasa `checkRevoked` a `verifyIdToken` solo cuando se pide; `registerSecurity` lo pide para las reglas con `checkRevoked`; con el emulador de Auth, tras revocar las sesiones de un admin, `adminListUsers` y `exportMyData` responden 401 y `listMyHomes` sigue respondiendo. Comprobar que fallan. ref: Autenticación de las peticiones · est: 2h · disc: qa
  - GIVEN un token de un usuario con las sesiones revocadas WHEN llama a una operación con `checkRevoked` THEN recibe 401
- [ ] B2 Añadir `checkRevoked` a la política (todas las `admin*`, `exportMyData` y `deleteMe`) y llevar la opción desde `registerSecurity` hasta `verifyIdToken`. Verificar que pasan las pruebas de T2. ref: Autenticación de las peticiones · est: 2h · disc: back
  - GIVEN la política del proyecto WHEN se recorren las operaciones de administración THEN todas tienen `checkRevoked`

## 3. Email verificado

- [ ] T3 Escribir las pruebas de la API: `submitHome` y `likeHome` con un email sin verificar responden 403 `EMAIL_NOT_VERIFIED` sin cambiar nada; con el email verificado funcionan; `createHome` y `dismissHome` no lo exigen; una cuenta suspendida sigue recibiendo `ACCOUNT_SUSPENDED`. Añadir las filas a `test/authorization/rbac-matrix.json`. Comprobar que fallan. ref: Email verificado para publicar e iniciar matches · est: 2h · disc: qa
  - GIVEN un owner sin email verificado WHEN da me gusta THEN recibe 403 `EMAIL_NOT_VERIFIED` y no hay decisión guardada
- [ ] B3 Añadir `verifiedEmail` a la política (`submitHome` y `likeHome`) y la denegación `EMAIL_NOT_VERIFIED` en `decide`, y actualizar `docs/api/openapi.yaml` y `docs/rbac-matrix.md`. Verificar que pasan las pruebas de T3. ref: Email verificado para publicar e iniciar matches · est: 2h · disc: back
  - GIVEN una cuenta suspendida y sin email verificado WHEN publica THEN recibe `ACCOUNT_SUSPENDED`
- [x] T4 Escribir las pruebas de flujo de la app: al publicar o dar me gusta con la respuesta `EMAIL_NOT_VERIFIED`, la app explica que hay que confirmar el email y ofrece «Reenviar enlace» y «Ya lo he confirmado». Comprobar que fallan. ref: Email verificado para publicar e iniciar matches · est: 2h · disc: qa
  - GIVEN un borrador completo y un email sin verificar WHEN pulsa «Publicar» THEN ve el mensaje de confirmar el email con «Reenviar enlace»
- [x] F1 Reconocer `EMAIL_NOT_VERIFIED` en el cliente HTTP y mostrar el mensaje con las acciones de verificación al publicar y al dar me gusta, con los textos en `es-ES` y el doble `fake-backend`. Verificar que pasan las pruebas de T4. ref: Email verificado para publicar e iniciar matches · est: 3h · disc: front
  - GIVEN el mensaje de email sin verificar WHEN pulsa «Reenviar enlace» THEN la app pide el reenvío del enlace
- [ ] T5 Marcar como verificado el email de los usuarios de los E2E de la app web en el emulador de Auth (`e2e/support/api.ts`) y comprobar que los E2E pasan. ref: Email verificado para publicar e iniciar matches · est: 1h · disc: qa
  - GIVEN la suite E2E de la app web WHEN se ejecuta con la API nueva THEN pasan todos los escenarios

## 4. Auditoría de lecturas del panel

- [x] T6 Escribir las pruebas de aplicación e integración: `adminListUsers`, `adminListReports`, `adminListHomes`, `adminListWaitlist` y `getMatch` pedido por un admin ajeno al match dejan una entrada `admin.read` con el admin, la operación, el recurso cuando es uno y el recuento; si la auditoría falla, la consulta falla sin datos; `adminGetMetrics`, `adminListAuditLog` y `getMatch` de un participante no auditan. Comprobar que fallan. ref: Auditoría de las consultas de datos personales · est: 3h · disc: qa
  - GIVEN un admin WHEN consulta la lista de espera y recibe 2 THEN existe la entrada `admin.read` con `detail.count` 2
- [x] B4 Registrar `admin.read` en los casos de uso de esas consultas con el puerto `AuditLog`. Verificar que pasan las pruebas de T6. ref: Auditoría de las consultas de datos personales · est: 3h · disc: back
  - GIVEN la auditoría caída WHEN un admin lista los usuarios THEN la API responde 500

## 5. Permisos IAM

- [x] T7 Escribir las comprobaciones de `scripts/platform-security.test.mjs`: `bootstrap.sh` no concede `run.admin` ni `serviceAccountUser` sobre el proyecto, concede `run.developer` y `serviceAccountUser` sobre la cuenta de la API, crea el rol `fcmSender` y no usa `firebasecloudmessaging.admin`, crea el servicio `api` con acceso público; `deploy.yml` no pasa `--allow-unauthenticated`. Comprobar que fallan. ref: Permisos mínimos de las cuentas de servicio · est: 2h · disc: qa
  - GIVEN `deploy.yml` WHEN se busca `--allow-unauthenticated` THEN no aparece
- [x] D1 Ajustar `infra/gcp/bootstrap.sh` y `.github/workflows/deploy.yml`, y documentar en el despliegue que el bootstrap crea el servicio. Verificar que pasan las comprobaciones de T7. ref: Permisos mínimos de las cuentas de servicio · est: 3h · disc: devops
  - GIVEN un entorno sin servicio `api` WHEN se ejecuta `bootstrap.sh` THEN el servicio existe con la imagen provisional y `allUsers` como invocador

## 6. Cierre

- [ ] D2 Actualizar `docs/datamodel.md` con `rate_limit_hits`, ejecutar la puerta de calidad completa (formato, lint, tipos, cobertura, build, integración, scripts y E2E de la app web) y sincronizar el plan. ref: Límites de peticiones compartidos entre instancias · est: 2h · disc: docs
  - GIVEN la rama del change WHEN se ejecuta la puerta completa THEN todo pasa con la cobertura del código nuevo por encima del 80 %
