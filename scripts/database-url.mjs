// Ajusta la cadena de conexión que da Neon a lo que necesita la API. Lee la cadena por la entrada y
// escribe la corregida; nunca la muestra en un error. La usan bootstrap.sh y seed-demo.sh.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/** Neon cierra las conexiones al dormirse (5 minutos): la API suelta antes las que no usa. */
const IDLE_SECONDS = '60';

/** Conexión directa, cifrada y con el certificado del servidor comprobado. */
export function secureDatabaseUrl(raw) {
  const text = raw.trim();
  const url = URL.canParse(text) ? new URL(text) : undefined;
  const complete =
    url &&
    /^postgres(ql)?:$/.test(url.protocol) &&
    url.username !== '' &&
    url.password !== '' &&
    url.pathname.length > 1;
  if (!complete)
    throw new Error('No es una cadena de conexión completa: postgresql://usuario:clave@host/base');
  // El agrupador de Neon no conserva los bloqueos consultivos entre consultas
  url.hostname = url.hostname.replace(/^([^.]+)-pooler\./, '$1.');
  url.searchParams.delete('channel_binding');
  url.searchParams.delete('ssl');
  url.searchParams.set('sslmode', 'verify-full');
  url.searchParams.set('idle_timeout', IDLE_SECONDS);
  return url.href;
}

if (process.argv[1] === fileURLToPath(import.meta.url))
  process.stdout.write(secureDatabaseUrl(readFileSync(0, 'utf8')));
