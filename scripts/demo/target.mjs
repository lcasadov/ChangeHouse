// Adónde van los datos de prueba: el entorno local o, con `DEMO_PROJECT`, un proyecto de Google Cloud
// (`infra/gcp/seed-demo.sh` rellena las variables).

/** Contraseña de las cuentas de prueba en local. Es pública: nunca vale en la nube. */
export const LOCAL_PASSWORD = 'demo-1234';
const MIN_CLOUD_PASSWORD = 12;
const ADMIN = 'admin';

const CLOUD_VARIABLES = [
  'DEMO_API_URL',
  'DEMO_FIREBASE_API_KEY',
  'DEMO_ACCESS_TOKEN',
  'DEMO_PASSWORD',
  'DEMO_ADMIN_PASSWORD',
  'DATABASE_URL',
  'ADDRESS_ENCRYPTION_KEY',
  'STORAGE_PUBLIC_BUCKET',
];

function cloudTarget(env) {
  const project = env.DEMO_PROJECT;
  if (/prod/i.test(project)) throw new Error('Los datos de prueba no se cargan en PROD');
  for (const name of CLOUD_VARIABLES) if (!env[name]) throw new Error(`Falta la variable ${name}`);
  const passwords = [env.DEMO_PASSWORD, env.DEMO_ADMIN_PASSWORD];
  if (passwords.some((value) => value === LOCAL_PASSWORD || value.length < MIN_CLOUD_PASSWORD))
    throw new Error(
      `En la nube cada contraseña necesita al menos ${MIN_CLOUD_PASSWORD} caracteres y no puede ser la local`,
    );
  if (passwords[0] === passwords[1])
    throw new Error('La contraseña del administrador debe ser distinta de la de los demás');
  return {
    cloud: true,
    project,
    api: env.DEMO_API_URL,
    auth: 'https://identitytoolkit.googleapis.com/v1',
    apiKey: env.DEMO_FIREBASE_API_KEY,
    accessToken: env.DEMO_ACCESS_TOKEN,
    adminHeaders: {
      authorization: `Bearer ${env.DEMO_ACCESS_TOKEN}`,
      'x-goog-user-project': project,
    },
    databaseUrl: env.DATABASE_URL,
    addressKey: env.ADDRESS_ENCRYPTION_KEY,
    publicBucket: env.STORAGE_PUBLIC_BUCKET,
    passwordOf: (key) => (key === ADMIN ? env.DEMO_ADMIN_PASSWORD : env.DEMO_PASSWORD),
  };
}

/** `env`: las variables de la sesión. `local`: las de `services/api/.env`. */
export function targetOf(env, local) {
  if (env.DEMO_PROJECT) return cloudTarget(env);
  return {
    cloud: false,
    project: 'demo-changehouse',
    api: `http://localhost:${local.PORT || '8080'}/v1`,
    auth: `http://${local.FIREBASE_AUTH_EMULATOR_HOST || 'localhost:9099'}/identitytoolkit.googleapis.com/v1`,
    apiKey: 'fake-api-key',
    // Credencial administrativa del emulador
    adminHeaders: { authorization: 'Bearer owner' },
    databaseUrl:
      local.DATABASE_URL || 'postgres://changehouse:changehouse@localhost:5432/changehouse',
    addressKey: local.ADDRESS_ENCRYPTION_KEY,
    passwordOf: () => LOCAL_PASSWORD,
  };
}
