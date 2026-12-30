// @vitest-environment jsdom
/**
 * The docs site's type scale: no heading is smaller than the body or than the
 * content under it. jsdom does not lay out, so this reads the sizes the stylesheet
 * gives each level and checks a few page types put their headings where those
 * rules reach (a title in the page heading, section heads in a section header,
 * the overview's group heads in its own sections). The browser measure is in the
 * fix-pass proof (`typo.mjs`).
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { KitProvider, KIT_DEFAULTS } from '@iluisa/strata/kit';
import { ENTRIES } from './registry';
import { ComponentPage } from './site/ComponentPage';
import { Overview } from './site/Overview';
import { GetStartedPage } from './pages/GetStartedPage';
import { DocPage } from './pages/DocPage';
import { AgentsPage } from './pages/AgentsPage';

beforeAll(() => {
  const g = globalThis as Record<string, unknown>;
  g.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };
  g.IntersectionObserver ??= class { observe() {} unobserve() {} disconnect() {} takeRecords() { return []; } };
  window.matchMedia ??= ((q: string) => ({ matches: false, media: q, onchange: null, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {}, dispatchEvent: () => false })) as typeof window.matchMedia;
  Element.prototype.scrollIntoView ??= function scrollIntoView() {};
});

const CSS = readFileSync(resolve(__dirname, 'styles.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
/** The font size (px) of the first rule whose selector contains every fragment. */
function size(...fragments: string[]): number {
  for (const m of CSS.matchAll(/([^{}]+)\{([^}]*)\}/g)) {
    if (!fragments.every((f) => m[1].includes(f))) continue;
    const fs = /font-size:\s*([\d.]+)rem/.exec(m[2]);
    if (fs) return Number(fs[1]) * 16;
  }
  throw new Error(`no font-size rule for ${fragments.join(' + ')}`);
}

const BODY = 14; // body { font-size: 0.875rem }
const scale = {
  title: size('[data-page-heading]', ':is(h1, h2, h3, h4, h5, h6)'),
  lead: size('[data-page-heading]', ':is(p, [data-page-meta])'),
  h2: size('[data-section-header] h2:not'),
  h3: size('[data-section-header] h3'),
  h4: size('[data-section-header] h4'),
  overviewGroup: size('[data-overview] > section > [data-section-header] h2'),
  prose: size('[data-doc-prose] :is(p, li, blockquote)'),
};

describe('the docs type scale orders its levels', () => {
  it('title 30, lead 16, h2 20, h3 16, h4 14, prose 15, overview group heads 16', () => {
    expect(scale).toEqual({ title: 30, lead: 16, h2: 20, h3: 16, h4: 14, overviewGroup: 16, prose: 15 });
  });
  it('each heading level is larger than the one under it and never below the body', () => {
    expect(scale.title).toBeGreaterThan(scale.h2);
    expect(scale.h2).toBeGreaterThan(scale.h3);
    expect(scale.h2).toBeGreaterThan(scale.prose);
    expect(scale.h3).toBeGreaterThan(scale.prose);
    expect(scale.h3).toBeGreaterThan(scale.h4);
    expect(scale.h4).toBeGreaterThanOrEqual(BODY);
    expect(scale.overviewGroup).toBeGreaterThan(BODY); // the overview's tile names are 14 or smaller
  });
  it('component pages take the 70ch reading measure for their prose, not their previews, tables or code', () => {
    expect(CSS).toMatch(/\[data-component-page\] :is\(p, li, blockquote\):not\(:where\(\[data-preview\], \[data-try-it\], table, pre, \[data-page-heading\]\) \*\) \{ max-width: 70ch; \}/);
  });
  it('live examples and overview tiles are left on the kit scale', () => {
    for (const m of CSS.matchAll(/([^{}]+)\{[^}]*font-size[^}]*\}/g)) {
      if (m[1].includes('[data-section-header]') && !m[1].includes('[data-overview]')) expect(m[1]).toMatch(/\[data-preview\], \[data-tile-picture\]/);
    }
  });
});

const withKit = (node: React.ReactNode) => <KitProvider value={KIT_DEFAULTS}><div data-content-column>{node}</div></KitProvider>;
const outside = (e: Element) => !e.closest('[data-preview], [data-tile-picture]');

describe('a page puts its headings where the scale reaches', () => {
  const pages: [string, () => React.ReactNode][] = [
    ['get started', () => <GetStartedPage />],
    ['agents', () => <AgentsPage />],
    ['taste', () => <DocPage doc="taste" />],
    ['a component page', () => <ComponentPage entry={ENTRIES.find((e) => e.slug === 'data-table')!} />],
    ['the overview', () => <Overview />],
  ];
  it.each(pages)('%s', (_name, page) => {
    const { container } = render(withKit(page()));
    const h1 = container.querySelector('h1')!;
    expect(h1.closest('[data-page-heading]')).not.toBeNull();
    const heads = [...container.querySelectorAll('h2, h3, h4')].filter(outside);
    expect(heads.length).toBeGreaterThan(0);
    for (const h of heads) expect(h.closest('[data-section-header]'), h.textContent ?? '').not.toBeNull();
    cleanup();
  });
  it('the overview’s group heads are its sections’ own headers', () => {
    const { container } = render(withKit(<Overview />));
    const groups = [...container.querySelectorAll('[data-overview] > section > [data-section-header] h2')];
    expect(groups.length).toBeGreaterThan(3);
    cleanup();
  });
});
