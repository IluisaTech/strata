// @vitest-environment jsdom
/**
 * Self-test for the one cascade helper. Each case would have passed silently
 * with an earlier copy: a `sm:` class whose escaped colon was cut off, and a
 * bracketed value whose comma is a hex escape (`\2c `).
 */
import { afterEach, describe, expect, it } from 'vitest';
import { matching, resolvedPx, resolvedValue, safeMatches, specificity, tailwindFor } from './tailwindCascade';

afterEach(() => { document.body.innerHTML = ''; });

function mount(html: string): HTMLElement {
  document.body.innerHTML = html;
  return document.body.firstElementChild as HTMLElement;
}

describe('tailwindCascade', () => {
  it('resolves a sm: class at the breakpoint and the base value below it', async () => {
    const el = mount('<div class="block sm:grid"></div>');
    const css = await tailwindFor(document.body.innerHTML);
    expect(css.some((r) => r.selector === '.sm\\:grid')).toBe(true);
    expect(resolvedValue(css, el, 'display', 1280)).toBe('grid');
    expect(resolvedValue(css, el, 'display', 390)).toBe('block');
  });

  it('resolves an arbitrary value with an escaped comma', async () => {
    const el = mount('<div class="grid grid-cols-[minmax(0,1fr)_auto]"></div>');
    const css = await tailwindFor(document.body.innerHTML);
    expect(css.some((r) => r.selector.includes('\\2c '))).toBe(true);
    expect(resolvedValue(css, el, 'grid-template-columns', 1280)).toBe('minmax(0,1fr) auto');
  });

  it('an assertion on those values fails when the class is missing', async () => {
    const el = mount('<div class="block"></div><i class="sm:grid grid-cols-[minmax(0,1fr)_auto]"></i>');
    const css = await tailwindFor(document.body.innerHTML);
    // The rules exist (another element uses the classes), but not on this element.
    expect(() => expect(resolvedValue(css, el, 'display', 1280)).toBe('grid')).toThrow();
    expect(() => expect(resolvedValue(css, el, 'grid-template-columns', 1280)).toBe('minmax(0,1fr) auto')).toThrow();
    expect(resolvedValue(css, el, 'grid-template-columns', 1280)).toBeNull();
  });

  it('max-sm: applies only below 640; !important beats order; px from rem', async () => {
    const el = mount('<div class="max-sm:mt-2 mt-4 !mb-1 mb-3"></div>');
    const css = await tailwindFor(document.body.innerHTML);
    expect(resolvedPx(css, el, 'margin-top', 390)).toBe(8);
    expect(resolvedPx(css, el, 'margin-top', 1280)).toBe(16);
    expect(resolvedPx(css, el, 'margin-bottom', 1280)).toBe(4);
  });

  it('matches arbitrary variants with escaped brackets and & (decoded from serialised HTML)', async () => {
    mount('<details open><summary><svg class="[details[open]>summary_&]:rotate-90"></svg></summary></details>');
    const svg = document.querySelector('svg')!;
    const css = await tailwindFor(document.body.innerHTML);
    expect(matching(css, svg, '--tw-rotate')).toEqual(['90deg']);
    (svg.closest('details') as HTMLDetailsElement).open = false;
    expect(matching(css, svg, '--tw-rotate')).toEqual([]);
  });

  it('a hover rule does not apply at rest; a pseudo-element rule never matches the element', async () => {
    const el = mount('<a class="text-ink hover:underline after:block"></a>');
    const css = await tailwindFor(document.body.innerHTML);
    expect(resolvedValue(css, el, 'text-decoration-line', 1280)).toBeNull();
    expect(css.some((r) => r.selector.includes('::after'))).toBe(true);
    expect(resolvedValue(css, el, 'display', 1280)).toBeNull();
    expect(safeMatches(el, '.text-ink')).toBe(true);
  });

  it('specificity counts escaped classes once each', () => {
    expect(specificity('.sm\\:grid')).toEqual([0, 1, 0]);
    expect(specificity('.grid-cols-\\[minmax\\(0\\2c 1fr\\)\\]')).toEqual([0, 1, 0]);
    expect(specificity('.dark .x[aria-expanded="true"]')).toEqual([0, 3, 0]);
    expect(specificity('details[open]>summary .a')).toEqual([0, 2, 2]);
  });
});
