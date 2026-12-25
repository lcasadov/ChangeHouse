/// <reference types="astro/client" />

// Tipo de los componentes .astro para las herramientas que no usan el plugin de Astro
// (ESLint con información de tipos). `astro check` sigue resolviendo los ficheros reales.
declare module '*.astro' {
  import type { AstroComponentFactory } from 'astro/runtime/server/index.js';

  const Component: AstroComponentFactory;
  export default Component;
}

interface ImportMetaEnv {
  /** URL base de la API (sin barra final). Por defecto, la API local. */
  readonly PUBLIC_API_URL?: string;
  /** URL de la app web. En desarrollo, por defecto la local; al publicar, sin ella no hay acceso. */
  readonly PUBLIC_APP_URL?: string;
}
