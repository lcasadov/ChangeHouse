# Proposal

## Why

La auditoría de seguridad previa al lanzamiento (`harden-security-before-launch`,
#346) dejó cinco hallazgos de severidad baja fuera de su alcance (#387 a #391).
Antes del primer despliegue en GCP conviene cerrarlos: con varias instancias de
Cloud Run los límites de peticiones dejan de funcionar, una sesión revocada sigue
valiendo hasta una hora, se pueden crear cuentas con emails ajenos, las consultas
de datos personales del panel no dejan rastro y las cuentas de servicio tienen
más permisos de los necesarios.

## What Changes

- **Límites compartidos (#387).** Los contadores de `joinWaitlist`,
  `createReport`, `exportMyData` y las subidas de imágenes del chat pasan de la
  memoria del proceso a PostgreSQL, con las claves como hash.
- **Tokens revocados (#388).** Las operaciones de administración,
  `exportMyData` y `deleteMe` comprueban además que la sesión no esté revocada.
- **Email verificado (#389).** `submitHome` y `likeHome` exigen el email
  verificado: si no, 403 con `code: EMAIL_NOT_VERIFIED`, y la app lo explica y
  ofrece reenviar el enlace.
- **Auditoría de lecturas (#390).** Las consultas del panel con datos personales
  dejan una entrada `admin.read`; sin auditoría, no hay datos.
- **IAM mínimo (#391).** `bootstrap.sh` usa `run.developer`,
  `serviceAccountUser` solo sobre la cuenta de la API y un rol propio para FCM, y
  crea el servicio público. `deploy.yml` deja de pasar `--allow-unauthenticated`.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `platform-security`: límites de peticiones compartidos entre instancias y
  permisos mínimos de las cuentas de servicio.
- `authorization`: comprobación de la revocación en las operaciones sensibles y
  email verificado para publicar e iniciar matches.
- `admin`: auditoría de las consultas de datos personales.

## Impact

- `services/api`: puerto `RateLimiter` asíncrono con adaptador PostgreSQL,
  migración con la tabla nueva `rate_limit_hits`, banderas `checkRevoked` y
  `verifiedEmail` en la política central y auditoría de lectura en los casos de
  uso de administración.
- `apps/mobile`: tratamiento de `EMAIL_NOT_VERIFIED`; E2E con emails verificados.
- `infra/gcp/bootstrap.sh`, `.github/workflows/deploy.yml`, `docs/api/openapi.yaml`,
  `docs/rbac-matrix.md` y `docs/datamodel.md`.

## Out of scope

- Cloud Armor y Memorystore.
- Revocar sesiones al suspender una cuenta (la suspensión ya se comprueba en cada
  petición).
- Exigir el email verificado para el alta, los borradores o descartar.

## Trazabilidad

| Nivel | Decisión | Motivo |
|---|---|---|
| Epic | existente #347 | Capacidad principal `platform-security` (se reabre); relacionadas: `accounts` #59 (donde vive `authorization`) y `admin` #304 |
| Feature | nuevo | El change agrupa los cinco hallazgos aplazados |
| Story | existente #387, #388, #389, #390, #391 | Cada hallazgo ya tiene su issue y corresponde a un requisito del spec delta: se adoptan como Stories |
| Task | nuevo | Una por línea de `tasks.md` |

| Requirement | Decisión | Story Points | Prioridad |
|---|---|---|---|
| Límites de peticiones compartidos entre instancias | existente #387 | 5 | P2 |
| Autenticación de las peticiones | existente #388 | 2 | P2 |
| Email verificado para publicar e iniciar matches | existente #389 | 3 | P2 |
| Auditoría de las consultas de datos personales | existente #390 | 3 | P2 |
| Permisos mínimos de las cuentas de servicio | existente #391 | 3 | P2 |
