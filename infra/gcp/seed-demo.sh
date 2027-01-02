#!/usr/bin/env bash
# Carga los datos de prueba en DES, ya desplegado y con la base de datos en Neon. Se puede repetir.
#   ./infra/gcp/seed-demo.sh
# Requisitos: gcloud autenticado, `pnpm install` y `pnpm build`.
set -euo pipefail

PROJECT="${PROJECT:-changehouse-des}"
REGION="europe-southwest1"
case "$PROJECT" in *prod*) echo "Los datos de prueba no se cargan en PROD" >&2; exit 2 ;; esac
cd "$(dirname "$0")/../.."
# En Windows, gcloud termina las líneas con un retorno de carro
gcloud() { command gcloud "$@" | tr -d '\r'; }
export CLOUDSDK_CORE_PROJECT="$PROJECT"

[ "$(gcloud projects describe "$PROJECT" --format='value(labels.env)')" = des ] || {
  echo "${PROJECT} no está marcado como DES (bootstrap.sh des)" >&2; exit 2; }

secret() { gcloud secrets versions access latest --secret="$1"; }
# Contraseñas propias del entorno, una para el administrador y otra para los demás
for NAME in demo-password demo-admin-password; do
  gcloud secrets describe "$NAME" >/dev/null 2>&1 || \
    openssl rand -hex 10 | tr -d '\r\n' | \
      gcloud secrets create "$NAME" --data-file=- --replication-policy=user-managed --locations="$REGION"
done

ACCESS_TOKEN="$(gcloud auth print-access-token)"
# La cabecera va por la entrada: así el token no se ve en la lista de procesos
firebase_get() {
  printf 'Authorization: Bearer %s' "$ACCESS_TOKEN" | curl -fsS -H @- -H "x-goog-user-project: ${PROJECT}" "$1"
}
APP_ID="$(firebase_get "https://firebase.googleapis.com/v1beta1/projects/${PROJECT}/webApps" | \
  node -p 'JSON.parse(require("fs").readFileSync(0,"utf8")).apps[0].appId')"
API_KEY="$(firebase_get "https://firebase.googleapis.com/v1beta1/projects/${PROJECT}/webApps/${APP_ID}/config" | \
  node -p 'JSON.parse(require("fs").readFileSync(0,"utf8")).apiKey')"

DEMO_PROJECT="$PROJECT" \
DEMO_API_URL="$(gcloud run services describe api --region="$REGION" --format='value(status.url)')/v1" \
DEMO_FIREBASE_API_KEY="$API_KEY" \
DEMO_ACCESS_TOKEN="$ACCESS_TOKEN" \
DEMO_PASSWORD="$(secret demo-password)" \
DEMO_ADMIN_PASSWORD="$(secret demo-admin-password)" \
DATABASE_URL="$(secret database-url | node scripts/database-url.mjs)" \
ADDRESS_ENCRYPTION_KEY="$(secret address-encryption-key)" \
STORAGE_PUBLIC_BUCKET="${PROJECT}-photos-public" \
  node scripts/seed-demo.mjs
