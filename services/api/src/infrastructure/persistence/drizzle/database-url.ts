/** Sin servidor en la cadena, la conexión va por el socket de Cloud SQL (PGHOST). */
const TRUSTED_HOSTS: ReadonlySet<string> = new Set(['', 'localhost', '127.0.0.1', '[::1]']);

/**
 * Exige comprobar el certificado de una base de datos remota. En Neon la cadena original solo cifra:
 * si alguien la pega al cambiar la clave, es mejor no arrancar que hablar con un suplantador.
 */
export function assertAuthenticatedServer(databaseUrl: string): void {
  if (!URL.canParse(databaseUrl)) throw new Error('DATABASE_URL no es una cadena de conexión');
  const { hostname, searchParams } = new URL(databaseUrl);
  if (TRUSTED_HOSTS.has(hostname)) return;
  const modes = searchParams.getAll('sslmode');
  if (modes.length !== 1 || modes[0] !== 'verify-full' || searchParams.has('ssl'))
    throw new Error('DATABASE_URL debe llevar sslmode=verify-full: repite infra/gcp/bootstrap.sh');
}
