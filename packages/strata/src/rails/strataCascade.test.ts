// @vitest-environment jsdom
/**
 * `strataCascadeFor` reads the compiled sheet with its cascade layers, and
 * `resolvedValue` ranks a layer before specificity: the kit's own wins hold
 * inside its layers, and a caller's unlayered class beats any kit rule.
 */
import { describe, expect, it } from 'vitest';
import { resolvedValue, specificity } from './tailwindCascade';
import { rulesFromCss, strataCascadeFor } from './strataCascade';

const SHEET = `
@layer x.reset, x.base, x.utilities;
@layer x.utilities { .w-full { width: 100%; } .p-2 { padding: .5rem; } .imp { color: blue !important; } }
@layer x.base { #id.deep .w-full { width: 10px; } .imp { color: red !important; } }
@media (min-width: 640px) { @layer x.utilities { .sm\\:w-1\\/2 { width: 50%; } } }
@keyframes k { from { width: 1px; } }
.own { width: 3px; }
`;

describe('rulesFromCss', () => {
  it('ranks layers by their declaration, keeps media, skips keyframes, leaves unlayered rules without a layer', async () => {
    const rules = await rulesFromCss(SHEET);
    const by = (s: string) => rules.filter((r) => r.selector === s);
    expect(by('.w-full')[0].layer).toBe(2);
    expect(by('#id.deep .w-full')[0].layer).toBe(1);
    expect(by('.sm\\:w-1\\/2')[0]).toMatchObject({ layer: 2, media: '(min-width: 640px)' });
    expect(by('.own')[0].layer).toBeUndefined();
    expect(rules.some((r) => r.selector === 'from')).toBe(false);
  });

  it('a later layer beats a more specific rule in an earlier one; for !important the earlier layer wins', async () => {
    const rules = await rulesFromCss(SHEET);
    document.body.innerHTML = '<div id="id" class="deep"><span class="w-full imp">x</span></div>';
    const el = document.querySelector('span')!;
    expect(specificity('#id.deep .w-full')[0]).toBe(1);
    expect(resolvedValue(rules, el, 'width', 1280)).toBe('100%');
    expect(resolvedValue(rules, el, 'color', 1280)).toBe('red');
  });

  it('the plant: without layers, the more specific rule would win (the ranking is what decides)', async () => {
    const rules = (await rulesFromCss(SHEET)).map(({ layer: _l, ...r }) => r);
    document.body.innerHTML = '<div id="id" class="deep"><span class="w-full imp">x</span></div>';
    expect(resolvedValue(rules, document.querySelector('span')!, 'width', 1280)).toBe('10px');
  });
});

describe('strataCascadeFor', () => {
  it('reads @iluisa/strata/styles.css: the kit rules for the markup, each in a strata layer', async () => {
    document.body.innerHTML = '<div class="w-full rounded-lg bg-sunken p-3"><a class="text-accent">x</a></div>';
    const rules = await strataCascadeFor(document.body.innerHTML);
    expect(rules.length).toBeGreaterThan(0);
    expect(rules.every((r) => r.layer !== undefined)).toBe(true);
    expect(rules.some((r) => r.selector === '.w-full')).toBe(true);
    expect(rules.some((r) => r.selector === '.min-w-56'), 'a rule for a class the markup does not use').toBe(false);
    expect(resolvedValue(rules, document.querySelector('div')!, 'width', 1280)).toBe('100%');
  });

  it("the caller wins: an unlayered class outranks the kit's rule, whatever its specificity", async () => {
    document.body.innerHTML = '<div class="w-full mine">x</div>';
    const kit = await strataCascadeFor(document.body.innerHTML);
    const mine = await rulesFromCss('.mine { width: 12rem; }');
    const el = document.querySelector('div')!;
    expect(resolvedValue([...kit, ...mine], el, 'width', 1280)).toBe('12rem');
    // The plant: the same rule put in a strata layer below utilities loses to the kit.
    const layered = mine.map((r) => ({ ...r, layer: 0 }));
    expect(resolvedValue([...kit, ...layered], el, 'width', 1280)).toBe('100%');
  });
});
