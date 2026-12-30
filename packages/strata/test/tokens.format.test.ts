/**
 * Tokens as data.
 *
 * `tokens.json` is the one source. The contrast matrix
 * (`palette.contrast.test.ts`) and the chart palette test measure the source, so
 * "measured" and "shipped" are the same values by construction.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PATHS, currentBlock, readTokens, renderCss, renderTs } from '../scripts/build-tokens.mjs';
import { TOKENS, TOKEN_META, type TokenName } from '../src/tokens/tokens';

const parsed = readTokens();
const css = readFileSync(PATHS.css, 'utf8');

describe('the DTCG tiers are the one source', () => {
  it('generates the token layer css/strata.css ships, byte for byte', () => {
    expect(currentBlock(css), 'run node scripts/build-tokens.mjs --write').toBe(renderCss(parsed));
  });

  it('generates src/tokens/tokens.ts, byte for byte', () => {
    expect(readFileSync(PATHS.ts, 'utf8'), 'run node scripts/build-tokens.mjs --write').toBe(renderTs(parsed));
  });

  it('declares no token outside the generated layer', () => {
    // A custom property with a literal value hand-written elsewhere in the
    // stylesheet is a second source. The role aliases (`--canvas: var(--bg-canvas)`)
    // and layout steps that are expressions (`clamp()`) are not values.
    const outside = css.replace(currentBlock(css) ?? '', '').replace(/\/\*[\s\S]*?\*\//g, '');
    const literal = [...outside.matchAll(/^\s*(--[a-z0-9-]+)\s*:\s*(#[0-9a-fA-F]{3,8})\s*;/gm)]
      .map((m) => m[1])
      // The appearance picker's two swatches draw the *other* theme on purpose.
      .filter((n) => !n.startsWith('--sw-'));
    expect(literal).toEqual([]);
  });

  it('every hand-written alias (`--canvas: var(--bg-canvas)`) points at a token or another alias', () => {
    const outside = css.replace(currentBlock(css) ?? '', '');
    const defined = new Set([
      ...parsed.tokens.map((t) => t.css),
      ...[...outside.matchAll(/(--[a-z0-9-]+)\s*:/g)].map((m) => m[1]),
    ]);
    const aliased = [...new Set([...outside.matchAll(/--[a-z0-9-]+\s*:\s*var\((--[a-z0-9-]+)\)\s*;/g)].map((m) => m[1]))];
    expect(aliased.length).toBeGreaterThan(5);
    expect(aliased.filter((n) => !defined.has(n))).toEqual([]);
  });
});

describe('the format', () => {
  it('every token has a type, a CSS name and a value in both themes', () => {
    for (const t of parsed.tokens) {
      expect(t.css, t.id).toMatch(/^--[a-z0-9-]+$/);
      expect(t.light, t.id).toBeTruthy();
      expect(TOKENS.dark[t.css as TokenName], t.id).toBeTruthy();
    }
  });

  it('a colour is a six- or eight-digit hex, so the contrast arithmetic can read it', () => {
    for (const t of parsed.tokens.filter((x) => x.type === 'color')) {
      expect(t.light, t.id).toMatch(/^#[0-9a-f]{6}([0-9a-f]{2})?$/);
      if (t.dark) expect(t.dark, t.id).toMatch(/^#[0-9a-f]{6}([0-9a-f]{2})?$/);
    }
  });

  it('the console is the same in both themes, and is the only colour group that is', () => {
    const invariantColours = parsed.tokens.filter((t) => t.type === 'color' && t.dark === undefined);
    expect([...new Set(invariantColours.map((t) => t.group))]).toEqual(['console']);
  });

  it('describes every group, so the generated CSS keeps its reasons', () => {
    const groups = [...new Set(parsed.tokens.map((t) => t.group))];
    expect(groups.filter((g) => !(parsed.tree[g] as { $description?: string }).$description)).toEqual([]);
  });

  it('the TypeScript mirror names the same tokens as the CSS', () => {
    expect(Object.keys(TOKEN_META)).toEqual(parsed.tokens.map((t) => t.css));
  });
});

it('--scrim stays at the ruled strength (light 60 %, dark 72 %)', () => {
  const t = parsed.tokens.find((x) => x.css === '--scrim');
  expect(t?.light).toBe('#1c1d2199');
  expect(t?.dark).toBe('#000000b8');
});
