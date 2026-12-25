import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import { es } from './es';

const guidesUrl = new URL('../content/guias/', import.meta.url);

describe('ámbito de los textos de la web', () => {
  it('los textos no limitan ChangeHouse a Madrid', () => {
    expect(JSON.stringify(es)).not.toMatch(/madrid/i);
  });

  it('las guías no limitan ChangeHouse a Madrid', () => {
    const guides = readdirSync(fileURLToPath(guidesUrl)).filter((name) => name.endsWith('.md'));

    expect(guides).not.toHaveLength(0);
    for (const guide of guides) {
      expect(readFileSync(new URL(guide, guidesUrl), 'utf8'), guide).not.toMatch(/madrid/i);
    }
  });

  it.each([
    ['portada', es.hero.eyebrow],
    ['lista de espera', es.waitlist.lead],
    ['preguntas frecuentes', es.faq.items.map(({ answer }) => answer).join(' ')],
  ])('%s: habla de toda España', (_section, text) => {
    expect(text).toContain('toda España');
  });
});
