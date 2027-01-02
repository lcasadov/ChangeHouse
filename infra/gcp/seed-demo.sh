#!/usr/bin/env bash
# Carga los datos de prueba en un entorno de Google Cloud ya desplegado. Se puede repetir.
#   ./infra/gcp/seed-demo.sh
# Requisitos: gcloud autenticado, `pnpm install` y `pnpm build`.
# Abre Cloud SQL solo a la IP de este equipo y la cierra al terminar, también si falla.
set -euo pipefail

PROJECT="${PROJECT:-changehouse-des}"
REGION="europe-southwest1"
SQL_INSTANCE="${SQL_INSTANCE:-${PROJECT}-pg}"
case "$PROJECT" in *prod*) echo "Los datos de prueba no se cargan en PROD" >&2; exit 2 ;; esac
cd "$(dirname "$0")/../.."
export CLOUDSDK_CORE_PROJECT="$PROJECT"

secret() { gcloud secrets versions access latest --secret="$1"; }
# Contraseñas propias del entorno, una para el administrador y otra para los demás
for NAME in demo-password demo-admin-password; do
  gcloud secrets describe "$NAME" >/dev/null 2>&1 || \
    openssl rand -hex 10 | tr -d '\r\n' | \
      gcloud secrets create "$NAME" --data-file=- --replication-policy=user-managed --locations="$REGION"
done

close_database() {
  gcloud sql instances patch "$SQL_INSTANCE" --clear-authorized-networks --quiet >/dev/null
  echo "Acceso a la base de datos cerrado"
}
trap close_database EXIT
MY_IP="$(curl -fsS https://checkip.amazonaws.com | tr -d '\r\n')"
gcloud sql instances patch "$SQL_INSTANCE" --authorized-networks="${MY_IP}/32" --quiet >/dev/null
SQL_IP="$(gcloud sql instances describe "$SQL_INSTANCE" --format='value(ipAddresses[0].ipAddress)')"

ACCESS_TOKEN="$(gcloud auth print-access-token)"
APP_ID="$(curl -fsS -H "Authorization: Bearer ${ACCESS_TOKEN}" -H "x-goog-user-project: ${PROJECT}" \
  "https://firebase.googleapis.com/v1beta1/projects/${PROJECT}/webApps" | \
  node -p 'JSON.parse(require("fs").readFileSync(0,"utf8")).apps[0].appId')"
API_KEY="$(curl -fsS -H "Authorization: Bearer ${ACCESS_TOKEN}" -H "x-goog-user-project: ${PROJECT}" \
  "https://firebase.googleapis.com/v1beta1/projects/${PROJECT}/webApps/${APP_ID}/config" | \
  node -p 'JSON.parse(require("fs").readFileSync(0,"utf8")).apiKey')"

DEMO_PROJECT="$PROJECT" \
DEMO_API_URL="$(gcloud run services describe api --region="$REGION" --format='value(status.url)')/v1" \
DEMO_FIREBASE_API_KEY="$API_KEY" \
DEMO_ACCESS_TOKEN="$ACCESS_TOKEN" \
DEMO_PASSWORD="$(secret demo-password)" \
DEMO_ADMIN_PASSWORD="$(secret demo-admin-password)" \
DATABASE_URL="postgres://changehouse:$(secret db-password)@${SQL_IP}/changehouse?sslmode=require" \
ADDRESS_ENCRYPTION_KEY="$(secret address-encryption-key)" \
STORAGE_PUBLIC_BUCKET="${PROJECT}-photos-public" \
  node scripts/seed-demo.mjs
