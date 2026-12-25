/** Dirección de la app web al arrancar el proyecto en local (`pnpm dev`). */
export const LOCAL_APP_URL = 'http://localhost:8081/';

/**
 * Dirección de la app a la que enlaza la web. Sin configurar es la local en desarrollo y ninguna al
 * publicar: la web no debe enseñar un acceso que no lleve a ninguna parte.
 */
export function appUrl(configured: string | undefined, dev: boolean): string | undefined {
  const value = configured?.trim();
  if (!value) return dev ? LOCAL_APP_URL : undefined;
  if (!/^https?:\/\//.test(value) || !URL.canParse(value)) {
    throw new Error('PUBLIC_APP_URL debe ser una dirección http o https completa');
  }
  return new URL(value).href;
}
