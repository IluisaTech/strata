// @vitest-environment jsdom
/**
 * Layout is proven in a real browser (port/fix11b/kit); these pin the markup and
 * the model.
 */
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { scrollMarginFor } from './ReadoutSplit';
import { formatAgo, formatOn } from './dates';
import { Input } from './Field';
import { DataTable, type Column } from './DataTable';
import { StatusBar } from './StatusBar';
import { StatusDot } from './StatusTag';
import { KeyValues, KeyValue } from './Surfaces';
import { ChartFrame } from './charts/ChartFrame';
import { WorldMap, MapLegend, type WorldMapPin } from './WorldMap';
import { Sheet, SHEET_EXIT_MS } from './Sheet';
import { resolveUnit } from './index';
import { SummaryBars } from './SummaryBars';

afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.useRealTimers(); });

describe('ReadoutSplit scroll margin', () => {
  it('measures the sticky bar from the scroller, not the viewport', () => {
    const scroller = document.createElement('div');
    scroller.style.overflowY = 'auto';
    const el = document.createElement('div');
    scroller.appendChild(el);
    document.body.appendChild(scroller);
    vi.spyOn(scroller, 'getBoundingClientRect').mockReturnValue({ top: 83 } as DOMRect);
    // A bar whose bottom is at 83 + 48 in the viewport covers 48 px of the scroller.
    expect(scrollMarginFor(el, 131)).toBe(48);
    // Never negative.
    expect(scrollMarginFor(el, 40)).toBe(0);
    scroller.remove();
  });
  it('falls back to the viewport when nothing scrolls', () => {
    const el = document.createElement('div');
    document.body.appendChild(el);
    expect(scrollMarginFor(el, 56)).toBe(56);
    el.remove();
  });
});

describe('dates, day first', () => {
  const now = new Date('2026-10-19T12:00:00Z');
  it('formatOn says "on 16 Sep" this year and adds the year otherwise', () => {
    expect(formatOn('2026-09-16T12:00:00Z', { now: now.getTime(), timeZone: 'UTC' })).toBe('on 16 Sep');
    expect(formatOn('2025-10-17T12:00:00Z', { now: now.getTime(), timeZone: 'UTC' })).toBe('on 17 Oct 2025');
  });
  it('formatAgo past a month reads as a day-first date', () => {
    expect(formatAgo('2026-09-16T12:00:00Z', now.getTime())).toBe('on 16 Sep');
    expect(formatAgo('2026-10-19T11:00:00Z', now.getTime())).not.toMatch(/^on /);
  });
});

describe('Input with a suffix (search cancel)', () => {
  it('hides the native cancel button so the suffix is the only control', () => {
    render(<Input type="search" aria-label="Find" suffix={<span>⌘K</span>} />);
    expect(screen.getByLabelText('Find').className).toContain('[&::-webkit-search-cancel-button]:appearance-none');
  });
  it('leaves a plain search field alone', () => {
    render(<Input type="search" aria-label="Find" />);
    expect(screen.getByLabelText('Find').className).not.toContain('search-cancel-button');
  });
});

type Row = { id: string; name: string };
const rows: Row[] = [{ id: 'a', name: 'alpha' }, { id: 'b', name: 'beta' }];
const columns: Column<Row>[] = [
  { key: 'name', header: 'Name', valign: 'top', render: (r) => <><span>{r.name}</span><br /><span>meta</span></> },
  { key: 'state', header: 'State', render: () => 'ok' },
  { key: 'menu', header: <span className="sr-only">Actions</span>, render: (r) => <button type="button">More {r.name}</button> },
];

describe('DataTable valign and onRowDoubleClick', () => {
  it('puts a top column at the top and leaves the rest in the middle', () => {
    const { container } = render(<DataTable columns={columns} rows={rows} rowKey={(r) => r.id} />);
    const tds = container.querySelectorAll('tbody tr:first-child td');
    expect(tds[0].getAttribute('data-valign')).toBe('top');
    expect(tds[0].className).toContain('align-top');
    expect(tds[1].className).not.toContain('align-top');
  });
  it('a table-wide valign applies to every column', () => {
    const { container } = render(<DataTable columns={columns} rows={rows} rowKey={(r) => r.id} valign="top" />);
    for (const td of container.querySelectorAll('tbody tr:first-child td')) expect(td.getAttribute('data-valign')).toBe('top');
  });
  it('opens on a row double-click and not on one inside its controls', () => {
    const open = vi.fn();
    const { container } = render(<DataTable columns={columns} rows={rows} rowKey={(r) => r.id} onRowDoubleClick={open} />);
    const row = container.querySelector('tbody tr[data-row-key="b"]') as HTMLElement;
    expect(row).toBeTruthy();
    fireEvent.doubleClick(row.querySelectorAll('td')[1]);
    expect(open).toHaveBeenCalledWith(rows[1]);
    open.mockClear();
    fireEvent.doubleClick(screen.getByRole('button', { name: 'More beta' }));
    expect(open).not.toHaveBeenCalled();
  });
  it('respects rowClickable', () => {
    const open = vi.fn();
    const { container } = render(<DataTable columns={columns} rows={rows} rowKey={(r) => r.id} onRowDoubleClick={open} rowClickable={(r) => r.id === 'a'} />);
    fireEvent.doubleClick(container.querySelector('tbody tr[data-row-key="b"] td:nth-child(2)') as HTMLElement);
    expect(open).not.toHaveBeenCalled();
  });
});

describe('StatusBar phone="compact"', () => {
  it('keeps the legend on one line: counts with their dots, words for assistive technology', () => {
    const { container } = render(<StatusBar label="Instances" phone="compact" segments={[
      { state: 'running', count: 4 }, { state: 'failed', count: 1 }, { state: 'pending', count: 0 },
    ]} showZero />);
    const ul = container.querySelector('[data-legend-phone]') as HTMLElement;
    expect(ul).toBeTruthy();
    expect(ul.className).toContain('max-sm:flex-nowrap');
    const items = ul.querySelectorAll('li');
    expect(items[0].getAttribute('title')).toBeTruthy();
    expect(items[0].querySelector('.max-sm\\:sr-only')).toBeTruthy();
    expect(items[2].className).toContain('max-sm:hidden');
  });
  it('without it the legend is as before', () => {
    const { container } = render(<StatusBar label="Instances" segments={[{ state: 'running', count: 4 }]} />);
    expect(container.querySelector('[data-legend-phone]')).toBeNull();
  });
});

describe('networking kit requests 1-5', () => {
  it('resolveUnit is exported from the barrel', () => {
    expect(typeof resolveUnit).toBe('function');
  });
  it('StatusDot: a toned dot, named only when given a label', () => {
    const { container, rerender } = render(<StatusDot state="failed" />);
    const dot = container.querySelector('[data-status-dot]') as HTMLElement;
    expect(dot.getAttribute('aria-hidden')).toBe('true');
    expect(dot.className).toContain('rounded-full');
    rerender(<StatusDot state="running" label="Connected" size="md" />);
    const named = screen.getByRole('img', { name: 'Connected' });
    expect(named.className).toContain('h-2');
  });
  it('KeyValues passes data-* and id to its <dl>', () => {
    const { container } = render(<KeyValues data-peer="x" id="kv"><KeyValue label="Port">51820</KeyValue></KeyValues>);
    const dl = container.querySelector('dl') as HTMLElement;
    expect(dl.getAttribute('data-peer')).toBe('x');
    expect(dl.id).toBe('kv');
  });
  it('a compact chart draws its menu once, in the head, named for the chart, only with actions', () => {
    const { rerender } = render(<ChartFrame title="Throughput" compact summary={{ sentence: 'Throughput, flat.', facts: [] }} table={() => <table />}><svg /></ChartFrame>);
    // The table is for screen readers only: nothing on screen opens it.
    expect(screen.queryByRole('button', { name: 'View as table' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Throughput: more' })).toBeNull();
    rerender(<ChartFrame title="Throughput" compact summary={{ sentence: 'Throughput, flat.', facts: [] }} table={() => <table />} actions={[{ label: 'Download CSV', onSelect: () => {} }]}><svg /></ChartFrame>);
    expect(screen.getAllByRole('button', { name: 'Throughput: more' })).toHaveLength(1);
    const more = screen.getByRole('button', { name: 'Throughput: more' });
    expect(more.getAttribute('aria-haspopup')).toBe('menu');
    act(() => { fireEvent.click(more); });
    expect(screen.queryByRole('menuitemcheckbox', { name: 'View as table' })).toBeNull();
    expect(screen.getByRole('menuitem', { name: 'Download CSV' })).toBeTruthy();
  });
});

describe('WorldMap control marker and legend', () => {
  const pins: WorldMapPin[] = [
    { id: 'c1', label: 'South Carolina', name: 'South Carolina: 1 cluster', lat: 33.19, lon: -80.01, weight: 4, state: 'healthy', stateLabel: 'Healthy' },
    { id: 'ctl', label: 'Control plane', name: 'Control plane: South Carolina', lat: 33.19, lon: -80.01, weight: 0, state: 'healthy', stateLabel: 'Healthy', kind: 'control' },
  ];
  it('steps a control diamond aside from the pin it shares a place with', async () => {
    render(<WorldMap label="Fleet" pins={pins} />);
    const ctl = await screen.findByRole('button', { name: 'Control plane: South Carolina' });
    expect(ctl.closest('[data-nudged]')?.getAttribute('data-nudged')).toBe('-25,0');
    const c1 = screen.getByRole('button', { name: 'South Carolina: 1 cluster' });
    expect(c1.closest('[data-nudged]')).toBeNull();
  });
  it('draws the key under the map', async () => {
    render(<WorldMap label="Fleet" pins={pins} legend={[{ key: 'h', label: 'Healthy', count: 1, state: 'healthy' }, { key: 'ctl', label: 'Control plane', swatch: 'control' }]} legendNote="Size follows vCPU" />);
    await screen.findByRole('button', { name: 'South Carolina: 1 cluster' });
    const key = screen.getByRole('list', { name: 'Fleet: key' });
    expect(key.querySelector('[data-legend-key="ctl"] [aria-hidden]')?.className).toContain('rotate-45');
    expect(key.textContent).toContain('Size follows vCPU');
  });
  it('MapLegend alone', () => {
    render(<MapLegend items={[{ key: 'a', label: 'Attention', state: 'attention' }]} />);
    expect(screen.getByRole('list', { name: 'Map key' }).textContent).toContain('Attention');
  });
});

describe('Sheet exit and body drag', () => {
  const motion = (reduce: boolean) => vi.spyOn(window, 'matchMedia').mockImplementation((q: string) => ({
    matches: reduce && q.includes('reduce'), media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {},
  } as unknown as MediaQueryList));

  it('slides out: stays drawn, hidden and inert, then unmounts', () => {
    motion(false);
    vi.useFakeTimers();
    const { rerender } = render(<Sheet open title="Card" onClose={() => {}}><p>Body text</p></Sheet>);
    rerender(<Sheet open={false} title="Card" onClose={() => {}}>{null}</Sheet>);
    const leaving = document.querySelector('[data-sheet-leaving]') as HTMLElement;
    expect(leaving).toBeTruthy();
    expect(leaving.getAttribute('aria-hidden')).toBe('true');
    expect(leaving.textContent).toContain('Body text');
    expect(screen.queryByRole('dialog')).toBeNull();
    act(() => { vi.advanceTimersByTime(SHEET_EXIT_MS + 10); });
    expect(document.querySelector('[data-sheet-leaving]')).toBeNull();
    expect(document.body.textContent).not.toContain('Body text');
  });

  it('under reduced motion it goes at once', () => {
    motion(true);
    const { rerender } = render(<Sheet open title="Card" onClose={() => {}}><p>Body text</p></Sheet>);
    rerender(<Sheet open={false} title="Card" onClose={() => {}}><p>Body text</p></Sheet>);
    expect(document.querySelector('[data-sheet-leaving]')).toBeNull();
  });

  const touch = (el: Element, type: string, y: number, t: number) => {
    const ev = new Event(type, { bubbles: true, cancelable: true }) as Event & Record<string, unknown>;
    const pt = { identifier: 1, clientY: y, clientX: 10, target: el };
    Object.defineProperty(ev, 'touches', { value: type === 'touchend' ? [] : [pt] });
    Object.defineProperty(ev, 'changedTouches', { value: [pt] });
    Object.defineProperty(ev, 'timeStamp', { value: t });
    act(() => { el.dispatchEvent(ev); });
  };

  it('a downward drag on the body at the top dismisses with "drag"', () => {
    motion(false);
    const onClose = vi.fn();
    render(<Sheet open title="Card" onClose={onClose}><p>Body text</p></Sheet>);
    const panel = screen.getByRole('dialog');
    vi.spyOn(panel, 'getBoundingClientRect').mockReturnValue({ height: 400, top: 200 } as DOMRect);
    const body = document.querySelector('[data-sheet-body]') as HTMLElement;
    touch(body, 'touchstart', 300, 0);
    touch(body, 'touchmove', 320, 100);
    touch(body, 'touchmove', 420, 600);
    touch(body, 'touchend', 420, 700);
    expect(onClose).toHaveBeenCalledWith('drag');
  });

  it('a body scrolled down scrolls instead', () => {
    motion(false);
    const onClose = vi.fn();
    render(<Sheet open title="Card" onClose={onClose}><p>Body text</p></Sheet>);
    const body = document.querySelector('[data-sheet-body]') as HTMLElement;
    body.scrollTop = 40;
    touch(body, 'touchstart', 300, 0);
    touch(body, 'touchmove', 420, 600);
    touch(body, 'touchend', 420, 700);
    expect(onClose).not.toHaveBeenCalled();
  });
});

describe('data requests', () => {
  it('SummaryBars: a toolbar of named toggle buttons, roving focus, press to pick', () => {
    const pick = vi.fn();
    render(<SummaryBars label="duration: filter by range" onPick={pick} bins={[
      { key: '0', label: '0–10', size: 4, count: '4 rows' },
      { key: '10', label: '10–20', size: 12, count: '12 rows', pressed: true },
      { key: '20', label: '20–30', size: 0 },
    ]} />);
    const bar = screen.getByRole('toolbar', { name: 'duration: filter by range' });
    const btns = screen.getAllByRole('button');
    expect(btns.map((b) => b.getAttribute('aria-label'))).toEqual(['0–10: 4 rows', '10–20: 12 rows', '20–30: 0']);
    expect(btns.map((b) => b.tabIndex)).toEqual([-1, 0, -1]);
    expect(btns[1].getAttribute('aria-pressed')).toBe('true');
    btns[1].focus();
    fireEvent.keyDown(bar, { key: 'ArrowRight' });
    expect(document.activeElement).toBe(btns[2]);
    fireEvent.keyDown(bar, { key: 'Home' });
    expect(document.activeElement).toBe(btns[0]);
    fireEvent.click(btns[0]);
    expect(pick).toHaveBeenCalledWith('0');
  });
  it('SummaryBars share: widths follow the share', () => {
    render(<SummaryBars orientation="share" label="region" onPick={() => {}} bins={[{ key: 'a', label: 'a', size: 75 }, { key: 'b', label: 'b', size: 25 }]} />);
    expect(screen.getAllByRole('button').map((b) => b.style.width)).toEqual(['75%', '25%']);
  });
  it('DataTable controlled sort: draws the arrow, asks for the next order, keeps the rows', () => {
    const change = vi.fn();
    type R = { id: string; n: number };
    const cols: Column<R>[] = [
      { key: 'id', header: 'Id', render: (r) => r.id },
      { key: 'n', header: 'Count', sortable: true, render: (r) => String(r.n) },
    ];
    const data: R[] = [{ id: 'x', n: 1 }, { id: 'y', n: 9 }];
    const { container, rerender } = render(<DataTable columns={cols} rows={data} rowKey={(r) => r.id} sort={{ key: 'n', dir: 'desc' }} onSortChange={change} />);
    const th = container.querySelectorAll('th')[1];
    expect(th.getAttribute('aria-sort')).toBe('descending');
    // The server sorts: the given order stays.
    expect(Array.from(container.querySelectorAll('tbody tr')).map((r) => r.getAttribute('data-row-key'))).toEqual(['x', 'y']);
    fireEvent.click(screen.getByRole('button', { name: /Count/ }));
    expect(change).toHaveBeenCalledWith({ key: 'n', dir: 'asc' });
    rerender(<DataTable columns={cols} rows={data} rowKey={(r) => r.id} sort={null} onSortChange={change} />);
    expect(container.querySelectorAll('th')[1].getAttribute('aria-sort')).toBeNull();
  });
});
