import { afterEach, describe, expect, it, vi } from 'vitest';

import Header from '../components/Header.astro';
import { es } from '../i18n/es';
import { LOCAL_APP_URL } from '../lib/app-url';
import { renderDocument } from './render';

afterEach(() => vi.unstubAllEnvs());

describe('Acceso a la app desde la web', () => {
  it.each([true, false])(
    'Scenario: Llegar a la app desde la portada - la cabecera enlaza con la app (portada: %s)',
    async (overlay) => {
      const doc = await renderDocument(Header, { overlay });
      const link = doc.querySelector('nav a.app-access');

      expect(link?.getAttribute('href')).toBe(LOCAL_APP_URL);
      expect(link?.textContent.replace(/\s+/g, ' ').trim()).toBe('Entrar o crear cuenta');
    },
  );

  it('Scenario: App sin dirección configurada - no hay acceso y la lista de espera sigue', async () => {
    vi.stubEnv('DEV', false);
    vi.stubEnv('PUBLIC_APP_URL', '');
    const doc = await renderDocument(Header, { overlay: true });

    expect(doc.querySelector('.app-access')).toBeNull();
    const waitlist = [...doc.querySelectorAll('nav a')].find(
      (link) => link.textContent.trim() === es.header.waitlist,
    );
    expect(waitlist?.getAttribute('href')).toBe('/#lista-de-espera');
    expect(waitlist?.classList.contains('spare')).toBe(false);
  });
});
