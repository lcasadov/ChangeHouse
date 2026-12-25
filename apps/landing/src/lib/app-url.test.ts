import { describe, expect, it } from 'vitest';

import { appUrl, LOCAL_APP_URL } from './app-url';

describe('dirección de la app', () => {
  it('usa la dirección configurada', () => {
    expect(appUrl('https://app.example.com', false)).toBe('https://app.example.com/');
    expect(appUrl('http://192.168.1.20:8081', true)).toBe('http://192.168.1.20:8081/');
  });

  it.each([undefined, '', '  '])(
    'en desarrollo, sin configurar (%j), usa la app local',
    (value) => {
      expect(appUrl(value, true)).toBe(LOCAL_APP_URL);
    },
  );

  it.each([undefined, '', '  '])(
    'Scenario: App sin dirección configurada - al publicar no hay dirección (%j)',
    (value) => {
      expect(appUrl(value, false)).toBeUndefined();
    },
  );

  it.each(['app.example.com', 'javascript:alert(1)', 'ftp://app.example.com'])(
    'no acepta %s',
    (value) => {
      expect(() => appUrl(value, false)).toThrow(/PUBLIC_APP_URL/);
    },
  );
});
