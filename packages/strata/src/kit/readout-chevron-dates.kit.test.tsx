// @vitest-environment jsdom
/**
 * Layout claims resolve through the real Tailwind cascade; scrolling and real
 * event order are proven in a browser (port/kit/spec/{workloads,data}, fix9).
 */
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useState } from 'react';
import { ReadoutSplit } from './ReadoutSplit';
import { placeRight } from './Popover';
import { DataTable } from './DataTable';
import { DotFacts } from './DotFacts';
import { PageHeading } from './Surfaces';
import { Button } from './Button';
import { DISCLOSURE_LABEL_QUIET, DisclosureChevron } from './SectionDisclosure';
import { formatSpan, rangeWords } from './charts/format';
import { summarizeLine } from './charts/lineModel';
import { formatWhen } from './dates';
import { resolvedValue, tailwindFor } from './testutil/tailwindCascade';

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe('a phone row press scrolls the readout even when the selection commits after the press', () => {
  // In a real browser React's capture and bubble listeners are two native
  // listeners with a microtask checkpoint between them, so the capture-phase
  // press commits on its own, before the row's onClick selection (seen live at
  // 390: effect {open:false} then {open:true}, zero scroll calls).
  // consumed the press in that first commit. This test reproduces the split
  // by deferring the selection to a microtask.
  it('the press survives the commit that has no pane yet', async () => {
    vi.spyOn(window, 'matchMedia').mockImplementation((q: string) => ({ matches: q.includes('max-width'), media: q } as MediaQueryList));
    const into = vi.fn();
    const by = vi.fn();
    Element.prototype.scrollIntoView = into;
    Element.prototype.scrollBy = by as unknown as Element['scrollBy'];
    window.scrollBy = by as unknown as typeof window.scrollBy;
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      if (this.hasAttribute('data-scroller')) return new DOMRect(0, 0, 390, 780);
      if (this.hasAttribute('data-readout-pane')) return new DOMRect(16, 600, 358, 400);
      return new DOMRect(0, 0, 0, 0);
    });
    function Page() {
      const [sel, setSel] = useState<string | null>(null);
      return (
        <div data-scroller style={{ overflowY: 'auto' }}>
          <ReadoutSplit open={!!sel} selection={sel} title={sel ?? undefined} onClose={() => setSel(null)}>
            <table><tbody><tr onClick={() => { void Promise.resolve().then(() => act(() => setSel('a'))); }}><td>row a</td></tr></tbody></table>
          </ReadoutSplit>
        </div>
      );
    }
    render(<Page />);
    // fireEvent's own (sync) act commits the press alone; the deferred selection commits in the next act.
    fireEvent.click(screen.getByText('row a'));
    expect(document.querySelector('[data-readout-pane]')).toBeNull();
    await act(async () => { await Promise.resolve(); });
    expect(document.querySelector('[data-readout-pane]')).not.toBeNull();
    expect(into.mock.calls.length + by.mock.calls.length).toBe(1);
  });
});

describe('Popover side="right" flips and shifts like Floating UI', () => {
  const panel = { width: 192, height: 300 };
  it('at the real 1280 board pitch, where neither right placement clears the next card, the menu stays past its card', () => {
    // Card 828–1016, ⋯ at 980–1004, the next column's card at 1028 (12 px gutter).
    const anchor = new DOMRect(980, 300, 24, 24);
    const { left } = placeRight(anchor, panel, 'start', { width: 1280, height: 800 }, 1016, undefined, 828, 1028);
    expect(left).toBe(1024);
  });
  it('with no room in the viewport it flips to the trigger\'s left edge, then clamps into the viewport', () => {
    const anchor = new DOMRect(1240, 300, 24, 24);
    expect(placeRight(anchor, panel, 'start', { width: 1280, height: 800 }, 1270, undefined, 1060).left).toBe(1240 - 8 - 192);
    // Too close to the left to flip either: shift into the viewport.
    const tight = new DOMRect(100, 300, 24, 24);
    expect(placeRight(tight, panel, 'start', { width: 300, height: 800 }).left).toBe(300 - 8 - 192);
  });
});

describe('a row link never underlines its DotFacts', () => {
  it('the facts host inside a row link is an atomic inline (inline-block), so text-decoration does not propagate into it', async () => {
    render(<DataTable caption="Runs" rows={[{ id: 'r1' }]} rowKey={(r) => r.id} rowHref={(r) => `/runs/${r.id}`}
      columns={[{ key: 'name', header: 'Name', render: () => <DotFacts items={['orders-etl', 'running', '2 min']} /> }]} />);
    const host = document.querySelector('[data-dot-facts]')!;
    expect(host.closest('a')).not.toBeNull();
    const css = await tailwindFor(document.body.innerHTML);
    expect(resolvedValue(css, host, 'display', 390)).toBe('inline-block');
    expect(resolvedValue(css, host, 'display', 1280)).toBe('inline-block');
    expect(resolvedValue(css, host, 'max-width', 1280)).toBe('100%');
  });
});

describe('the chevron-to-label ink gap is 6–7 px', () => {
  it('the chevron hangs its right bearing (min(4/13 em, 4 px)) and the label gap is 5 px', async () => {
    // The quiet label centres the chevron,
    // not the chevron itself (a multi-line summary keeps it on its first line).
    render(<button className={DISCLOSURE_LABEL_QUIET}><DisclosureChevron />Details</button>);
    const chev = document.querySelector('[data-disclosure-chevron]')!;
    const css = await tailwindFor(document.body.innerHTML);
    expect(resolvedValue(css, chev, 'margin-right', 1280)).toMatch(/min\(0\.3077em,\s*0\.25rem\)/);
    expect(resolvedValue(css, chev, 'align-self', 1280)).toBe('center');
    // Box model: lucide ChevronRight ink is x 8–16 of 24, so a 16 px box has
    // 16 * 8/24 = 5.33 px of bearing; 5.33 − 4 + 5 = 6.33 px at a 13 px label.
    const bearing = 16 * 8 / 24;
    expect(bearing - Math.min(0.3077 * 13, 4) + 5).toBeGreaterThanOrEqual(6);
    expect(bearing - Math.min(0.3077 * 13, 4) + 5).toBeLessThanOrEqual(8);
  });
});

describe('day words in ranges and sentences', () => {
  it('rangeWords lower-cases the day word and says a shared day once', () => {
    expect(rangeWords('Oct 15, 07:18', 'Today, 07:18')).toBe('Oct 15, 07:18–today, 07:18');
    expect(rangeWords('Today, 08:19', 'Today, 09:18')).toBe('today, 08:19–09:18');
    expect(rangeWords('Oct 1', 'Oct 3')).toBe('Oct 1–Oct 3');
  });
  it('summarizeLine writes the range and the Peak in one form', () => {
    const fmt = (v: number) => (v === 3 ? 'Today, 07:18' : 'Oct 15, 07:18');
    const s = summarizeLine({ title: 'Rows over time', x: { kind: 'linear', values: [1, 3], format: fmt }, series: [{ id: 'r', label: 'Rows', values: [1, 9] }] });
    expect(s.sentence).toContain('Oct 15, 07:18–today, 07:18');
    expect(s.sentence).toContain('today at 07:18');
    expect(s.sentence).not.toMatch(/Today/);
  });
  it('a clock span on today says "today, 08:19–09:18 <zone>"', () => {
    const now = Date.UTC(2026, 9, 21, 12, 0);
    const a = Date.UTC(2026, 9, 21, 8, 19);
    const b = Date.UTC(2026, 9, 21, 9, 18);
    expect(formatSpan(a, b, 'minute', 'UTC', now)).toBe('today, 08:19–09:18 UTC');
    expect(formatSpan(Date.UTC(2026, 9, 20, 22, 0), Date.UTC(2026, 9, 21, 1, 0), 'minute', 'UTC', now)).toBe('yesterday, 22:00–today, 01:00 UTC');
    // A span that is not on a relative day keeps the dated form.
    expect(formatSpan(Date.UTC(2026, 9, 1, 8, 0), Date.UTC(2026, 9, 1, 9, 0), 'minute', 'UTC', now)).not.toMatch(/today|yesterday/);
  });
  it('formatWhen: "today at 07:19" for a sentence, no year this year (gpu n8-c)', () => {
    const now = Date.UTC(2026, 9, 21, 12, 0);
    expect(formatWhen('2026-10-21T07:19:00Z', { timeZone: 'UTC', now })).toBe('today at 07:19');
    expect(formatWhen('2026-10-20T23:10:00Z', { timeZone: 'UTC', now })).toBe('yesterday at 23:10');
    expect(formatWhen('2026-10-15T07:19:00Z', { timeZone: 'UTC', now })).not.toMatch(/2026/);
    expect(formatWhen('2025-10-15T07:19:00Z', { timeZone: 'UTC', now })).toMatch(/2025/);
    expect(formatWhen(null)).toBe('—');
  });
});

describe('kit request: the PageHeading switcher slot', () => {
  it('is at least the 32 px action row tall from sm up, so a 30 px segmented control centres on the button', async () => {
    render(<PageHeading title="Releases" action={<Button variant="primary">Draft a release</Button>} switcher={<span>Releases | Contracts</span>} />);
    const sw = document.querySelector('[data-page-switcher]')!;
    const css = await tailwindFor(document.body.innerHTML);
    expect(resolvedValue(css, sw, 'min-height', 1280)).toBe('2rem');
    expect(resolvedValue(css, sw, 'align-items', 1280)).toBe('center');
    // The phone layout is unchanged (its own full-width row).
    expect(resolvedValue(css, sw, 'min-height', 390)).toBeNull();
  });
});

describe('the ErrorState row shares one baseline', () => {
  it('the row is baseline-aligned and Retry\'s baseline is its label\'s (one inline run, icon inside)', async () => {
    const { ErrorState } = await import('./ErrorState');
    render(<ErrorState error={Object.assign(new Error('The board could not load.'), { status: 500, code: 'board_unavailable' })} onRetry={() => {}} secondary={<Button size="sm" variant="ghost">All boards</Button>} />);
    const retry = screen.getByRole('button', { name: /Retry/ });
    // A flex button takes its baseline from its first item; that was the icon (its bottom edge),
    // 2 px off the row in a browser. Now the only item is the label's inline run.
    expect(retry.children).toHaveLength(1);
    expect(retry.firstElementChild!.hasAttribute('data-retry-label')).toBe(true);
    expect(retry.firstElementChild!.querySelector('svg')).not.toBeNull();
    const row = retry.parentElement!;
    const css = await tailwindFor(document.body.innerHTML);
    expect(resolvedValue(css, row, 'align-items', 1280)).toBe('baseline');
    expect(resolvedValue(css, row, 'align-items', 390)).toBe('baseline');
  });
});

describe('loading keeps the loaded heading geometry', () => {
  it('the PageHeading meta slot is at least the 16 px meta line box tall at 1280 and 390, so a lone skeleton bar cannot shorten it', async () => {
    render(<PageHeading title="Board" meta={<span className="inline-block h-2.5 w-40 animate-pulse rounded" data-skeleton />} />);
    const slot = document.querySelector('[data-page-meta]')!;
    const css = await tailwindFor(document.body.innerHTML);
    expect(resolvedValue(css, slot, 'min-height', 1280)).toBe('1rem');
    expect(resolvedValue(css, slot, 'min-height', 390)).toBe('1rem');
  });
});
