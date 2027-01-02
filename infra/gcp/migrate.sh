#!/usr/bin/env bash
# Aplica las migraciones con un job de Cloud Run que usa la misma imagen que la API. Lo llama deploy.yml
# antes de publicarla: si la migración falla, este paso falla y la API anterior sigue en servicio.
set -euo pipefail
: "${IMAGE:?}" "${GCP_REGION:?}" "${GCP_PROJECT_ID:?}" "${GCP_API_SERVICE_ACCOUNT:?}"

if [ -n "${CLOUD_SQL_INSTANCE:-}" ]; then
  # Cloud SQL (PROD): por el socket del entorno
  DATABASE=(
    --set-cloudsql-instances="$CLOUD_SQL_INSTANCE"
    --set-env-vars="DATABASE_URL=postgres:///changehouse,PGUSER=changehouse,PGHOST=/cloudsql/${CLOUD_SQL_INSTANCE}"
    --set-secrets=PGPASSWORD=db-password:latest
  )
else
  # Neon (DES): la cadena completa vive en Secret Manager
  DATABASE=(--set-secrets=DATABASE_URL=database-url:latest)
fi

gcloud run jobs deploy migrate --image="$IMAGE" --region="$GCP_REGION" --project="$GCP_PROJECT_ID" \
  --service-account="$GCP_API_SERVICE_ACCOUNT" "${DATABASE[@]}" \
  --command=node --args=migrate.mjs --max-retries=0 --execute-now --wait --quiet
