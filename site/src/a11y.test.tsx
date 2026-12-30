// @vitest-environment jsdom
/**
 * Accessibility the site can check without a browser: no tab stop inside an
 * `aria-hidden` picture, every control's name contains its visible words,
 * prose links use the kit's underlined link, a clickable table row is never a
 * button around a link, and every code colour stands 4.5:1 on the code block's
 * ground in both themes. The browser half (axe with layout, reflow at 320 px,
 * the picker and popover keyboards) is `npm run verify:a11y`.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { KitProvider, KIT_DEFAULTS } from '@iluisa/strata/kit';
import { contrastRatio, focusableInsideAriaHidden, labelInNameMismatches } from '@iluisa/strata/kit/testing';
import { CONFIGS } from './configs';
import { defaultsOf } from './configs/codegen';
import { EXAMPLES } from './site/examples';
import { FoldedPage } from './pages/FoldedPage';
import { ENTRIES } from './registry';
import { ComponentPage } from './site/ComponentPage';
import { Overview } from './site/Overview';

const SRC = resolve(__dirname);

beforeAll(() => {
  const g = globalThis as Record<string, unknown>;
  g.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };
  g.IntersectionObserver ??= class { observe() {} unobserve() {} disconnect() {} takeRecords() { return []; } };
  window.matchMedia ??= ((q: string) => ({ matches: false, media: q, onchange: null, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {}, dispatchEvent: () => false })) as typeof window.matchMedia;
  Element.prototype.scrollIntoView ??= function scrollIntoView() {};
});

const withKit = (node: React.ReactNode) => <KitProvider value={KIT_DEFAULTS}>{node}</KitProvider>;

describe('previews and examples', () => {
  it('no "Try it" preview puts a tab stop inside aria-hidden, and every name contains its words', () => {
    const bad: string[] = [];
    for (const c of CONFIGS) {
      const { container } = render(withKit(<>{c.render(defaultsOf(c))}</>));
      for (const f of focusableInsideAriaHidden(container)) bad.push(`${c.slug}: ${f}`);
      for (const f of labelInNameMismatches(container)) bad.push(`${c.slug}: ${f}`);
      cleanup();
    }
    expect(bad).toEqual([]);
  });

  it('no example puts a tab stop inside aria-hidden, and every name contains its words', () => {
    const bad: string[] = [];
    for (const ex of EXAMPLES) {
      const { container } = render(withKit(<ex.Component />));
      for (const f of focusableInsideAriaHidden(container)) bad.push(`${ex.path}: ${f}`);
      for (const f of labelInNameMismatches(container)) bad.push(`${ex.path}: ${f}`);
      cleanup();
    }
    expect(bad).toEqual([]);
  });
});

/**
 * A page draws its Try it and every example side by side, in one document. Two
 * radio groups with one `name` are one group to the browser (picking in one
 * unchecks the other), and a repeated `id` points a label or a description at
 * the wrong element.
 */
describe('instances on one page do not share a radio group or an id', () => {
  function clashes(container: HTMLElement): string[] {
    const bad: string[] = [];
    const where = new Map<string, Set<Element>>();
    for (const r of container.querySelectorAll<HTMLInputElement>('input[type="radio"]')) {
      if (!r.name) { bad.push(`a radio with no group name ("${r.labels?.[0]?.textContent ?? ''}")`); continue; }
      const instance = r.closest('[data-example], [data-try-it]') ?? container;
      where.set(r.name, (where.get(r.name) ?? new Set()).add(instance));
    }
    for (const [name, at] of where) if (at.size > 1) bad.push(`radio group "${name}" spans ${at.size} instances`);
    const ids = new Map<string, number>();
    for (const el of container.querySelectorAll('[id]')) ids.set(el.id, (ids.get(el.id) ?? 0) + 1);
    for (const [id, n] of ids) if (n > 1) bad.push(`id "${id}" ${n} times`);
    return bad;
  }

  it('every component page', () => {
    const bad: string[] = [];
    for (const entry of ENTRIES) {
      const { container } = render(withKit(<ComponentPage entry={entry} />));
      for (const b of clashes(container)) bad.push(`#/${entry.slug}: ${b}`);
      cleanup();
    }
    expect(bad).toEqual([]);
  });

  it('the overview', () => {
    const { container } = render(withKit(<Overview />));
    expect(clashes(container)).toEqual([]);
    cleanup();
  });
});

describe('an example held in a loading state', () => {
  it('says "Loading…" in no live region at rest', () => {
    const bad: string[] = [];
    let held = 0;
    for (const entry of ENTRIES) {
      const { container } = render(withKit(<ComponentPage entry={entry} />));
      for (const r of container.querySelectorAll('[data-preview] :is([role="status"], [aria-live])')) {
        if (!/Loading…$/.test((r.textContent ?? '').trim())) continue;
        held++;
        const live = r.getAttribute('aria-live') ?? (r.getAttribute('role') === 'status' ? 'polite' : 'off');
        if (live !== 'off') bad.push(`#/${entry.slug}: "${(r.textContent ?? '').trim()}" is ${live}`);
      }
      cleanup();
    }
    expect(held).toBeGreaterThan(0);
    expect(bad).toEqual([]);
  });
});

describe('links and rows', () => {
  it('prose links use the kit link (text-accent, underlined at rest), not a bare colour', () => {
    const files = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? files(join(dir, d.name)) : d.name.endsWith('.tsx') && !d.name.includes('.test.') ? [join(dir, d.name)] : []));
    const hits = files(SRC).filter((f) => /text-link hover:underline/.test(readFileSync(f, 'utf8')));
    expect(hits.map((f) => f.replace(`${SRC}/`, ''))).toEqual([]);
  });

  it('the Folded table: no row is a button, and the row link is the target', () => {
    const { container } = render(withKit(<FoldedPage />));
    expect(container.querySelectorAll('tbody tr[role="button"]')).toHaveLength(0);
    expect(container.querySelector('tbody tr td a[href^="#/folded/"]')).toBeTruthy();
    cleanup();
  });
});

describe('code colours', () => {
  const css = readFileSync(resolve(SRC, '../../packages/strata/css/strata.css'), 'utf8');
  const block = (sel: string) => {
    const at = css.indexOf(`${sel} {`);
    return Object.fromEntries([...css.slice(at, css.indexOf('}', at)).matchAll(/--([a-z0-9-]+):\s*(#[0-9a-f]{6})/g)].map((m) => [m[1], m[2]]));
  };
  const light = block(':root');
  const themes = { light, dark: { ...light, ...block('.dark') } };
  /** The preset's text colours a highlight rule may use, by the token each reads. */
  const TOKEN: Record<string, string> = {
    'text-ink': 'fg', 'text-ink-muted': 'fg-muted', 'text-ink-faint': 'fg-faint', 'text-link': 'link',
    'text-violet': 'tone-violet-fg', 'text-info': 'tone-info-fg', 'text-accent': 'accent',
  };

  it('every token class in the highlighter stands 4.5:1 on the code block ground (bg-sunken), both themes', () => {
    const src = readFileSync(resolve(SRC, 'site/highlight.tsx'), 'utf8') + readFileSync(resolve(SRC, 'site/CodeBlock.tsx'), 'utf8');
    const used = [...new Set([...src.matchAll(/\btext-(?:ink(?:-muted|-faint)?|link|violet|info|accent)\b/g)].map((m) => m[0]))];
    expect(used.length).toBeGreaterThan(3);
    expect(src).toMatch(/\bbg-sunken\b/);
    const low: string[] = [];
    for (const [name, t] of Object.entries(themes)) {
      for (const cls of used) {
        const r = contrastRatio(t[TOKEN[cls]], t['bg-sunken']);
        if (r < 4.5) low.push(`${name}: ${cls} ${r.toFixed(2)}:1`);
      }
    }
    expect(low).toEqual([]);
  });
});
