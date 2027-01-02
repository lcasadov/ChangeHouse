// Aplica las migraciones dentro de la imagen de la API (job `migrate` de Cloud Run, deploy.yml).
import { runMigrations } from './dist/infrastructure/persistence/drizzle/migrate.js';

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error('Falta la variable DATABASE_URL');
await runMigrations(databaseUrl, './migrations');
