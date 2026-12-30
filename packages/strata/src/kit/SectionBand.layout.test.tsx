// @vitest-environment jsdom
/**
 * A band and the page beside it: at `md` and up the content is one column that
 * fills the space beside the band (never `display: contents`, which made a plain
 * child a shrink-wrapped flex item about 300 px wide), parted from the band by
 * the page gutter while the band shows.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SectionBand } from './index';

const css = readFileSync(resolve(__dirname, '../../css/strata.css'), 'utf8');
const items = [{ id: 'general', label: 'General' }, { id: 'members', label: 'Members' }];
const wide = () => { vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} })); };

beforeEach(wide);
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe('SectionBand content beside the band', () => {
  it('is a column that fills the rest of the row, with the gutter', () => {
    const { container } = render(
      <SectionBand title="Settings" navLabel="Settings" basePath="/settings" items={items} active="general" onSectionChange={() => {}}>
        <div data-testid="page">Page</div>
      </SectionBand>,
    );
    const content = container.querySelector('[data-band-content]')!;
    const cls = content.className.split(/\s+/);
    expect(cls).not.toContain('contents');
    for (const c of ['flex', 'flex-1', 'min-w-0', 'min-h-0', 'flex-col', 'band-content-gutter']) expect(cls, c).toContain(c);
    // The band and the content are the row's two items: the content is the one that grows.
    expect(content.parentElement!.className.split(/\s+/)).toContain('flex');
    expect(content.previousElementSibling!.matches('aside.section-navigation')).toBe(true);
    expect(content.querySelector('[data-testid="page"]')).not.toBeNull();
    expect(css).toMatch(/\.band-content-gutter \{ padding-left: var\(--band-gutter, 2rem\); \}/);
  });

  it('has no gutter when the band is hidden, so the page keeps its own edge', () => {
    const { container } = render(
      <SectionBand title="Settings" navLabel="Settings" basePath="/settings" items={items} active="general" onSectionChange={() => {}} hideBand>
        <div>Page</div>
      </SectionBand>,
    );
    const cls = container.querySelector('[data-band-content]')!.className.split(/\s+/);
    expect(cls).toContain('flex-1');
    expect(cls).not.toContain('band-content-gutter');
  });
});
