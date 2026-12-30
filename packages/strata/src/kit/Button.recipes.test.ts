/**
 * Stage 2: Button draws with `s-button-*` recipes in `strata.css`, not with
 * utility classes. The class-name tests elsewhere check which recipe a button
 * wears; this file checks what each recipe says, so the meaning those tests
 * used to read off the utilities (ink fill, the danger fill, the panel under
 * the outlined danger, the reveal's focus halves, the overlay's own contrast,
 * the `aria-disabled` twin of every `:disabled` look) is still asserted.
 *
 * It also checks that Button.tsx spells every recipe whole (a product's
 * Tailwind content scan keeps a strata.css component only when it finds the
 * class), that no Button markup carries a utility class, and that the
 * recipe a test plants with the wrong fill is caught.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const CSS = readFileSync(join(__dirname, '../../css/strata.css'), 'utf8');
const SRC = readFileSync(join(__dirname, 'Button.tsx'), 'utf8');

/** The declarations of the rule whose selector is exactly `sel`, as `prop: value` lines. */
function decls(css: string, sel: string): string {
  const esc = sel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const m = css.match(new RegExp(`(^|\\n)\\s*${esc}\\s*\\{([^}]*)\\}`));
  return m ? m[2] : '';
}

/** Every `s-button-*` class named in a stylesheet. */
const recipes = (css: string) => [...new Set([...css.matchAll(/\.(s-button(?:-[a-z0-9]+)*)/g)].map((m) => m[1]))];

describe('the Button recipes say what the utilities said', () => {
  const cases: [string, RegExp][] = [
    ['.s-button-primary', /background-color: color-mix\(in srgb, var\(--action\)/],
    ['.s-button-fill', /background-color: color-mix\(in srgb, var\(--action\)/],
    ['.s-button-fill-danger', /background-color: color-mix\(in srgb, var\(--tone-danger-fg\)/],
    ['.s-button-danger', /background-color: color-mix\(in srgb, var\(--bg-surface\)/],
    ['.s-button-secondary', /border-color: color-mix\(in srgb, var\(--border-control\)/],
    ['.s-button-danger:hover', /border-color: color-mix\(in srgb, var\(--tone-danger-border\)/],
    ['.s-button-tint-danger', /background-color: transparent/],
    ['.s-button-overlay', /background-color: rgb\(255 255 255 \/ 0\.2\)/],
    ['.s-button-pressed', /text-decoration-line: none/],
    ['.s-button-reveal', /opacity: 0/],
    ['.s-button-reveal:focus-visible', /opacity: 1/],
    ['.group:hover .s-button-reveal', /opacity: 1/],
    ['.group:focus-within .s-button-reveal', /opacity: 1/],
    ['.s-button-icon', /height: 2rem; width: 2rem;/],
    ['.s-button-icon-sm', /height: 1\.75rem; width: 1\.75rem;/],
  ];
  for (const [sel, want] of cases) it(sel, () => expect(decls(CSS, sel)).toMatch(want));

  it('every :disabled look has its [aria-disabled="true"] twin, with the same declarations', () => {
    const disabled = [...CSS.matchAll(/(\.s-button[\w-]*(?::hover)?):disabled \{([^}]*)\}/g)];
    expect(disabled.length).toBeGreaterThan(15);
    for (const [, base, body] of disabled) expect(decls(CSS, `${base}[aria-disabled="true"]`), base).toBe(body);
  });

  it('the plant: a primary recipe filled with the accent is caught', () => {
    const planted = CSS.replace(/(\.s-button-primary \{[^}]*?)var\(--action\)/, '$1var(--accent)');
    expect(decls(planted, '.s-button-primary')).not.toMatch(/var\(--action\)/);
  });
});

describe('Button.tsx and the recipes agree', () => {
  it('every recipe Button.tsx names is in strata.css, spelled whole', () => {
    const named = [...new Set([...SRC.matchAll(/'(s-button(?:-[a-z0-9]+)*)'/g)].map((m) => m[1]))];
    expect(named.length).toBeGreaterThan(30);
    const defined = new Set(recipes(CSS));
    for (const r of named) expect(defined.has(r), r).toBe(true);
    // No recipe name is built by interpolation, which a content scan cannot see.
    expect(SRC).not.toMatch(/s-button-\$\{/);
  });

  it('the kit markup carries no utility class (the className strings are recipes only)', () => {
    const code = SRC.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
    const strings = [...code.matchAll(/className=(?:"([^"]*)"|\{`([^`]*)`\}|\{'([^']*)'\})/g)].map((m) => m[1] ?? m[2] ?? m[3]);
    expect(strings.length).toBeGreaterThan(3);
    for (const s of strings) for (const c of s.replace(/\$\{[^}]*\}/g, ' ').split(/\s+/).filter(Boolean)) expect(c, s).toMatch(/^s-button/);
  });
});
