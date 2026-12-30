/** The catalog file agents read is what the kit, its docs and its tokens say today. */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { buildCatalog } from './catalog';

const FILE = join(__dirname, 'catalog.generated.json');
const next = `${JSON.stringify(buildCatalog(), null, 2)}\n`;

describe('the kit catalog', () => {
  if (process.env.UPDATE_CATALOG) {
    it('rewrites catalog.generated.json (UPDATE_CATALOG)', () => writeFileSync(FILE, next));
    return;
  }
  it('catalog.generated.json is current', () => {
    expect(readFileSync(FILE, 'utf8'), 'UPDATE_CATALOG=1 npx vitest run src/kit/docs/catalog.test.ts').toBe(next);
  });
  it('documents every component it lists', () => {
    const c = buildCatalog();
    expect(Object.values(c.components).filter((x) => !x.summary || !x.a11y.length).map((x) => x.name)).toEqual([]);
    expect(c.tokens.length).toBeGreaterThan(50);
  });
});
