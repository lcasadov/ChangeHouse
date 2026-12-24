import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

const SRC = join(import.meta.dirname, '..');
const components = readdirSync(SRC, { recursive: true, encoding: 'utf8' }).filter((file) =>
  file.endsWith('.astro'),
);

/** Bloques CSS escritos dentro de una regla; los de `@media` y similares sí pueden llevar reglas. */
function nestedBlocks(css: string): string[] {
  const open: string[] = [];
  const nested: string[] = [];
  for (const [, before = '', end] of css
    .replace(/\/\*.*?\*\//gs, '')
    .matchAll(/([^{};]*)([{};])/g)) {
    if (end === '}') open.pop();
    if (end !== '{') continue;
    const prelude = before.trim();
    if (open.some((parent) => !parent.startsWith('@'))) nested.push(prelude);
    open.push(prelude);
  }
  return nested;
}

describe('Estilos en los navegadores admitidos', () => {
  it('reconoce las reglas anidadas, con «&» o sin él', () => {
    expect(nestedBlocks('.a { color: red; & .b { top: 0 } }')).toEqual(['& .b']);
    expect(nestedBlocks('.a { .b { top: 0 } } .c { top: 0 }')).toEqual(['.b']);
    expect(nestedBlocks('.a { @media (width > 1px) { top: 0 } }')).toHaveLength(1);
    expect(nestedBlocks('@media print { .a { top: 0 } .b { top: 0 } } /* .c { .d { */')).toEqual(
      [],
    );
  });

  // iOS 16.0 a 16.4 descarta las reglas anidadas, y la compilación las publica tal cual
  it.each(components)('%s no anida reglas CSS', (file) => {
    const source = readFileSync(join(SRC, file), 'utf8');
    const styles = [...source.matchAll(/<style[^>]*>(.*?)<\/style>/gs)];
    expect(styles.flatMap(([, css = '']) => nestedBlocks(css))).toEqual([]);
  });
});
