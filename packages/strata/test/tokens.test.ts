/**
 * Token value identity. A deliberate token change updates the fixture in the
 * same diff, which is the point: the change is visible.
 */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { PATHS, currentBlock, declarations, outputs, readTokens } from '../scripts/build-tokens.mjs';
import { TOKENS, TOKEN_META } from '../src/tokens/tokens';

const require = createRequire(import.meta.url);
const FIX = join(__dirname, 'fixtures');
const parsed = readTokens();
const css = readFileSync(PATHS.css, 'utf8');
const was = declarations(readFileSync(join(FIX, 'baseline-tokens.css'), 'utf8'));
const now = declarations(currentBlock(css) ?? '');

const plain = (v: unknown) => JSON.parse(JSON.stringify(v, (_k, x) => (typeof x === 'function' ? '[fn]' : x)));

describe('tokens: value identity with the baseline ', () => {
  it('emits every CSS variable, light and dark, with the same value in the same order', () => {
    expect(was.light.length).toBeGreaterThan(60);
    expect(now.light).toEqual(was.light);
    expect(now.dark).toEqual(was.dark);
  });

  it('the typed map agrees with the CSS', () => {
    for (const [name, value] of now.light) expect(TOKENS.light[name as keyof typeof TOKENS.light], name).toBe(value);
    const dark = new Map(now.dark);
    for (const name of Object.keys(TOKEN_META)) {
      expect(TOKENS.dark[name as keyof typeof TOKENS.dark], name).toBe(dark.get(name) ?? TOKENS.light[name as keyof typeof TOKENS.light]);
    }
  });

  it('the Tailwind preset resolves to the console’s theme, key order included', () => {
    const resolveConfig = require('tailwindcss/resolveConfig');
    const preset = require('../tailwind/preset.cjs');
    const theme = plain(resolveConfig({ presets: [preset], content: ['x'] }).theme);
    const fixture = JSON.parse(readFileSync(join(FIX, 'baseline-tailwind-theme.json'), 'utf8'));
    expect(JSON.stringify(theme)).toBe(JSON.stringify(fixture));
  });

  it('extends the default palette rather than replacing it', () => {
    const preset = require('../tailwind/preset.cjs');
    expect(preset.theme.colors).toBeUndefined();
    expect(Object.keys(preset.theme.extend.colors)).toContain('canvas');
  });

  it('the preset names the shipped kit sources as Tailwind content (not dist: tsc escapes non-ASCII class text)', () => {
    const preset = require('../tailwind/preset.cjs');
    expect(preset.content).toHaveLength(1);
    expect(String(preset.content[0])).toMatch(/src[\\/]kit[\\/]\*\*[\\/]\*\.\{ts,tsx\}$/);
  });
});

describe('tokens: generated outputs are current (node scripts/build-tokens.mjs --write)', () => {
  const out = outputs(parsed, css);
  it('css', () => expect(css).toBe(out.css));
  it('tokens.ts', () => expect(readFileSync(PATHS.ts, 'utf8')).toBe(out.ts));
  it('tailwind preset', () => expect(readFileSync(PATHS.preset, 'utf8')).toBe(out.preset));
  it('v4 theme.css', () => expect(readFileSync(PATHS.theme, 'utf8')).toBe(out.theme));

  it('the v4 theme declares every colour the preset does, on the same variable', () => {
    const preset = require('../tailwind/preset.cjs');
    const theme = out.theme;
    for (const [name, value] of Object.entries(preset.theme.extend.colors as Record<string, string>)) {
      const v = String(value).match(/var\((--[a-z0-9-]+)\)/)?.[1];
      expect(theme, name).toContain(`--color-${name}:`);
      if (v) expect(theme, name).toContain(v);
    }
  });
});

describe('tokens: three DTCG tiers', () => {
  const tier = (f: string) => JSON.parse(readFileSync(f, 'utf8'));
  it('primitives are never emitted, only aliased', () => {
    const prim = tier(PATHS.primitive);
    expect(Object.keys(prim.color).length).toBeGreaterThan(5);
    expect(css).not.toMatch(/--color-neutral-/);
  });
  it('every semantic colour either aliases a primitive or is a literal colour object', () => {
    for (const t of parsed.tokens.filter((x) => x.type === 'color')) {
      expect(t.light, t.id).toMatch(/^(#[0-9a-f]{6}|rgba?\(|color-mix|var\()/i);
    }
  });
});
