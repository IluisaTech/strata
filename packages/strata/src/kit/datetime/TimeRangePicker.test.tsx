// @vitest-environment jsdom
/**
 * `TimeRangePicker` and its grammar (`timeRange.ts`): relative ends resolve in
 * the zone, typed shorthand becomes the stored form, ambiguity is refused with
 * both readings, a clock change shows both offsets, Apply and Escape do what
 * they say, refresh pauses, and the compact windows variant picks its control.
 */
import { useState } from 'react';
import { act, cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { axeCheck, labelInNameMismatches } from '../testing';
import { viewerZone } from './iso';
import { TimeRangePicker, timeText, zoneWords, type TimeRangeRefresh } from './TimeRangePicker';
import {
  normalizeTimeInput, rangeProblem, rangeWords, resolveRange, resolveTime, shiftRange, windowRange, zoomOut, type TimeRange, type TimeZoneChoice,
} from './timeRange';

const NOW = new Date('2026-12-16T12:00:00Z');
const UTC = { now: NOW, zone: 'UTC', locale: 'en-US' } as const;
const at = (expr: string, end = false, o: object = UTC) => resolveTime(expr, end, o)?.toString();

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(NOW);
});
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe('the grammar', () => {
  it('now and offsets in every unit; m is a minute and M a month', () => {
    expect(at('now')).toBe('2026-12-16T12:00:00+00:00[UTC]');
    expect(at('now-15m')).toBe('2026-12-16T11:45:00+00:00[UTC]');
    expect(at('now-2M')).toBe('2026-10-16T12:00:00+00:00[UTC]');
    expect(at('now-1Q')).toBe('2026-09-16T12:00:00+00:00[UTC]');
    expect(at('now+1w')).toBe('2026-12-23T12:00:00+00:00[UTC]');
    expect(at('now-30s')).toBe('2026-12-16T11:59:30+00:00[UTC]');
  });
  it('rounding: the start of the unit for From, its last millisecond for To', () => {
    expect(at('now/d')).toBe('2026-12-16T00:00:00+00:00[UTC]');
    expect(at('now/d', true)).toBe('2026-12-16T23:59:59.999+00:00[UTC]');
    expect(at('now-1d/d')).toBe('2026-12-15T00:00:00+00:00[UTC]');
    expect(at('now/d+8h')).toBe('2026-12-16T08:00:00+00:00[UTC]');
    // en-US weeks start on Sunday.
    expect(at('now/w')).toBe('2026-12-13T00:00:00+00:00[UTC]');
    expect(at('now/M')).toBe('2026-12-01T00:00:00+00:00[UTC]');
    expect(at('now/Q')).toBe('2026-10-01T00:00:00+00:00[UTC]');
    expect(at('now/Q', true)).toBe('2026-12-31T23:59:59.999+00:00[UTC]');
    expect(at('now/y')).toBe('2026-01-01T00:00:00+00:00[UTC]');
  });
  it('now/d counts in the zone: today starts at a different instant in Tokyo', () => {
    expect(at('now/d', false, { ...UTC, zone: 'Asia/Tokyo' })).toBe('2026-12-16T00:00:00+09:00[Asia/Tokyo]');
    const tokyo = resolveRange({ from: 'now/d', to: 'now' }, { ...UTC, zone: 'Asia/Tokyo' })!;
    const utc = resolveRange({ from: 'now/d', to: 'now' }, UTC)!;
    expect(new Date(tokyo.start.replace(/\[.*\]$/, '')).getTime()).not.toBe(new Date(utc.start.replace(/\[.*\]$/, '')).getTime());
  });
  it('typed shorthand becomes the stored form', () => {
    const n = (t: string, end = false) => normalizeTimeInput(t, end, { ...UTC, zone: 'Europe/Madrid' });
    expect(n('now-6h')).toEqual({ value: 'now-6h' });
    expect(n('15m')).toEqual({ value: 'now-15m' });
    expect(n('1M')).toEqual({ value: 'now-1M' });
    expect(n('3 hours ago')).toEqual({ value: 'now-3h' });
    expect(n('last hour')).toEqual({ value: 'now-1h' });
    expect(n('today')).toEqual({ value: 'now/d' });
    expect(n('Yesterday')).toEqual({ value: 'now-1d/d' });
    expect(n('week to date')).toEqual({ value: 'now/w' });
    expect(n('1700000000')).toEqual({ value: '2023-11-14T23:13:20+01:00[Europe/Madrid]' });
    expect(n('1700000000000')).toEqual({ value: '2023-11-14T23:13:20+01:00[Europe/Madrid]' });
    expect(n('2026-11-02 13:05')).toEqual({ value: '2026-11-02T13:05:00+01:00[Europe/Madrid]' });
    expect(n('2026-11-02')).toEqual({ value: '2026-11-02T00:00:00+01:00[Europe/Madrid]' });
    expect(n('2026-11-02', true)).toEqual({ value: '2026-11-02T23:59:59.999+01:00[Europe/Madrid]' });
    expect(n('2026-11-02T13:05:00Z')).toEqual({ value: '2026-11-02T13:05:00Z' });
    expect(n('13/04/2026')).toEqual({ value: '2026-04-13T00:00:00+02:00[Europe/Madrid]' });
  });
  it('an ambiguous date is refused with both readings; nonsense says what to type', () => {
    const r = normalizeTimeInput('03/04/2026', false, UTC);
    expect('error' in r && r.error).toMatch(/could be 4 Mar 2026 or 3 Apr 2026|could be Mar 4, 2026 or Apr 3, 2026/);
    expect('error' in r && r.error).toContain('2026-03-04 or 2026-04-03');
    expect('error' in normalizeTimeInput('soon', false, UTC)).toBe(true);
    expect('error' in normalizeTimeInput('2026-02-30', false, UTC)).toBe(true);
  });
  it('words: a quick range by its label, a relative window, exact times in the zone', () => {
    expect(rangeWords({ from: 'now-1h', to: 'now' })).toBe('Last 1 hour');
    expect(rangeWords({ from: 'now-90m', to: 'now' })).toBe('Last 90 minutes');
    expect(rangeWords({ from: 'now/d', to: 'now' })).toBe('Today so far');
    const r = resolveRange({ from: '2026-11-02T13:05:00Z', to: '2026-11-02T14:05:00Z' }, { ...UTC, locale: 'en-GB' })!;
    expect(r.words).toBe('2 Nov 2026, 13:05 to 2 Nov 2026, 14:05');
    expect(r.live).toBe(false);
    expect(resolveRange({ from: 'now-1h', to: 'now' }, UTC)!.live).toBe(true);
  });
  it('a range across a clock change shows both offsets', () => {
    const r = resolveRange({ from: '2026-03-28T12:00:00Z', to: '2026-03-29T12:00:00Z' }, { ...UTC, zone: 'Europe/Madrid', locale: 'en-GB' })!;
    expect(r.words).toMatch(/GMT\+1 to .*GMT\+2/);
  });
  it('the problems: order, length, the oldest kept, the future', () => {
    expect(rangeProblem({ from: 'now', to: 'now-1h' }, UTC)).toBe('From is after To');
    expect(rangeProblem({ from: 'now-40d', to: 'now' }, { ...UTC, maxSpan: { days: 30 } })).toBe('Longer than 30 days');
    expect(rangeProblem({ from: 'now-100d', to: 'now-95d' }, { ...UTC, minFrom: 'now-90d' })).toMatch(/^Starts before the oldest data kept/);
    expect(rangeProblem({ from: 'now-1h', to: '2026-12-17T00:00:00Z' }, UTC)).toBe('Ends in the future');
    expect(rangeProblem({ from: 'now-1h', to: '2026-12-17T00:00:00Z' }, { ...UTC, allowFuture: true })).toBe('');
    expect(rangeProblem({ from: 'now-1h', to: 'now' }, UTC)).toBe('');
  });
  it('step and zoom: half the span, stopping at now; zoom out keeps a relative window relative', () => {
    expect(zoomOut({ from: 'now-1h', to: 'now' }, UTC)).toEqual({ from: 'now-2h', to: 'now' });
    expect(shiftRange({ from: 'now-2h', to: 'now' }, -1, UTC)).toEqual({ from: '2026-12-16T09:00:00+00:00[UTC]', to: '2026-12-16T11:00:00+00:00[UTC]' });
    // Later from an exact range near now stops at now and keeps the span.
    expect(shiftRange({ from: '2026-12-16T10:00:00Z', to: '2026-12-16T11:30:00Z' }, 1, UTC)).toEqual({ from: '2026-12-16T10:30:00+00:00[UTC]', to: '2026-12-16T12:00:00+00:00[UTC]' });
    expect(zoomOut({ from: '2026-12-16T10:00:00Z', to: '2026-12-16T11:00:00Z' }, UTC)).toEqual({ from: '2026-12-16T09:30:00+00:00[UTC]', to: '2026-12-16T11:30:00+00:00[UTC]' });
    expect(windowRange('24h')).toEqual({ from: 'now-24h', to: 'now' });
  });
  it('field text: grammar as written, instants as wall times, whole days as dates', () => {
    expect(timeText('now-1h', 'UTC')).toBe('now-1h');
    expect(timeText('2026-11-02T13:05:00Z', 'Europe/Madrid')).toBe('2026-11-02 14:05');
    expect(timeText('2026-11-02T23:59:59.999+01:00[Europe/Madrid]', 'Europe/Madrid')).toBe('2026-11-02');
  });
});

function Host({ initial = { from: 'now-1h', to: 'now' }, zone: z0 = 'UTC' as TimeZoneChoice, onChange = vi.fn(), onZone = vi.fn(), ...rest }: {
  initial?: TimeRange; zone?: TimeZoneChoice; onChange?: (r: TimeRange) => void; onZone?: (z: TimeZoneChoice) => void;
  maxSpan?: { days: number }; refresh?: TimeRangeRefresh;
}) {
  const [v, setV] = useState(initial);
  const [z, setZ] = useState<TimeZoneChoice>(z0);
  return (
    <TimeRangePicker
      value={v}
      onChange={(r) => { setV(r); onChange(r); }}
      zone={z}
      onZoneChange={(x) => { setZ(x); onZone(x); }}
      step
      locale="en-GB"
      {...rest}
    />
  );
}
const trigger = () => screen.getByRole('button', { description: 'Time range' });
const panel = () => screen.queryByRole('dialog', { name: 'Time range' });

describe('TimeRangePicker', () => {
  it('closed: one button with the words and the zone, step buttons by name', () => {
    render(<Host />);
    expect(trigger().getAttribute('aria-label')).toBe('Last 1 hour UTC');
    // The text as drawn starts the name, with a real space between words and zone (axe reads it so).
    expect(trigger().textContent!.startsWith('Last 1 hour UTC')).toBe(true);
    for (const n of ['Earlier', 'Later', 'Zoom out']) expect(screen.getByRole('button', { name: n })).toBeTruthy();
    // At now, Later has nowhere to go.
    expect((screen.getByRole('button', { name: 'Later' }) as HTMLButtonElement).disabled).toBe(true);
  });
  it('the browser zone is always named', () => {
    render(<TimeRangePicker value={{ from: 'now-1h', to: 'now' }} onChange={() => {}} />);
    expect(trigger().getAttribute('aria-label')).toBe(`Last 1 hour ${viewerZone()}, browser time`);
    expect(zoneWords('browser')).toMatch(/^Browser time \(.+\)$/);
  });
  it('label in name: the trigger name starts with the words it shows, every zone', () => {
    for (const zone of ['browser', 'UTC', 'Europe/Madrid'] as const) {
      const { container } = render(<TimeRangePicker value={{ from: 'now-1h', to: 'now' }} onChange={() => {}} zone={zone} />);
      expect(labelInNameMismatches(container, { startsWith: true })).toEqual([]);
      expect(trigger().getAttribute('aria-describedby')).toBeTruthy();
      cleanup();
    }
  });
  it('opens on the filter; the applied quick range is selected; Enter applies the active one', async () => {
    const u = userEvent.setup();
    const onChange = vi.fn();
    render(<Host onChange={onChange} />);
    await u.click(trigger());
    expect(panel()).not.toBeNull();
    expect(document.activeElement?.getAttribute('role')).toBe('combobox');
    expect(screen.getByRole('option', { name: 'Last 1 hour' }).getAttribute('aria-selected')).toBe('true');
    await u.keyboard('15m');
    expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['Last 15 minutes']);
    await u.keyboard('{Enter}');
    expect(onChange).toHaveBeenLastCalledWith({ from: 'now-15m', to: 'now' });
    expect(panel()).toBeNull();
    expect(document.activeElement).toBe(trigger());
    expect(trigger().getAttribute('aria-label')).toBe('Last 15 minutes UTC');
  });
  it('typing a window that is not listed offers it', async () => {
    const u = userEvent.setup();
    render(<Host />);
    await u.click(trigger());
    await u.keyboard('90 minutes');
    expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['Last 90 minutes']);
  });
  it('From is described by the hint and the instant it resolves to, which follows the text', async () => {
    const u = userEvent.setup();
    render(<Host />);
    await u.click(trigger());
    const from = screen.getByRole('textbox', { name: 'From' });
    const said = () => (from.getAttribute('aria-describedby') ?? '').split(' ').map((i) => document.getElementById(i)?.textContent).join(' | ');
    expect(said()).toBe('now-6h, now/d, 15m, yesterday, or YYYY-MM-DD HH:mm | From: 16 Dec 2026, 11:00 UTC');
    await u.clear(from);
    await u.type(from, 'now-3h');
    expect(said()).toContain('From: 16 Dec 2026, 09:00 UTC');
    expect(document.getElementById(from.getAttribute('aria-describedby')!.split(' ')[1])!.getAttribute('aria-live')).toBe('polite');
  });
  it('Enter in From applies; the exact fields show the instants', async () => {
    const u = userEvent.setup();
    const onChange = vi.fn();
    render(<Host onChange={onChange} />);
    await u.click(trigger());
    const exact = screen.getByRole('group', { name: 'From, exact' });
    expect(exact.textContent).toMatch(/16.*12.*2026.*11.*00/);
    const from = screen.getByRole('textbox', { name: 'From' });
    await u.clear(from);
    await u.type(from, 'yesterday{Enter}');
    expect(onChange).toHaveBeenLastCalledWith({ from: 'now-1d/d', to: 'now' });
  });
  it('nonsense keeps Apply disabled with the reason; Escape discards what was typed', async () => {
    const u = userEvent.setup();
    const onChange = vi.fn();
    render(<Host onChange={onChange} />);
    await u.click(trigger());
    const from = screen.getByRole('textbox', { name: 'From' });
    await u.clear(from);
    await u.type(from, 'soon');
    const apply = screen.getByRole('button', { name: 'Apply time range' }) as HTMLButtonElement;
    expect(apply.disabled).toBe(true);
    expect(document.getElementById(apply.getAttribute('aria-describedby')!)!.textContent).toMatch(/^From: Type a time/);
    await u.keyboard('{Escape}');
    expect(panel()).toBeNull();
    expect(onChange).not.toHaveBeenCalled();
    await u.click(trigger());
    expect((screen.getByRole('textbox', { name: 'From' }) as HTMLInputElement).value).toBe('now-1h');
  });
  it('an ambiguous date says both readings beside Apply', async () => {
    const u = userEvent.setup();
    render(<Host />);
    await u.click(trigger());
    const from = screen.getByRole('textbox', { name: 'From' });
    await u.clear(from);
    await u.type(from, '03/04/2026');
    expect(document.querySelector('.s-date-trp-why')!.textContent).toMatch(/^From: 03\/04\/2026 could be .* or .*; type 2026-03-04 or 2026-04-03$/);
  });
  it('a longer quick range is disabled with the reason', async () => {
    const u = userEvent.setup();
    render(<Host maxSpan={{ days: 7 }} />);
    await u.click(trigger());
    const o = screen.getByRole('option', { name: /Last 30 days/ });
    expect(o.getAttribute('aria-disabled')).toBe('true');
    expect(document.getElementById(o.getAttribute('aria-describedby')!)!.textContent).toBe('Longer than 7 days');
  });
  it('switching zone keeps exact instants, redraws their text, and says when rounded ends move', async () => {
    const u = userEvent.setup();
    const onChange = vi.fn();
    const onZone = vi.fn();
    render(<Host initial={{ from: '2026-12-16T09:00:00Z', to: '2026-12-16T10:00:00Z' }} onChange={onChange} onZone={onZone} />);
    await u.click(trigger());
    await u.click(screen.getByRole('radio', { name: 'UTC' }));
    expect(screen.getByRole('radiogroup', { name: 'Time zone' })).toBeTruthy();
    expect(screen.getByRole('radio', { name: 'UTC' }).getAttribute('aria-checked')).toBe('true');
    await u.click(screen.getByRole('radio', { name: 'Other' }));
    // Other starts on the viewer's zone; pick Tokyo.
    await u.click(screen.getAllByRole('button', { name: /time zone/i })[0]);
    await u.keyboard('Tokyo');
    await u.click(await screen.findByRole('option', { name: /Asia\/Tokyo/ }));
    expect((screen.getByRole('textbox', { name: 'From' }) as HTMLInputElement).value).toBe('2026-12-16 18:00');
    await u.click(screen.getByRole('button', { name: 'Apply time range' }));
    expect(onZone).toHaveBeenLastCalledWith('Asia/Tokyo');
    // The same instants: nothing to change in the range.
    expect(onChange).not.toHaveBeenCalled();
    await u.click(trigger());
    const from = screen.getByRole('textbox', { name: 'From' });
    await u.clear(from);
    await u.type(from, 'now/d');
    expect(screen.getByText(/start at midnight in Asia\/Tokyo/)).toBeTruthy();
  });
  it('across a clock change the panel says both offsets, as the words do', async () => {
    const u = userEvent.setup();
    render(<Host initial={{ from: '2026-03-28T12:00:00Z', to: '2026-03-29T12:00:00Z' }} zone="Europe/Madrid" />);
    expect(trigger().getAttribute('aria-label')).toBe('28 Mar 2026, 13:00 GMT+1 to 29 Mar 2026, 14:00 GMT+2 Europe/Madrid');
    await u.click(trigger());
    expect(screen.getByText('The range crosses a clock change: GMT+1 to GMT+2.')).toBeTruthy();
  });
  it('picking days on the month sets whole days', async () => {
    const u = userEvent.setup();
    const onChange = vi.fn();
    render(<Host onChange={onChange} />);
    await u.click(trigger());
    await u.click(document.querySelector<HTMLElement>('.s-cal-day[data-date="2026-12-10"]')!);
    await u.click(document.querySelector<HTMLElement>('.s-cal-day[data-date="2026-12-12"]')!);
    expect((screen.getByRole('textbox', { name: 'From' }) as HTMLInputElement).value).toBe('2026-12-10');
    expect((screen.getByRole('textbox', { name: 'To' }) as HTMLInputElement).value).toBe('2026-12-12');
    await u.click(screen.getByRole('button', { name: 'Apply time range' }));
    expect(onChange).toHaveBeenLastCalledWith({ from: '2026-12-10T00:00:00+00:00[UTC]', to: '2026-12-12T23:59:59.999+00:00[UTC]' });
    // An applied exact range is offered again under Recent.
    await u.click(trigger());
    expect(screen.getByRole('button', { name: '10 Dec 2026, 00:00 to 12 Dec 2026, 23:59' })).toBeTruthy();
  });
  it('step buttons move the range', async () => {
    const u = userEvent.setup();
    const onChange = vi.fn();
    render(<Host onChange={onChange} />);
    await u.click(screen.getByRole('button', { name: 'Zoom out' }));
    expect(onChange).toHaveBeenLastCalledWith({ from: 'now-2h', to: 'now' });
    await u.click(screen.getByRole('button', { name: 'Earlier' }));
    expect(onChange).toHaveBeenLastCalledWith({ from: '2026-12-16T09:00:00+00:00[UTC]', to: '2026-12-16T11:00:00+00:00[UTC]' });
  });
  it('axe: closed and open', async () => {
    const u = userEvent.setup();
    const { container } = render(<Host refresh={{ value: '30s', onChange: () => {}, onRefreshNow: () => {} }} />);
    expect(await axeCheck(container)).toEqual([]);
    await u.click(trigger());
    expect(await axeCheck(document.body)).toEqual([]);
  });
});

describe('auto-refresh', () => {
  beforeEach(() => { vi.useRealTimers(); vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] }); vi.setSystemTime(NOW); });
  it('ticks, pauses while the panel is open and while the tab is hidden', async () => {
    const tick = vi.fn();
    render(<Host refresh={{ value: '30s', onChange: () => {}, onRefreshNow: tick }} />);
    expect(screen.getByRole('button', { name: 'Auto-refresh: every 30s' })).toBeTruthy();
    act(() => { vi.advanceTimersByTime(30_000); });
    expect(tick).toHaveBeenCalledTimes(1);
    act(() => { trigger().click(); });
    expect(panel()).not.toBeNull();
    act(() => { vi.advanceTimersByTime(90_000); });
    expect(tick).toHaveBeenCalledTimes(1);
    act(() => { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); });
    expect(panel()).toBeNull();
    const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);
    act(() => { vi.advanceTimersByTime(60_000); });
    expect(tick).toHaveBeenCalledTimes(1);
    hidden.mockRestore();
    act(() => { vi.advanceTimersByTime(30_000); });
    expect(tick).toHaveBeenCalledTimes(2);
  });
});

describe('variant="windows"', () => {
  it('four or fewer: a segmented control', async () => {
    const onChange = vi.fn();
    render(<TimeRangePicker variant="windows" value="24h" options={['1h', '24h', '7d']} onChange={onChange} />);
    expect(screen.getByRole('radiogroup', { name: 'Time window' })).toBeTruthy();
    expect(screen.getByRole('radio', { name: '24 hours' }).getAttribute('aria-checked')).toBe('true');
    await userEvent.click(screen.getByRole('radio', { name: '7 days' }));
    expect(onChange).toHaveBeenLastCalledWith('7d');
  });
  it('more: a list', () => {
    const { container } = render(<TimeRangePicker variant="windows" value="24h" options={['15m', '1h', '6h', '24h', '7d']} onChange={() => {}} />);
    expect(screen.queryByRole('radiogroup')).toBeNull();
    expect(container.textContent).toContain('Last 24 hours');
  });
});
