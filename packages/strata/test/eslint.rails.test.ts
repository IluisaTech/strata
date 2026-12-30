import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';
import { FOLDED_NAMES } from '../src/kit/deprecations';

const require = createRequire(import.meta.url);
const rails = require('../rails/eslint.cjs') as {
  TOKEN_SELECTORS: { selector: string }[];
  STATE_SELECTORS: { selector: string; message: string }[];
  FOLDED_SELECTORS: { selector: string }[];
  FOLDED_NAMES: string[];
};

describe('rails/eslint.cjs', () => {
  it('keeps the folded list equal to the kit', () => {
    expect([...rails.FOLDED_NAMES].sort()).toEqual([...FOLDED_NAMES].sort());
  });
  it('the selectors are not in TOKEN_SELECTORS (opt-in)', () => {
    const token = new Set(rails.TOKEN_SELECTORS.map((s) => s.selector));
    for (const s of [...rails.STATE_SELECTORS, ...rails.FOLDED_SELECTORS]) expect(token.has(s.selector)).toBe(false);
  });
  it('the selector regexes compile and match what the ratchet matches', () => {
    const re = (sel: string, attr: string) => new RegExp(sel.match(new RegExp(`${attr}=/(.+?)/\\]`))![1]);
    const cond = re(rails.STATE_SELECTORS[0].selector, 'test\\.name');
    expect(cond.test('loading')).toBe(true);
    expect(cond.test('isFetching')).toBe(true);
    expect(cond.test('open')).toBe(false);
    const fold = re(rails.FOLDED_SELECTORS[0].selector, 'name\\.name');
    expect(fold.test('Card')).toBe(true);
    expect(fold.test('Surface')).toBe(false);
  });
});
