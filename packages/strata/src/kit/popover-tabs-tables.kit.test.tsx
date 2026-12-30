// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import {
  AttentionList, Button, LineChart, PageHeading, Popover, Stepper, Tabs, TimeSeriesChart, placeRight,
} from './index';
import { headingRowFits } from './Surfaces';
import { markFactLineStarts } from './charts/ChartFrame';
import { tickLabelX, textWidth } from './charts/parts';
import { fadeWidths } from './useScrollEdges';
import { ReadoutSplit } from './ReadoutSplit';

const css = readFileSync(resolve(__dirname, '../../css/strata.css'), 'utf8');

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const cls = (el: Element | null) => (el?.getAttribute('class') ?? '').split(/\s+/);
const rect = (left: number, top: number, width: number, height: number) => new DOMRect(left, top, width, height);

describe('Popover side="right"', () => {
  it('flips to the trigger\'s left when the right has no room, rather than clamping back over the trigger', () => {
    // The last Kanban column's ⋯ at x 1168–1184 on a 1280 screen, a 192 px menu.
    const at = placeRight(rect(1168, 400, 16, 16), { width: 192, height: 300 }, 'start', { width: 1280, height: 900 });
    expect(at.left).toBe(1168 - 8 - 192);
    expect(at.left + 192).toBeLessThanOrEqual(1168); // clears its own trigger
  });

  it('still opens on the right where it fits, and clamps only when neither side fits', () => {
    expect(placeRight(rect(600, 400, 16, 16), { width: 192, height: 300 }, 'start', { width: 1280, height: 900 }).left).toBe(624);
    expect(placeRight(rect(100, 400, 16, 16), { width: 380, height: 300 }, 'start', { width: 390, height: 900 }).left).toBe(8);
  });

  it('a content menu grows from its trigger in place; only a rail menu flies in (motion.css)', () => {
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      if (this.tagName === 'BUTTON') return rect(600, 400, 16, 16);
      return rect(0, 0, 192, 120);
    });
    const menu = (name: string) => (
      <Popover side="right" haspopup="menu" aria-label={name} label={name}>{() => <p>items</p>}</Popover>
    );
    render(<div>{menu('Card')}<aside data-band="rail">{menu('Rail')}</aside></div>);
    fireEvent.click(screen.getByRole('button', { name: 'Card' }));
    const card = document.querySelector('[data-popover-layer]')!;
    expect(card.getAttribute('data-motion')).toBe('pop');
    fireEvent.click(screen.getByRole('button', { name: 'Rail' }));
    const panels = Array.from(document.querySelectorAll('[data-popover-layer]'));
    expect(panels.some((p) => p.getAttribute('data-motion') === 'fly')).toBe(true);
    // No panel carries the Tailwind entrance any more: one system, in the kit sheet.
    expect(panels.some((p) => /\banimate-/.test(cls(p).join(' ')))).toBe(false);
  });
});

describe('Tabs: the active last tab', () => {
  it('scrolls the row to its end when the last tab sits under the end fade, so the mask drops', () => {
    vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockReturnValue(400);
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(390);
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      if (this.getAttribute('role') === 'tablist') return rect(0, 0, 390, 40);
      // under the fade, with data-overflow="end" still set).
      if (this.getAttribute('aria-selected') === 'true') return rect(250, 0, 120, 40);
      return rect(0, 0, 0, 0);
    });
    render(<Tabs label="PR" value="files" onChange={() => undefined} tabs={[
      { value: 'conv', label: 'Conversation' }, { value: 'checks', label: 'Checks' }, { value: 'files', label: 'Files changed' },
    ]} />);
    const list = screen.getByRole('tablist');
    expect(list.scrollLeft).toBe(10);
    expect(list.getAttribute('data-overflow')).toBe('start');
  });
});

describe('AttentionList hanging indent', () => {
  it('the indent hangs the paragraph only: every descendant resets it, so a chip keeps its fill on its word', () => {
    const rule = /\[data-attention-row-title\] \* \{ text-indent: 0; \}/;
    expect(css).toMatch(rule);
    const { container } = render(<AttentionList items={[{
      id: 'c', state: 'attention', title: <span className="inline-flex" data-chip>Cluster</span>, action: { label: 'Open' },
    }]} />);
    const title = container.querySelector('[data-attention-row-title]')!;
    expect(cls(title)).toContain('-indent-3');
    // The chip is a descendant the rule reaches.
    expect(title.querySelector('[data-chip]')!.matches('[data-attention-row-title] *')).toBe(true);
  });
});

describe('An attention band above a table', () => {
  it('is its own box, with room before the table\'s', () => {
    expect(css).toContain('[data-attention-list] + [data-table-frame] { margin-top: .75rem; }');
    const items = [{ id: 'w', state: 'attention' as const, title: 'warehouse-hook', action: { label: 'Open' } }];
    const { container } = render(<AttentionList items={items} hideTitle />);
    expect(container.querySelector('ul')!.hasAttribute('data-row-box')).toBe(true);
  });
});

describe('Stepper: current against done', () => {
  const steps = [
    { id: 'a', label: 'System', summary: 'GitHub' },
    { id: 'b', label: 'Connection', summary: 'Webhook URL' },
    { id: 'c', label: 'Handling', summary: '' },
    { id: 'd', label: 'Review', summary: '' },
  ];
  it('the current step is the only ink rule and ink label', () => {
    render(<Stepper variant="segments" showSummary steps={steps} current="c" label="Steps" />);
    const tiles = Array.from(document.querySelectorAll('[data-stepper="segments"] li > *'));
    const ink = tiles.filter((t) => cls(t).includes('border-ink'));
    expect(ink).toHaveLength(1);
    expect(cls(ink[0])).toContain('text-ink');
    for (const done of tiles.slice(0, 2)) {
      expect(cls(done)).toEqual(expect.arrayContaining(['border-edge-strong', 'text-ink-muted']));
      expect(cls(done)).not.toContain('border-ink-muted');
    }
    expect(cls(tiles[3])).toContain('border-edge');
  });

  it('a 2×2 phone grid leaves 12 px between its rows, so the second row\'s rules are not dividers', () => {
    render(<Stepper variant="segments" steps={steps} current="a" label="Steps" />);
    const ol = document.querySelector('[data-stepper="segments"] ol')!;
    if (cls(ol).includes('grid-cols-2')) expect(cls(ol)).toContain('gap-y-3');
  });
});

describe('Chart facts never end a line on "·"', () => {
  const x = [0, 1, 2, 3].map((i) => Date.UTC(2026, 9, 18 + i));
  it('the "·" is no text in any run; it sits in the gap before its run', () => {
    render(<TimeSeriesChart title="Requests" x={x} series={[{ id: 'r', label: 'Requests', values: [3, 9, 4, 21] }]} />);
    const runs = Array.from(document.querySelectorAll('[data-chart-facts] > [data-chart-fact]'));
    expect(runs.length).toBeGreaterThan(1);
    for (const r of runs) expect(r.textContent).not.toMatch(/·/);
    expect(runs[0].querySelector('[data-chart-fact-sep]')).toBeNull();
    for (const r of runs.slice(1)) {
      const sep = r.querySelector('[data-chart-fact-sep]')!;
      expect(cls(sep)).toEqual(expect.arrayContaining(['absolute', 'right-full', "before:content-['·']"]));
    }
  });

  it('a run that starts a wrapped line hides its "·"', () => {
    render(<TimeSeriesChart title="Requests" x={x} series={[{ id: 'r', label: 'Requests', values: [3, 9, 4, 21] }]} />);
    const host = document.querySelector<HTMLElement>('[data-chart-facts]')!;
    const runs = Array.from(host.querySelectorAll<HTMLElement>('[data-chart-fact]'));
    const last = runs[runs.length - 1];
    const sep = last.querySelector<HTMLElement>('[data-chart-fact-sep]')!;
    let wrapped = false;
    runs.forEach((r) => { r.getBoundingClientRect = () => rect(0, wrapped && r === last ? 16 : 0, 50, 16); });
    markFactLineStarts(host);
    expect(sep.style.visibility).toBe(''); // one line: the "·" shows
    wrapped = true;
    markFactLineStarts(host);
    expect(last.hasAttribute('data-line-start')).toBe(true);
    expect(sep.style.visibility).toBe('hidden'); // starts line 2: hidden
  });
});

describe('LineChart gridlines, label column and end tick', () => {
  const x = { kind: 'time' as const, values: [0, 1, 2, 3].map((i) => Date.UTC(2026, 9, 18 + i)) };
  it('gridlines run to the drawing\'s edge, and yAxisWidth sets the label column', () => {
    const { container } = render(<LineChart title="Versions" x={x} yAxisWidth={60} series={[{ id: 'v', label: 'Rows', values: [1, 2, 3, 4] }]} />);
    const grid = Array.from(container.querySelectorAll('svg line')).filter((l) => l.getAttribute('y1') === l.getAttribute('y2'));
    expect(grid.length).toBeGreaterThan(0);
    // useSize's default width is 640 in a test DOM.
    for (const l of grid) {
      // Gridlines stop where the series stop (W − padR 12).
      expect(l.getAttribute('x2')).toBe('640'); // No end labels → padR 0
      expect(l.getAttribute('x1')).toBe('70');
    }
  });

  it('a tick label is centred on its point, shifted only as far as staying inside the drawing takes', () => {
    const half = textWidth('Oct 21') / 2;
    expect(tickLabelX(320, 'Oct 21', 640)).toBe(320);
    expect(tickLabelX(628, 'Oct 21', 640)).toBe(640 - half); // never past the edge
    expect(tickLabelX(4, 'Oct 15', 640)).toBe(half);
  });

  it('both charts draw their x labels middle-anchored inside [0, W]', () => {
    const { container } = render(<TimeSeriesChart title="R" x={x.values} series={[{ id: 'r', label: 'R', values: [1, 2, 3, 4] }]} />);
    const labels = Array.from(container.querySelectorAll('svg text[text-anchor="middle"]'));
    expect(labels.length).toBeGreaterThan(0);
    for (const t of labels) {
      const lx = Number(t.getAttribute('x'));
      const half = textWidth(t.textContent ?? '') / 2;
      expect(lx - half).toBeGreaterThanOrEqual(0);
      expect(lx + half).toBeLessThanOrEqual(640);
    }
  });
});

describe('Table edge fade covers the cut column', () => {
  it('fades the visible part of the column the edge cuts, clamped to 12–40 px', () => {
    // "2 d" of a column 30 px into view: the whole sliver fades.
    expect(fadeWidths({ left: 0, right: 390 }, [{ left: 0, right: 200 }, { left: 200, right: 360 }, { left: 360, right: 460 }]).end).toBe(30);
    // A column 100 px into view fades its last 40 px, never the fitting column.
    expect(fadeWidths({ left: 0, right: 390 }, [{ left: 0, right: 290 }, { left: 290, right: 500 }]).end).toBe(40);
    // The edge between columns: the 12 px minimum.
    expect(fadeWidths({ left: 0, right: 390 }, [{ left: 0, right: 390 }, { left: 390, right: 500 }]).end).toBe(12);
    // Scrolled: the start edge cuts a column with 20 px left in view.
    expect(fadeWidths({ left: 0, right: 390 }, [{ left: -80, right: 20 }, { left: 20, right: 300 }]).start).toBe(20);
  });

  it('the mask reads the measured widths', () => {
    expect(css).toContain('.table-scroll[data-overflow="end"] { mask-image: linear-gradient(to right, #000 calc(100% - var(--fade-end, .75rem)), transparent); }');
    expect(css).toContain('var(--fade-start, .75rem)');
    // With a sticky name column the start side does not
    // fade — the column sits there; "both" fades the end only.
    expect(css).toContain('.table-scroll[data-sticky-first][data-overflow="start"] { mask-image: none; }');
    expect(css).toContain('.table-scroll[data-sticky-first][data-overflow="both"] { mask-image: linear-gradient(to right, #000 calc(100% - var(--fade-end, .75rem)), transparent); }');
  });
});

describe('PageHeading: a title never wraps for its action', () => {
  const widths = (title: number, action: number, avail: number) => {
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(function (this: HTMLElement) {
      return this.hasAttribute('data-page-heading') ? avail : 0;
    });
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      if (this.hasAttribute('data-page-title-row')) return rect(0, 0, title, 32);
      if (this.hasAttribute('data-page-action')) return rect(0, 0, action, 32);
      return rect(0, 0, 0, 0);
    });
  };

  it('keeps the action on the title row when both fit', () => {
    widths(120, 140, 358);
    render(<PageHeading title="Keys" action={<Button>New key</Button>} />);
    const action = document.querySelector('[data-page-action]')!;
    expect(cls(action)).toEqual(expect.arrayContaining(['max-sm:col-start-2', 'max-sm:row-start-1']));
    expect(document.querySelector('[data-page-heading]')!.hasAttribute('data-action-row')).toBe(false);
  });

  it('drops the action to its own full-width row when the title would wrap', () => {
    // "Usage & performance" (≈ 200 px with its "?") + a 140 px select > 358 - 16.
    widths(210, 140, 358);
    render(<PageHeading title="Usage & performance" action={<Button>Last 24 hours</Button>} />);
    const action = document.querySelector('[data-page-action]')!;
    expect(document.querySelector('[data-page-heading]')!.hasAttribute('data-action-row')).toBe(true);
    expect(cls(action)).toContain('max-sm:col-span-2');
    expect(cls(action)).not.toContain('max-sm:col-start-2');
    expect(cls(action)).not.toContain('max-sm:max-w-[14rem]');
    expect(cls(document.querySelector('[data-page-title-row]'))).toContain('max-sm:col-span-2');
  });

  it('measures natural widths and restores the styles it borrowed', () => {
    const root = document.createElement('div');
    const titleRow = document.createElement('div');
    const tag = document.createElement('h1');
    titleRow.appendChild(tag);
    const action = document.createElement('div');
    Object.defineProperty(root, 'clientWidth', { value: 358 });
    titleRow.getBoundingClientRect = () => rect(0, 0, titleRow.style.width === 'max-content' && tag.style.whiteSpace === 'nowrap' ? 190 : 0, 32);
    action.getBoundingClientRect = () => rect(0, 0, action.style.width === 'max-content' ? 160 : 0, 32);
    expect(headingRowFits(root, titleRow, action)).toBe(false); // 190 + 16 + 160 > 358
    expect(titleRow.style.width).toBe('');
    expect(tag.style.whiteSpace).toBe('');
    expect(action.style.maxWidth).toBe('');
  });
});

describe('Open trigger and selected segment in dark', () => {
  it('a popover trigger carries the dark open-fill hook; a plain disclosure does not', () => {
    render(<div>
      <Button variant="ghost" aria-haspopup="menu" aria-expanded>Filters</Button>
      <Button variant="ghost" aria-expanded>Collapse</Button>
    </div>);
    expect(screen.getByRole('button', { name: 'Filters' }).hasAttribute('data-open-fill')).toBe(true);
    expect(screen.getByRole('button', { name: 'Collapse' }).hasAttribute('data-open-fill')).toBe(false);
    // The value is the named token `--fill-open`.
    expect(css).toContain('.dark [data-open-fill][aria-expanded="true"] { background-color: var(--fill-open); }');
    expect(css).toContain('--fill-open: #2b2b32;');
  });

  it('the dark selected segment keeps the action fill (no dark override)', () => {
    expect(css).not.toMatch(/\.dark \[data-segment-selected\]/);
  });
});

describe('ReadoutSplit scrolls the least it takes', () => {
  const setup = (paneTop: number, paneH: number, actsBottom: number) => {
    vi.spyOn(window, 'matchMedia').mockImplementation((q: string) => ({ matches: q.includes('max-width'), media: q } as MediaQueryList));
    vi.spyOn(window, 'innerHeight', 'get').mockReturnValue(844);
    const into = vi.fn();
    const by = vi.fn();
    Element.prototype.scrollIntoView = into;
    Element.prototype.scrollBy = by as unknown as Element['scrollBy'];
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      if (this.hasAttribute('data-scroller')) return rect(0, 0, 390, 780);
      if (this.hasAttribute('data-readout-pane')) return rect(0, paneTop, 360, paneH);
      if (this.hasAttribute('data-readout-actions')) return rect(0, actsBottom - 32, 360, 32);
      return rect(0, 0, 0, 0);
    });
    render(
      <div data-scroller style={{ overflowY: 'auto' }}>
        <ReadoutSplit open title="Globex" actions={<Button>Edit</Button>} onClose={() => undefined}><table><tbody><tr><td>rows</td></tr></tbody></table></ReadoutSplit>
      </div>,
    );
    // The scroll follows a press on a row, never the mount.
    fireEvent.click(screen.getByText('rows'));
    return { into, by };
  };

  it('a short readout whose actions are below the view moves up just enough (not to the page top)', () => {
    const { into, by } = setup(400, 420, 808);
    expect(into).not.toHaveBeenCalled();
    // Measured from the card's bottom (400 + 420), not the actions'.
    expect(by).toHaveBeenCalledWith(expect.objectContaining({ top: 820 + 16 - 780 }));
  });

  it('a readout taller than the view still puts its head at the top', () => {
    const { into, by } = setup(400, 1000, 1390);
    expect(by).not.toHaveBeenCalled();
    expect(into).toHaveBeenCalled();
  });
});

describe('Popover side="right": first row level with the trigger', () => {
  it('centres the first row on the trigger when its offset is known', () => {
    // A 16 px ⋯ at y 355; the first item's centre is 4 + 16 = 20 px into the panel.
    const at = placeRight(rect(600, 355, 16, 16), { width: 192, height: 300 }, 'start', { width: 1280, height: 900 }, undefined, 20);
    expect(at.top + 20).toBe(355 + 8);
  });
  it('without it, the panel top meets the trigger top, as before', () => {
    expect(placeRight(rect(600, 355, 16, 16), { width: 192, height: 300 }, 'start', { width: 1280, height: 900 }).top).toBe(355);
  });
});

describe('StatusBar legend', () => {
  it('a chosen state underlines word and count as one run, and a legend slot sits on the legend row', async () => {
    const { StatusBar } = await import('./StatusBar');
    render(<StatusBar label="Runs" selected="attention" onSelect={() => undefined}
      segments={[{ state: 'attention', count: 2, label: 'Needs attention' }, { state: 'running', count: 3 }]}
      legendExtra={<button type="button">Alerts 2</button>} />);
    const labels = Array.from(document.querySelectorAll('[data-legend-label]'));
    const chosen = labels.find((l) => /Needs attention/.test(l.textContent ?? ''))!;
    expect(cls(chosen)).toContain('underline');
    expect(chosen.textContent).toBe('Needs attention 2');
    expect(cls(chosen.closest('button'))).not.toContain('underline');
    const extra = document.querySelector('[data-legend-extra]')!;
    expect(extra.closest('ul')!.getAttribute('aria-label')).toBe('Runs, by state');
  });
});

describe('SectionCard action', () => {
  it('shares one 32 px centred line box with the title, top-aligned', async () => {
    const { SectionCard } = await import('./SectionCard');
    render(<SectionCard id="perf" title="Performance" action={<button type="button">24h</button>}><p>x</p></SectionCard>);
    const row = document.querySelector('[data-section-title-row]')!;
    const action = document.querySelector('[data-section-action]')!;
    expect(cls(row)).toEqual(expect.arrayContaining(['min-h-8', 'items-center']));
    expect(cls(action)).toEqual(expect.arrayContaining(['min-h-8', 'items-center']));
    expect(cls(action.parentElement)).toContain('items-start');
    expect(cls(action.parentElement)).not.toContain('items-end');
  });
});

describe('BrowseBand open glyph', () => {
  it('keeps the panel glyph when open; no "✕" beside the file name', async () => {
    const { BrowseBand } = await import('./BrowseBand');
    vi.spyOn(window, 'matchMedia').mockImplementation((q: string) => ({ matches: true, media: q, addEventListener() {}, removeEventListener() {} } as unknown as MediaQueryList));
    render(<BrowseBand label="Files" band={<p>tree</p>}><p>content</p></BrowseBand>);
    const btn = screen.getByRole('button', { name: /Browse/ });
    fireEvent.click(btn);
    expect(btn.getAttribute('aria-expanded')).toBe('true');
    expect(btn.querySelector('.lucide-x')).toBeNull();
    expect(btn.querySelector('.lucide-panel-left')).not.toBeNull();
  });
});

describe('Popover focus leaving', () => {
  it('closes when focus moves out to a control elsewhere, and leaves focus there', () => {
    render(
      <>
        <Popover label="Filter">{() => <input aria-label="Name contains" />}</Popover>
        <button type="button">Elsewhere</button>
      </>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Filter' }));
    const field = screen.getByRole('textbox', { name: 'Name contains' });
    field.focus();
    const elsewhere = screen.getByRole('button', { name: 'Elsewhere' });
    fireEvent.blur(field, { relatedTarget: elsewhere });
    elsewhere.focus();
    expect(screen.queryByRole('textbox', { name: 'Name contains' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Filter' }).getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(elsewhere);
  });

  it('stays open when focus moves back to its trigger or within it', () => {
    render(<Popover label="Filter">{() => <><input aria-label="A" /><input aria-label="B" /></>}</Popover>);
    fireEvent.click(screen.getByRole('button', { name: 'Filter' }));
    fireEvent.blur(screen.getByRole('textbox', { name: 'A' }), { relatedTarget: screen.getByRole('textbox', { name: 'B' }) });
    expect(screen.getByRole('textbox', { name: 'B' })).toBeTruthy();
  });
});
