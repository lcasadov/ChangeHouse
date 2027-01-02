#!/usr/bin/env bash
# Crea un entorno de ChangeHouse en Google Cloud + Firebase. Idempotente: se puede repetir.
#   ./infra/gcp/bootstrap.sh des    (o prod)
# Requisitos: gcloud autenticado (`gcloud auth login`), una cuenta de facturación
# y las variables BILLING_ACCOUNT y BUDGET_EUR (por defecto 50).
set -euo pipefail
cd "$(dirname "$0")/../.."
# En Windows, gcloud termina las líneas con un retorno de carro
gcloud() { command gcloud "$@" | tr -d '\r'; }

ENV="${1:?uso: bootstrap.sh des|prod}"
case "$ENV" in des|prod) ;; *) echo "Entorno no válido: $ENV" >&2; exit 2 ;; esac

PROJECT="${PROJECT:-changehouse-${ENV}}"   # los ids de proyecto son únicos en todo Google Cloud
REGION="europe-southwest1"           # Madrid (RNF-10)
REPO_GITHUB="lcasadov/ChangeHouse"
BILLING_ACCOUNT="${BILLING_ACCOUNT:?define BILLING_ACCOUNT (gcloud billing accounts list)}"
BUDGET_EUR="${BUDGET_EUR:-50}"
# DES usa Neon, sin gasto fijo; PROD, Cloud SQL
if [ "$ENV" = prod ]; then DATABASE="${DATABASE:-cloudsql}"; else DATABASE="${DATABASE:-neon}"; fi
case "$DATABASE" in neon|cloudsql) ;; *) echo "DATABASE no válida: $DATABASE" >&2; exit 2 ;; esac
SQL_INSTANCE="changehouse-${ENV}-pg"
SQL_TIER="${SQL_TIER:-db-f1-micro}"
PRIVATE_BUCKET="${PROJECT}-photos-private"   # originales y subidas del chat (temporales)
PUBLIC_BUCKET="${PROJECT}-photos-public"     # fotos publicadas
LANDING_URL="${LANDING_URL:-https://${PROJECT}.web.app}"
APP_ORIGIN="${APP_ORIGIN:-https://${PROJECT}-app.web.app}"

# Llama a una API de Google con la sesión de gcloud. Uso: google_api MÉTODO URL [JSON]
google_api() {
  # La cabecera va por la entrada: así el token no se ve en la lista de procesos
  printf 'Authorization: Bearer %s' "$(gcloud auth print-access-token)" | \
    curl -sS --fail-with-body -X "$1" "$2" -H @- \
    -H "x-goog-user-project: ${PROJECT}" -H "Content-Type: application/json" ${3:+--data "$3"}
}
# Campo de primer nivel de un JSON que llega por la entrada
json_field() { node -e 'const v=JSON.parse(require("fs").readFileSync(0,"utf8"))[process.argv[1]];process.stdout.write(v??"")' "$1"; }
# Espera a que se cumpla una condición que depende de una operación en segundo plano
wait_for() { for _ in $(seq 30); do "$@" >/dev/null 2>&1 && return 0; sleep 4; done; echo "No terminó: $*" >&2; return 1; }

echo "== Proyecto ${PROJECT}"
gcloud projects describe "$PROJECT" >/dev/null 2>&1 || gcloud projects create "$PROJECT" --name="ChangeHouse ${ENV^^}"
gcloud billing projects link "$PROJECT" --billing-account="$BILLING_ACCOUNT"
gcloud config set project "$PROJECT" >/dev/null

echo "== APIs"
gcloud services enable \
  run.googleapis.com artifactregistry.googleapis.com sqladmin.googleapis.com \
  secretmanager.googleapis.com iamcredentials.googleapis.com sts.googleapis.com \
  firebase.googleapis.com firestore.googleapis.com identitytoolkit.googleapis.com \
  storage.googleapis.com fcm.googleapis.com cloudbuild.googleapis.com \
  billingbudgets.googleapis.com logging.googleapis.com
gcloud services enable \
  iam.googleapis.com cloudresourcemanager.googleapis.com apikeys.googleapis.com places.googleapis.com \
  firebasehosting.googleapis.com firebaserules.googleapis.com firebasestorage.googleapis.com

echo "== Firebase"
FIREBASE="https://firebase.googleapis.com/v1beta1/projects/${PROJECT}"
if ! google_api GET "$FIREBASE" >/dev/null 2>&1; then
  # Falla si la cuenta nunca ha aceptado las condiciones de Firebase: se aceptan en console.firebase.google.com
  google_api POST "${FIREBASE}:addFirebase" '{}' >/dev/null
  wait_for google_api GET "$FIREBASE"
fi
# seed-demo.sh solo carga datos de prueba en un proyecto marcado como DES. Conserva las demás etiquetas
RESOURCE="https://cloudresourcemanager.googleapis.com/v3/projects/${PROJECT}"
LABELS="$(google_api GET "$RESOURCE" | node -p 'JSON.stringify({labels:{...JSON.parse(require("fs").readFileSync(0,"utf8")).labels,env:process.argv[1]}})' "$ENV")"
google_api PATCH "${RESOURCE}?updateMask=labels" "$LABELS" >/dev/null
# Dos sitios de Hosting: la landing (sitio por defecto) y la app web
for SITE in "$PROJECT" "${PROJECT}-app"; do
  HOSTING="https://firebasehosting.googleapis.com/v1beta1/projects/${PROJECT}/sites"
  google_api GET "${HOSTING}/${SITE}" >/dev/null 2>&1 || google_api POST "${HOSTING}?siteId=${SITE}" '{}' >/dev/null
done
# App web: de ella salen la clave y el identificador que se incrustan en la app
web_app_id() { google_api GET "${FIREBASE}/webApps" | node -e 'const a=JSON.parse(require("fs").readFileSync(0,"utf8")).apps?.[0]?.appId;if(!a)process.exit(1);process.stdout.write(a)'; }
if ! web_app_id >/dev/null 2>&1; then
  google_api POST "${FIREBASE}/webApps" '{"displayName":"ChangeHouse web"}' >/dev/null
  wait_for web_app_id
fi
FIREBASE_APP_ID="$(web_app_id)"
FIREBASE_API_KEY="$(google_api GET "${FIREBASE}/webApps/${FIREBASE_APP_ID}/config" | json_field apiKey)"
# Acceso con email y contraseña (la inicialización falla si ya estaba hecha)
IDENTITY="https://identitytoolkit.googleapis.com"
google_api POST "${IDENTITY}/v2/projects/${PROJECT}/identityPlatform:initializeAuth" '{}' >/dev/null 2>&1 || true
google_api PATCH "${IDENTITY}/admin/v2/projects/${PROJECT}/config?updateMask=signIn.email,authorizedDomains" \
  "{\"signIn\":{\"email\":{\"enabled\":true,\"passwordRequired\":true}},\"authorizedDomains\":[\"${PROJECT}.firebaseapp.com\",\"${APP_ORIGIN#https://}\"]}" >/dev/null
# Bucket por defecto de Firebase: sin él no se pueden desplegar las reglas de Storage
FIREBASE_BUCKET="https://firebasestorage.googleapis.com/v1alpha/projects/${PROJECT}/defaultBucket"
google_api GET "$FIREBASE_BUCKET" >/dev/null 2>&1 || \
  google_api POST "$FIREBASE_BUCKET" "{\"location\":\"${REGION}\"}" >/dev/null
gcloud firestore databases describe --database='(default)' >/dev/null 2>&1 || \
  gcloud firestore databases create --location="$REGION" --type=firestore-native

echo "== Artifact Registry"
gcloud artifacts repositories describe changehouse --location="$REGION" >/dev/null 2>&1 || \
  gcloud artifacts repositories create changehouse --repository-format=docker --location="$REGION"
# Cada despliegue sube una imagen: se guardan las tres últimas, para no acumular almacenamiento
CLEANUP="$(mktemp)"
cat > "$CLEANUP" <<'JSON'
[{"name": "ultimas", "action": {"type": "Keep"}, "mostRecentVersions": {"keepCount": 3}},
 {"name": "antiguas", "action": {"type": "Delete"}, "condition": {"olderThan": "7d"}}]
JSON
gcloud artifacts repositories set-cleanup-policies changehouse --location="$REGION" --policy="$CLEANUP" >/dev/null
rm -f "$CLEANUP"

if [ "$DATABASE" = cloudsql ]; then
  echo "== Cloud SQL (PostgreSQL 17)"
  gcloud sql instances describe "$SQL_INSTANCE" >/dev/null 2>&1 || \
    gcloud sql instances create "$SQL_INSTANCE" --database-version=POSTGRES_17 --region="$REGION" \
      --edition=ENTERPRISE --tier="$SQL_TIER" --ssl-mode=ENCRYPTED_ONLY --storage-auto-increase --backup-start-time=03:00 --availability-type=zonal
  gcloud sql databases describe changehouse --instance="$SQL_INSTANCE" >/dev/null 2>&1 || \
    gcloud sql databases create changehouse --instance="$SQL_INSTANCE"
  if ! gcloud secrets describe db-password >/dev/null 2>&1; then
    PASS="$(openssl rand -hex 32 | tr -d '\r\n')"
    gcloud sql users create changehouse --instance="$SQL_INSTANCE" --password="$PASS"
    printf '%s' "$PASS" | gcloud secrets create db-password --data-file=- --replication-policy=user-managed --locations="$REGION"
  fi
  CLOUD_SQL="${PROJECT}:${REGION}:${SQL_INSTANCE}"
  DATABASE_FLAGS=(--add-cloudsql-instances="$CLOUD_SQL")
  DATABASE_ENV="DATABASE_URL=postgres:///changehouse,PGUSER=changehouse,PGHOST=/cloudsql/${CLOUD_SQL},"
  DATABASE_SECRET="PGPASSWORD=db-password:latest"
else
  echo "== Neon"
  if ! gcloud secrets describe database-url >/dev/null 2>&1; then
    cat >&2 <<OUT
Falta la cadena de conexión de Neon. Créala tú, para que nadie más la vea:
  1. En Neon, crea un proyecto con PostgreSQL 17 o 18 en Fráncfort y copia su cadena de conexión.
  2. En https://console.cloud.google.com/security/secret-manager/create?project=${PROJECT}
     crea un secreto llamado database-url con esa cadena como valor.
  3. Vuelve a ejecutar este script.
OUT
    exit 3
  fi
  # Conexión directa y con el certificado comprobado. Solo crea una versión si algo cambia
  CURRENT="$(gcloud secrets versions access latest --secret=database-url)"
  SECURE="$(printf '%s' "$CURRENT" | node scripts/database-url.mjs)"
  [ "$CURRENT" = "$SECURE" ] || printf '%s' "$SECURE" | gcloud secrets versions add database-url --data-file=- >/dev/null
  unset CURRENT SECURE
  CLOUD_SQL=""
  DATABASE_FLAGS=()
  DATABASE_ENV=""
  DATABASE_SECRET="DATABASE_URL=database-url:latest"
fi
echo "== Clave de cifrado"
# Clave con la que se cifran las direcciones postales. Si se pierde, no se pueden descifrar
gcloud secrets describe address-encryption-key >/dev/null 2>&1 || \
  openssl rand -base64 32 | tr -d '\r\n' | \
    gcloud secrets create address-encryption-key --data-file=- --replication-policy=user-managed --locations="$REGION"
# PostGIS se crea en la primera migración (CREATE EXTENSION postgis).

echo "== Claves de Google Places"
# Dos claves que solo sirven para Places: la del servidor, secreta, y la de la app, limitada a su dirección
key_name() { gcloud services api-keys list --filter="displayName=$1" --format='value(name)' | head -1; }
[ -n "$(key_name places-server)" ] || gcloud services api-keys create --display-name=places-server \
  --api-target=service=places.googleapis.com >/dev/null 2>&1
[ -n "$(key_name places-web)" ] || gcloud services api-keys create --display-name=places-web \
  --api-target=service=places.googleapis.com --allowed-referrers="${APP_ORIGIN}/*" >/dev/null 2>&1
gcloud secrets describe google-places-server-key >/dev/null 2>&1 || \
  gcloud services api-keys get-key-string "$(key_name places-server)" --format='value(keyString)' | tr -d '\r\n' | \
    gcloud secrets create google-places-server-key --data-file=- --replication-policy=user-managed --locations="$REGION"
GOOGLE_PLACES_WEB_KEY="$(gcloud services api-keys get-key-string "$(key_name places-web)" --format='value(keyString)')"

if [ "$ENV" = des ]; then
  # La clave de la app es pública: con estos topes, un abuso no pasa de las 10.000 consultas gratis al mes
  google_api POST "https://serviceusage.googleapis.com/v1beta1/projects/${PROJECT}/services/places.googleapis.com/consumerQuotaMetrics:importConsumerOverrides" \
    "$(node -p 'const daily={AutocompletePlacesRequest:300,GetPlaceRequest:300,GetPhotoMediaRequest:0,LookupMediaRequest:0,LookupReviewPostsRequest:0,LookupUserContentSummaryRequest:0,SearchMediaRequest:0,SearchNearbyRequest:0,SearchReviewPostsRequest:0,SearchTextRequest:0};JSON.stringify({force:true,inlineSource:{overrides:Object.entries(daily).map(([name,limit])=>({metric:`places.googleapis.com/${name}`,unit:"1/d/{project}",overrideValue:String(limit)}))}})')" >/dev/null
fi
echo "== Cuentas de servicio"
for SA in changehouse-api deployer; do
  gcloud iam service-accounts describe "${SA}@${PROJECT}.iam.gserviceaccount.com" >/dev/null 2>&1 || \
    gcloud iam service-accounts create "$SA" --display-name="$SA"
done
API_SA="changehouse-api@${PROJECT}.iam.gserviceaccount.com"
DEPLOY_SA="deployer@${PROJECT}.iam.gserviceaccount.com"
# Rol propio para enviar notificaciones: solo cloudmessaging.messages.create (no roles/firebasecloudmessaging.admin)
if ! gcloud iam roles describe fcmSender --project="$PROJECT" >/dev/null 2>&1; then
  gcloud iam roles create fcmSender --project="$PROJECT" --title="FCM sender" \
    --description="Enviar mensajes con FCM HTTP v1" --permissions=cloudmessaging.messages.create --stage=GA >/dev/null
fi
# Rol propio para que un usuario pueda eliminar su cuenta: solo borrar cuentas de Auth
if ! gcloud iam roles describe accountRemover --project="$PROJECT" >/dev/null 2>&1; then
  gcloud iam roles create accountRemover --project="$PROJECT" --title="Account remover" \
    --description="Borrar cuentas de Firebase Auth" --permissions=firebaseauth.users.delete --stage=GA >/dev/null
fi
API_ROLES=(roles/datastore.user roles/firebaseauth.viewer
  "projects/${PROJECT}/roles/fcmSender" "projects/${PROJECT}/roles/accountRemover")
[ "$DATABASE" = cloudsql ] && API_ROLES+=(roles/cloudsql.client)
for ROLE in "${API_ROLES[@]}"; do
  gcloud projects add-iam-policy-binding "$PROJECT" --member="serviceAccount:${API_SA}" --role="$ROLE" --condition=None >/dev/null
done
# Solo los secretos que usa: no puede leer, por ejemplo, las contraseñas de los datos de prueba
for SECRET in "$([ "$DATABASE" = neon ] && echo database-url || echo db-password)" address-encryption-key google-places-server-key; do
  gcloud secrets add-iam-policy-binding "$SECRET" \
    --member="serviceAccount:${API_SA}" --role=roles/secretmanager.secretAccessor >/dev/null
done
# run.developer despliega revisiones pero no puede cambiar la política IAM del servicio (a diferencia de run.admin)
for ROLE in roles/run.developer roles/artifactregistry.writer roles/firebasehosting.admin roles/firebaserules.admin roles/firebase.viewer roles/serviceusage.serviceUsageConsumer; do
  gcloud projects add-iam-policy-binding "$PROJECT" --member="serviceAccount:${DEPLOY_SA}" --role="$ROLE" --condition=None >/dev/null
done
# El deployer solo puede actuar como la cuenta de la API (--service-account), no como cualquiera del proyecto
gcloud iam service-accounts add-iam-policy-binding "$API_SA" \
  --member="serviceAccount:${DEPLOY_SA}" --role=roles/iam.serviceAccountUser >/dev/null

echo "== Servicio api de Cloud Run (público)"
# Se crea aquí, con una imagen provisional, para que el despliegue no necesite run.admin ni
# --allow-unauthenticated: la invocación pública se concede una sola vez sobre este servicio.
gcloud run services describe api --region="$REGION" >/dev/null 2>&1 || \
  gcloud run deploy api --region="$REGION" --image=us-docker.pkg.dev/cloudrun/container/hello \
    --service-account="$API_SA" --min-instances=0 --quiet
gcloud run services add-iam-policy-binding api --region="$REGION" \
  --member=allUsers --role=roles/run.invoker >/dev/null

# La API exige estas variables al arrancar; el despliegue no las cambia. Con --update-* se conserva lo que
# este script no gestiona (SENTRY_DSN…). Pocas instancias: una base de datos pequeña admite pocas conexiones
gcloud run services update api --region="$REGION" --quiet --memory=1Gi --max-instances="${MAX_INSTANCES:-2}" \
  ${DATABASE_FLAGS[@]+"${DATABASE_FLAGS[@]}"} \
  --update-env-vars="${DATABASE_ENV}FIREBASE_PROJECT_ID=${PROJECT},LANDING_ORIGIN=${LANDING_URL},APP_ORIGIN=${APP_ORIGIN},APP_PUBLIC_URL=${APP_ORIGIN},STORAGE_PRIVATE_BUCKET=${PRIVATE_BUCKET},STORAGE_PUBLIC_BUCKET=${PUBLIC_BUCKET}${LAUNCH_DATE:+,LAUNCH_DATE=${LAUNCH_DATE}}" \
  --update-secrets="${DATABASE_SECRET},ADDRESS_ENCRYPTION_KEY=address-encryption-key:latest,GOOGLE_PLACES_SERVER_KEY=google-places-server-key:latest"
API_ORIGIN="$(gcloud run services describe api --region="$REGION" --format='value(status.url)')"

echo "== Buckets de fotos"
# Acceso uniforme a nivel de bucket en ambos. El privado impide cualquier acceso público.
gcloud storage buckets describe "gs://${PRIVATE_BUCKET}" >/dev/null 2>&1 || \
  gcloud storage buckets create "gs://${PRIVATE_BUCKET}" --location="$REGION" \
    --uniform-bucket-level-access --public-access-prevention
gcloud storage buckets describe "gs://${PUBLIC_BUCKET}" >/dev/null 2>&1 || \
  gcloud storage buckets create "gs://${PUBLIC_BUCKET}" --location="$REGION" --uniform-bucket-level-access
# Los originales y las subidas del chat se borran al día (si el procesado no los ha movido ya)
LIFECYCLE="$(mktemp)"
trap 'rm -f "$LIFECYCLE"' EXIT
cat >"$LIFECYCLE" <<'JSON'
{"rule": [{"action": {"type": "Delete"}, "condition": {"age": 1, "matchesPrefix": ["originals/", "chat-uploads/"]}}]}
JSON
gcloud storage buckets update "gs://${PRIVATE_BUCKET}" --lifecycle-file="$LIFECYCLE"
# Lectura pública de cada objeto SIN listado: legacyObjectReader solo da storage.objects.get.
# NO usar roles/storage.objectViewer: incluye storage.objects.list y expondría el contenido del bucket.
gcloud storage buckets add-iam-policy-binding "gs://${PUBLIC_BUCKET}" \
  --member=allUsers --role=roles/storage.legacyObjectReader >/dev/null
# La API administra objetos solo en estos dos buckets, no en todo el proyecto
for BUCKET in "$PRIVATE_BUCKET" "$PUBLIC_BUCKET"; do
  gcloud storage buckets add-iam-policy-binding "gs://${BUCKET}" \
    --member="serviceAccount:${API_SA}" --role=roles/storage.objectAdmin >/dev/null
done
# La app web sube con PUT directamente a la URL firmada: el bucket privado debe aceptar su origen y las
# cabeceras firmadas (Content-Type y x-goog-content-length-range). APP_ORIGIN, p. ej. https://app.changehouse.es
CORS_FILE="$(mktemp)"
cat > "$CORS_FILE" <<JSON
[{"origin": ["${APP_ORIGIN}"], "method": ["PUT"],
  "responseHeader": ["Content-Type", "x-goog-content-length-range"], "maxAgeSeconds": 3600}]
JSON
gcloud storage buckets update "gs://${PRIVATE_BUCKET}" --cors-file="$CORS_FILE" >/dev/null
rm -f "$CORS_FILE"
# Las URL firmadas de subida se firman con la IAM Credentials API (signBlob) en nombre de la propia SA:
# en Cloud Run no hay clave privada. Se concede sobre la SA de la API, no sobre el proyecto.
gcloud iam service-accounts add-iam-policy-binding "$API_SA" \
  --member="serviceAccount:${API_SA}" --role=roles/iam.serviceAccountTokenCreator >/dev/null

echo "== Workload Identity Federation para GitHub Actions"
PROJECT_NUMBER="$(gcloud projects describe "$PROJECT" --format='value(projectNumber)')"
gcloud iam workload-identity-pools describe github --location=global >/dev/null 2>&1 || \
  gcloud iam workload-identity-pools create github --location=global --display-name="GitHub Actions"
# DES solo se despliega desde develop; PROD, a mano y con aprobación en GitHub
CONDITION="assertion.repository=='${REPO_GITHUB}' && assertion.environment=='${ENV^^}'"
[ "$ENV" = des ] && CONDITION+=" && assertion.ref=='refs/heads/develop'"
gcloud iam workload-identity-pools providers describe github --workload-identity-pool=github --location=global >/dev/null 2>&1 || \
  gcloud iam workload-identity-pools providers create-oidc github --workload-identity-pool=github --location=global \
    --issuer-uri="https://token.actions.githubusercontent.com" \
    --attribute-mapping="google.subject=assertion.sub,attribute.repository=assertion.repository,attribute.environment=assertion.environment" \
    --attribute-condition="$CONDITION"
gcloud iam service-accounts add-iam-policy-binding "$DEPLOY_SA" --role=roles/iam.workloadIdentityUser \
  --member="principalSet://iam.googleapis.com/projects/${PROJECT_NUMBER}/locations/global/workloadIdentityPools/github/attribute.repository/${REPO_GITHUB}" >/dev/null

echo "== Alerta de presupuesto (${BUDGET_EUR} EUR)"
gcloud billing budgets list --billing-account="$BILLING_ACCOUNT" --format='value(displayName)' | grep -qx "changehouse-${ENV}" || \
  gcloud billing budgets create --billing-account="$BILLING_ACCOUNT" --display-name="changehouse-${ENV}" \
    --budget-amount="${BUDGET_EUR}EUR" --filter-projects="projects/${PROJECT}" \
    --threshold-rule=percent=0.5 --threshold-rule=percent=0.9 --threshold-rule=percent=1.0

cat <<OUT

Entorno ${ENV^^} listo. Configura en GitHub (Settings → Environments → ${ENV^^}) estas variables:
  GCP_PROJECT_ID              = ${PROJECT}
  GCP_REGION                  = ${REGION}
  GCP_WORKLOAD_IDENTITY       = projects/${PROJECT_NUMBER}/locations/global/workloadIdentityPools/github/providers/github
  GCP_DEPLOY_SERVICE_ACCOUNT  = ${DEPLOY_SA}
  GCP_API_SERVICE_ACCOUNT     = ${API_SA}
  CLOUD_SQL_INSTANCE          = ${CLOUD_SQL:-(sin definir: la base de datos es Neon)}
  API_ORIGIN                  = ${API_ORIGIN}
  LANDING_URL                 = ${LANDING_URL}
  PUBLIC_APP_URL              = ${APP_ORIGIN}
  FIREBASE_API_KEY            = ${FIREBASE_API_KEY}
  FIREBASE_APP_ID             = ${FIREBASE_APP_ID}
  GOOGLE_PLACES_WEB_KEY       = ${GOOGLE_PLACES_WEB_KEY}
OUT
