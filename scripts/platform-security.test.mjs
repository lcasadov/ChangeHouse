// Comprobaciones estáticas de los workflows y del script de infraestructura (change harden-security-before-launch).
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';

const root = new URL('../', import.meta.url);
const read = (path) => readFileSync(new URL(path, root), 'utf8');
const workflows = readdirSync(new URL('.github/workflows/', root)).map((name) => ({
  name,
  text: read(`.github/workflows/${name}`),
}));
const deploy = read('.github/workflows/deploy.yml');

/** Cuerpos de todos los bloques `run:` de un workflow. */
function runBlocks(text) {
  const lines = text.split('\n');
  const blocks = [];
  for (let i = 0; i < lines.length; i++) {
    const match = /^(\s*)(?:- )?run:\s*(.*)$/.exec(lines[i]);
    if (!match) continue;
    const indent = match[1].length;
    let body = match[2];
    if (/^[|>][-+]?$/.test(body)) {
      body = '';
      while (
        i + 1 < lines.length &&
        (lines[i + 1].trim() === '' || /^\s*/.exec(lines[i + 1])[0].length > indent)
      ) {
        body += `${lines[++i]}\n`;
      }
    }
    blocks.push(body);
  }
  return blocks;
}

test('ningún run: interpola datos de entrada (inputs ni github.event)', () => {
  for (const { name, text } of workflows) {
    for (const block of runBlocks(text)) {
      assert.doesNotMatch(block, /\$\{\{\s*(inputs|github\.event|github\.head_ref)/, name);
    }
  }
});

test('todas las acciones de terceros están fijadas por SHA', () => {
  for (const { name, text } of workflows) {
    for (const [, ref] of text.matchAll(/^\s*(?:- )?uses:\s*(\S+)/gm)) {
      if (ref.startsWith('./')) continue;
      assert.match(ref, /@[0-9a-f]{40}$/, `${name}: ${ref}`);
    }
  }
  const composite = read('.github/actions/setup/action.yml');
  for (const [, ref] of composite.matchAll(/uses:\s*(\S+)/g)) {
    assert.match(ref, /@[0-9a-f]{40}$/, ref);
  }
});

test('la promoción a PROD valida el digest con el formato y el registro esperados', () => {
  const [, pattern] = /pattern='([^']+)'/.exec(deploy);
  const digest = `europe-southwest1-docker.pkg.dev/changehouse-des/changehouse/api@sha256:${'a'.repeat(64)}`;
  const regex = new RegExp(pattern);
  assert.match(digest, regex);
  for (const bad of [
    `${digest}$(id)`,
    `${digest}; curl evil`,
    `${digest}\nmás`,
    `europe-west1-docker.pkg.dev/p/changehouse/api@sha256:${'a'.repeat(64)}`,
    `europe-southwest1-docker.pkg.dev/p/otro/api@sha256:${'a'.repeat(64)}`,
    `europe-southwest1-docker.pkg.dev/p/changehouse/api@sha256:${'A'.repeat(64)}`,
    `europe-southwest1-docker.pkg.dev/p/changehouse/api:latest`,
    `europe-southwest1-docker.pkg.dev/p/changehouse/api@sha256:${'a'.repeat(63)}`,
  ]) {
    assert.doesNotMatch(bad, regex, bad);
  }
  assert.match(deploy, /IMAGE_DIGEST: \$\{\{ inputs\.image_digest \}\}/);
});

test('el job de PROD solo corre desde master y despliega las reglas', () => {
  const prod = deploy.slice(deploy.indexOf('\n  prod:'));
  assert.match(prod, /github\.ref == 'refs\/heads\/master'/);
  assert.match(prod, /firebase deploy --only firestore:rules,storage/);
  assert.ok(prod.indexOf('Validar la imagen') < prod.indexOf('google-github-actions/auth'));
});

test('bootstrap.sh: lectura pública sin listado y ciclo de vida de un día', () => {
  const script = read('infra/gcp/bootstrap.sh');
  const code = script
    .split('\n')
    .filter((line) => !line.trim().startsWith('#'))
    .join('\n');
  assert.match(code, /--member=allUsers --role=roles\/storage\.legacyObjectReader/);
  assert.doesNotMatch(code, /objectViewer/);
  assert.doesNotMatch(code, /roles\/storage\.objectAdmin" --condition/);
  assert.match(code, /"age": 1/);
  assert.match(code, /"matchesPrefix": \["originals\/", "chat-uploads\/"\]/);
  assert.match(code, /--public-access-prevention/);
});

test('bootstrap.sh: permisos mínimos de las cuentas de servicio y servicio api público', () => {
  const code = read('infra/gcp/bootstrap.sh')
    .split('\n')
    .filter((line) => !line.trim().startsWith('#'))
    .join('\n');
  // Nada de run.admin ni serviceAccountUser a nivel de proyecto
  assert.doesNotMatch(code, /roles\/run\.admin/);
  const projectRoles = [...code.matchAll(/for ROLE in ([^;]*); do/g)].map((m) => m[1]).join(' ');
  assert.doesNotMatch(projectRoles, /roles\/iam\.serviceAccountUser/);
  assert.match(projectRoles, /roles\/run\.developer/);
  // serviceAccountUser acotado a la cuenta de la API
  assert.match(
    code,
    /gcloud iam service-accounts add-iam-policy-binding "\$API_SA"[^\n]*\\\n\s*--member="serviceAccount:\$\{DEPLOY_SA\}" --role=roles\/iam\.serviceAccountUser/,
  );
  // Rol propio para FCM, sin el administrador
  assert.doesNotMatch(code, /roles\/firebasecloudmessaging\.admin/);
  assert.match(code, /gcloud iam roles (describe|create) fcmSender/);
  assert.match(code, /--permissions=cloudmessaging\.messages\.create(?![\w.,])/);
  assert.match(code, /projects\/\$\{PROJECT\}\/roles\/fcmSender/);
  // Servicio api creado de antemano y público mediante run.invoker
  assert.match(code, /gcloud run services describe api/);
  assert.match(
    code,
    /gcloud run deploy api[\s\S]*--image=us-docker\.pkg\.dev\/cloudrun\/container\/hello/,
  );
  assert.match(code, /--service-account="\$API_SA"/);
  assert.match(
    code,
    /gcloud run services add-iam-policy-binding api[\s\S]*--member=allUsers --role=roles\/run\.invoker/,
  );
});

test('deploy.yml no abre el servicio con --allow-unauthenticated', () => {
  assert.doesNotMatch(deploy, /--allow-unauthenticated/);
});

test('.dockerignore excluye secretos y el historial', () => {
  const lines = read('.dockerignore')
    .split('\n')
    .map((line) => line.trim());
  for (const pattern of ['**/.env*', '**/*.pem', '**/*-key.json', '.git']) {
    assert.ok(lines.includes(pattern), pattern);
  }
});

const des = deploy.slice(deploy.indexOf('\n  des:'), deploy.indexOf('\n  prod:'));
const prod = deploy.slice(deploy.indexOf('\n  prod:'));

test('Scenario: Migraciones antes de la API - en DES y en PROD', () => {
  for (const job of [des, prod]) {
    const migrate = job.indexOf('run: ./infra/gcp/migrate.sh');
    assert.ok(migrate > 0, 'falta el job de migraciones');
    assert.ok(migrate < job.indexOf('google-github-actions/deploy-cloudrun'));
  }
  const script = read('infra/gcp/migrate.sh');
  // Espera el resultado: si la migración falla, el paso falla y la API no se publica
  assert.match(script, /^set -euo pipefail$/m);
  assert.match(script, /gcloud run jobs deploy migrate[\s\S]*?--execute-now --wait/);
  // Neon en DES y Cloud SQL en PROD, siempre con la credencial en Secret Manager
  assert.match(script, /--set-secrets=DATABASE_URL=database-url:latest/);
  assert.match(script, /--set-secrets=PGPASSWORD=db-password:latest/);
  // La conexión del servicio la fija bootstrap.sh, no el despliegue
  assert.doesNotMatch(deploy, /--add-cloudsql-instances/);
  const dockerfile = read('services/api/Dockerfile');
  assert.match(dockerfile, /COPY .*db\/migrations/);
});

test('Scenario: La app usa la API del entorno - sin emuladores', () => {
  for (const name of [
    'PUBLIC_API_URL',
    'PUBLIC_APP_URL',
    'EXPO_PUBLIC_API_URL',
    'EXPO_PUBLIC_LEGAL_BASE_URL',
    'EXPO_PUBLIC_FIREBASE_PROJECT_ID',
    'EXPO_PUBLIC_FIREBASE_API_KEY',
    'EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN',
    'EXPO_PUBLIC_FIREBASE_APP_ID',
    'EXPO_PUBLIC_GOOGLE_PLACES_KEY',
  ]) {
    assert.match(des, new RegExp(`^\\s+${name}: `, 'm'), name);
  }
  assert.doesNotMatch(deploy, /EMULATOR/);
  assert.match(des, /NOINDEX: 'true'/);
});

test('bootstrap.sh: la API arranca con sus variables, y los secretos no van en claro', () => {
  const code = read('infra/gcp/bootstrap.sh');
  for (const name of [
    'FIREBASE_PROJECT_ID',
    'LANDING_ORIGIN',
    'APP_ORIGIN',
    'APP_PUBLIC_URL',
    'STORAGE_PRIVATE_BUCKET',
    'STORAGE_PUBLIC_BUCKET',
  ]) {
    assert.match(code, new RegExp(`--update-env-vars=[^\\n]*${name}=`), name);
  }
  for (const secret of ['ADDRESS_ENCRYPTION_KEY', 'GOOGLE_PLACES_SERVER_KEY']) {
    assert.match(code, new RegExp(`--update-secrets=[^\\n]*${secret}=`), secret);
    assert.doesNotMatch(code, new RegExp(`--update-env-vars=[^\\n]*${secret}`), secret);
  }
  // Repetir el script conserva lo que no gestiona, como SENTRY_DSN
  assert.doesNotMatch(code, /gcloud run services update[\s\S]*?--set-(env-vars|secrets)/);
  assert.match(code, /DATABASE_URL=database-url:latest/);
  assert.match(code, /PGPASSWORD=db-password:latest/);
});

test('Scenario: Conexión a la base de datos autenticada - la carga usa la cadena ya corregida', () => {
  assert.match(read('infra/gcp/bootstrap.sh'), /scripts\/database-url\.mjs/);
  const seed = read('infra/gcp/seed-demo.sh');
  assert.match(seed, /scripts\/database-url\.mjs/);
  assert.doesNotMatch(seed, /authorized-networks|sslmode=require/);
});

test('bootstrap.sh: la API solo lee sus secretos y DES solo se despliega desde develop', () => {
  const bootstrap = read('infra/gcp/bootstrap.sh');
  assert.doesNotMatch(bootstrap, /API_ROLES=\([^)]*secretAccessor/);
  assert.match(bootstrap, /gcloud secrets add-iam-policy-binding "\$SECRET"/);
  assert.match(bootstrap, /assertion\.ref=='refs\/heads\/develop'/);
  // El token de la sesión no aparece en los argumentos de curl
  for (const script of [bootstrap, read('infra/gcp/seed-demo.sh')]) {
    assert.doesNotMatch(script, /-H "Authorization/);
    assert.match(script, /-H @-/);
  }
});

test('la carga de datos exige un proyecto marcado como DES antes de crear nada', () => {
  assert.match(
    read('infra/gcp/bootstrap.sh'),
    /PATCH "\$\{RESOURCE\}\?updateMask=labels" "\$LABELS"/,
  );
  const seed = read('infra/gcp/seed-demo.sh');
  const guard = seed.indexOf('labels.env');
  assert.ok(guard > 0 && guard < seed.indexOf('gcloud secrets create'));
});

test('las credenciales que deja el inicio de sesión de CI no entran en la imagen', () => {
  assert.match(read('.dockerignore'), /^gha-creds-\*\.json$/m);
});

test('bootstrap.sh: los nombres de las cuentas de servicio son válidos en Google Cloud', () => {
  const names = /^for SA in ([a-z -]+); do$/m.exec(read('infra/gcp/bootstrap.sh'))[1].split(' ');
  for (const name of names) assert.match(name, /^[a-z][a-z0-9-]{4,28}[a-z0-9]$/);
});

test('los secretos generados no llevan el salto de línea de Windows', () => {
  for (const file of ['infra/gcp/bootstrap.sh', 'infra/gcp/seed-demo.sh']) {
    const generated = read(file).match(/openssl rand [^|)]*(\|[^|)\n]*)?/g);
    for (const command of generated) assert.match(command, /\| tr -d '\\r\\n'/, file);
  }
});
