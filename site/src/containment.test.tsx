// @vitest-environment jsdom
/**
 * No kit component positions anything against the page. An `sr-only` text or
 * an `absolute` part needs a positioned ancestor inside the component;
 * without one, its containing block is the page, so inside a scrolling pane
 * it sits far below the pane and grows the document with blank space (the
 * docs site's own `main` showed it on 56 pages). jsdom has no layout, so this
 * reads classes: every such element has an ancestor, inside the rendered
 * example, with `relative`, `absolute`, `fixed` or `sticky`; or is itself
 * `fixed` (a status that is only announced).
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { KitProvider, KIT_DEFAULTS } from '@iluisa/strata/kit';
import { EXAMPLES } from './site/examples';
import { CONFIGS } from './configs';
import { defaultsOf } from './configs/codegen';

beforeAll(() => {
  const g = globalThis as Record<string, unknown>;
  g.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };
  g.IntersectionObserver ??= class { observe() {} unobserve() {} disconnect() {} takeRecords() { return []; } };
  window.matchMedia ??= ((q: string) => ({ matches: false, media: q, onchange: null, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {}, dispatchEvent: () => false })) as typeof window.matchMedia;
  Element.prototype.scrollIntoView ??= function scrollIntoView() {};
});

const POSITIONED = /(?:^|\s)(?:relative|absolute|fixed|sticky)(?:\s|$)/;
const LIFTED = /(?:^|\s)(?:sr-only|absolute)(?:\s|$)/;

/** Elements that would take the page as their containing block. */
export function unanchored(root: HTMLElement): string[] {
  const out: string[] = [];
  for (const el of root.querySelectorAll('*')) {
    const cls = el.getAttribute('class') ?? '';
    if (!LIFTED.test(cls)) continue;
    if ((el as HTMLElement).style.position === 'fixed') continue;
    let p = el.parentElement;
    let ok = false;
    while (p && p !== root) {
      if (POSITIONED.test(p.getAttribute('class') ?? '')) { ok = true; break; }
      p = p.parentElement;
    }
    if (!ok) {
      const host = [...(el.parentElement?.attributes ?? [])].map((a) => a.name).find((n) => n.startsWith('data-')) ?? el.parentElement?.tagName.toLowerCase();
      out.push(`<${el.tagName.toLowerCase()} class="${cls.split(/\s+/).filter((c) => LIFTED.test(c)).join(' ')}"> in ${host}`);
    }
  }
  return out;
}

const withKit = (node: React.ReactNode) => <KitProvider value={KIT_DEFAULTS}>{node}</KitProvider>;

describe('nothing positions against the page', () => {
  it.each(EXAMPLES.map((ex) => [ex.path, ex] as const))('%s', (_path, ex) => {
    const { container } = render(withKit(<ex.Component />));
    expect(unanchored(container)).toEqual([]);
    cleanup();
  });

  it.each(CONFIGS.map((c) => [c.slug, c] as const))('Try it: %s', (_slug, config) => {
    const { container } = render(withKit(<>{config.render(defaultsOf(config))}</>));
    expect(unanchored(container)).toEqual([]);
    cleanup();
  });

  it('flags an sr-only caption with no positioned ancestor, and passes one inside a relative frame', () => {
    const bare = document.createElement('div');
    bare.innerHTML = '<div><table><caption class="sr-only">Services</caption></table></div>';
    expect(unanchored(bare)).toHaveLength(1);
    const framed = document.createElement('div');
    framed.innerHTML = '<div class="dt relative"><table><caption class="sr-only">Services</caption></table></div>';
    expect(unanchored(framed)).toEqual([]);
  });
});
