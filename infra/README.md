# Infraestructura de ChangeHouse

## Local (lo que se usa hoy)

| Pieza | Cómo |
|---|---|
| PostgreSQL 17 + PostGIS y Cloud Storage simulado | `pnpm infra:up` (Docker Compose: PostgreSQL en el puerto 5432 y `fake-gcs-server` en el 4443, con los buckets `changehouse-photos-private` y `changehouse-photos-public` de `infra/fake-gcs`) · `pnpm infra:down` |
| Firebase Auth, Firestore, Storage | `pnpm emulators` (proyecto `demo-changehouse`, UI en http://localhost:4000). Requiere Java 11+ |
| Variables de la API | `services/api/.env.example` → copia a `services/api/.env` |

El proyecto `demo-changehouse` es un proyecto de demostración de Firebase: los
emuladores funcionan sin cuenta de Google Cloud y nada sale de la máquina.

## DES y PROD (Google Cloud + Firebase, `europe-southwest1`)

Preparado, **sin ejecutar** hasta que exista la cuenta de Google Cloud con facturación.

```bash
gcloud auth login
gcloud billing accounts list      # OPEN debe ser True
BILLING_ACCOUNT=XXXXXX-XXXXXX-XXXXXX ./infra/gcp/bootstrap.sh des
BILLING_ACCOUNT=XXXXXX-XXXXXX-XXXXXX ./infra/gcp/bootstrap.sh prod
```

La primera vez, entra en https://console.firebase.google.com con la misma cuenta y acepta
sus condiciones: sin eso, Google no deja añadir Firebase al proyecto. Si el id
`changehouse-des` está cogido, elige otro: `PROJECT=<id> … bootstrap.sh des`.

Las direcciones son las de Firebase Hosting, con HTTPS y sin dominio propio:
`https://<proyecto>.web.app` (web) y `https://<proyecto>-app.web.app` (app).

El script es idempotente y crea: proyecto, APIs, Firebase y Firestore,
Artifact Registry, los buckets de fotos (el privado borra `originals/` y
`chat-uploads/` al día; el público permite leer cada objeto pero no listarlo, con
`roles/storage.legacyObjectReader`), Cloud SQL (PostgreSQL 17, copias diarias), contraseña en
Secret Manager, la clave de cifrado de las direcciones, las dos claves de Google Places,
las variables de la API, cuentas de servicio con permisos mínimos, Workload Identity
Federation limitado al repositorio y al environment de GitHub, y una alerta de
presupuesto (RNF-53). Al terminar imprime las variables que hay que dar de alta
en el GitHub Environment correspondiente.

Permisos de las cuentas de servicio (mínimo privilegio):

- El **deployer** tiene `roles/run.developer` (despliega revisiones, no cambia la
  política IAM) y `roles/iam.serviceAccountUser` **solo sobre la cuenta de la API**,
  que es la que usa `--service-account`. Ya no tiene `roles/run.admin` ni
  `serviceAccountUser` a nivel de proyecto.
- La **API** envía notificaciones con el rol propio `fcmSender` del proyecto
  (solo `cloudmessaging.messages.create`), no con `roles/firebasecloudmessaging.admin`.
- El bootstrap **crea el servicio `api` de Cloud Run** con una imagen provisional
  (`us-docker.pkg.dev/cloudrun/container/hello`) y concede `roles/run.invoker` a
  `allUsers` sobre él. Por eso `deploy.yml` ya no usa `--allow-unauthenticated`.
  **Hay que (re)ejecutar el bootstrap de cada entorno antes del primer despliegue**:
  sin el servicio previo, el deployer no podría exponerlo públicamente.
- Si una política de organización restringe `allUsers` (Domain Restricted Sharing),
  la concesión de `run.invoker` fallará: hay que ajustarla antes.

Si los roles antiguos ya se habían concedido, el bootstrap no los retira. Quítalos a mano
(con una cuenta con permisos de IAM), por cada entorno:

```bash
P=changehouse-des   # o changehouse-prod
gcloud projects remove-iam-policy-binding $P --member=serviceAccount:deployer@$P.iam.gserviceaccount.com --role=roles/run.admin
gcloud projects remove-iam-policy-binding $P --member=serviceAccount:deployer@$P.iam.gserviceaccount.com --role=roles/iam.serviceAccountUser
gcloud projects remove-iam-policy-binding $P --member=serviceAccount:api@$P.iam.gserviceaccount.com --role=roles/firebasecloudmessaging.admin
```

La **API** puede además borrar cuentas de Auth con el rol propio `accountRemover` (solo
`firebaseauth.users.delete`), para que cada persona pueda eliminar la suya.

Las variables que imprime el script alimentan la CSP de Hosting
(`scripts/hosting-csp.mjs`) y la configuración que se incrusta en la app web. Son
opcionales `SENTRY_ORIGIN` y `STORAGE_PUBLIC_ORIGIN` (esta, solo si las fotos se sirven
desde un dominio propio).

El script fija también las variables y los secretos del servicio `api`; el despliegue no
los cambia. En PROD, pásale además `LAUNCH_DATE`: sin ella, la lista de espera no se
purga. La purga programada corre dentro de la API (al arrancar y cada 24 h). Con
`--min-instances=0` solo se ejecuta mientras haya una instancia viva.

### Qué hace cada despliegue

1. Construye la imagen de la API.
2. Aplica las migraciones con el job `migrate` de Cloud Run. Si fallan, no sigue.
3. Publica la API, la web y la app, y las reglas de Firestore y Storage.

DES pide a los buscadores que no lo indexen (`X-Robots-Tag: noindex`), pero cualquiera
con la dirección puede entrar.

### Datos de prueba en DES

Con el entorno desplegado:

```bash
pnpm install && pnpm build
./infra/gcp/seed-demo.sh
```

Crea las mismas cuentas que en local, con 40 viviendas por ciudad, pero con contraseñas
propias: la local es pública. Se consultan así:

```bash
gcloud secrets versions access latest --secret=demo-password --project=changehouse-des
gcloud secrets versions access latest --secret=demo-admin-password --project=changehouse-des
```

El script abre la base de datos solo a la IP de tu equipo y la cierra al terminar.

### Coste

Cloud SQL se paga aunque nadie entre. El presupuesto (`BUDGET_EUR`, 50 € por defecto)
**avisa por correo, no corta el gasto**. Para parar la base de datos mientras no se use:

```bash
gcloud sql instances patch changehouse-des-pg --activation-policy=NEVER --project=changehouse-des
```

El Environment `PROD` debe limitarse a la rama `master` (Settings → Environments
→ PROD → Deployment branches and tags → Selected branches: `master`) y exigir
revisores. Es una configuración manual de una persona; el workflow además solo
lanza el job de PROD con `github.ref == refs/heads/master` y valida el digest de
la imagen antes de usarlo.

Terraform sustituirá estos scripts en la fase 2 (`$IAC_TOOL`).
