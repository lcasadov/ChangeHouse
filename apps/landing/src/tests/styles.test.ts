import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

const SRC = join(import.meta.dirname, '..');
const components = readdirSync(SRC, { recursive: true, encoding: 'utf8' }).filter((file) =>
  file.endsWith('.astro'),
);

describe('Estilos en los navegadores admitidos', () => {
  // iOS 16.0 a 16.4 descarta las reglas anidadas, y la compilación las publica tal cual
  it.each(components)('%s no anida reglas CSS', (file) => {
    const styles = [
      ...readFileSync(join(SRC, file), 'utf8').matchAll(/<style[^>]*>(.*?)<\/style>/gs),
    ];
    const nested = styles.flatMap(([, css = '']) => css.match(/^\s*&.*$/gm) ?? []);
    expect(nested).toEqual([]);
  });
});
