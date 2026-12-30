// @vitest-environment jsdom
/**
 * Timestamp: the machine instant is exact, the words follow one shared clock,
 * and the exact instant is a hover or a keyboard focus away. Zones are named
 * explicitly, so the suite means the same under any TZ (it is also run under
 * TZ=America/Los_Angeles, Asia/Kolkata and Australia/Lord_Howe).
 */
import { Profiler } from 'react';
import { act, cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Timestamp, __timestampClock, cadenceOf, elapsedText, exactText, machineTime, timestampText } from './Timestamp';
import { doc, keyboard } from './Timestamp.docs';
import { axeCheck } from './testing';

afterEach(() => { cleanup(); vi.useRealTimers(); });

const NOW = Date.parse('2026-11-02T13:05:07Z');
const t = (props: Parameters<typeof timestampText>[0], now = NOW) => timestampText({ locale: 'en-GB', ...props }, now);

describe('machineTime', () => {
  it('writes the instant in UTC with its offset, and a calendar date as given', () => {
    expect(machineTime('2026-11-02T14:05:07+01:00')).toBe('2026-11-02T13:05:07.000Z');
    expect(machineTime(NOW)).toBe('2026-11-02T13:05:07.000Z');
    expect(machineTime('2026-11-02')).toBe('2026-11-02');
    expect(machineTime('not a date')).toBeNull();
    expect(machineTime(null)).toBeNull();
  });
});

describe('exactText', () => {
  it('names the zone and gives UTC beside it', () => {
    expect(exactText(NOW, { zone: 'Europe/Madrid', locale: 'en-GB' })).toBe('Mon 2 Nov 2026, 14:05:07 CET (Europe/Madrid) · 13:05:07 UTC');
    expect(exactText(NOW, { zone: 'UTC', locale: 'en-GB' })).toBe('Mon 2 Nov 2026, 13:05:07 UTC');
  });
  it('gives the UTC day when it differs (Kolkata after 18:30 UTC, Lord Howe on its half-hour DST)', () => {
    const late = Date.parse('2026-11-02T20:00:00Z');
    expect(exactText(late, { zone: 'Asia/Kolkata', locale: 'en-GB' })).toMatch(/^Tue 3 Nov 2026, 01:30:00 .+ \(Asia\/Kolkata\) · Mon 2 Nov 2026, 20:00:00 UTC$/);
    // Lord Howe is UTC+11 in its summer (a 30-minute DST step).
    expect(exactText(late, { zone: 'Australia/Lord_Howe', locale: 'en-GB' })).toMatch(/^Tue 3 Nov 2026, 07:00:00 /);
  });
  it('keeps a calendar date a day', () => {
    expect(exactText('2026-11-02', { zone: 'Pacific/Honolulu', locale: 'en-GB' })).toBe('Mon 2 Nov 2026');
  });
});

describe('timestampText', () => {
  it('says just now under a minute, past or a little in the future (clock skew)', () => {
    expect(t({ value: NOW - 30_000 })).toBe('just now');
    expect(t({ value: NOW + 20_000 })).toBe('just now');
  });
  it('counts minutes, hours and days, then writes the date past the threshold', () => {
    expect(t({ value: NOW - 3 * 60_000 })).toBe('3 minutes ago');
    expect(t({ value: NOW - 2 * 3_600_000 })).toBe('2 hours ago');
    expect(t({ value: NOW - 86_400_000 })).toBe('yesterday');
    expect(t({ value: NOW - 14 * 86_400_000 })).toBe('2 weeks ago');
    expect(t({ value: Date.parse('2026-09-17T10:00:00Z'), zone: 'UTC' })).toMatch(/^on 17 Sept?$/); // en-GB ICU writes "Sept"
    expect(t({ value: Date.parse('2025-09-17T10:00:00Z'), zone: 'UTC' })).toMatch(/^on 17 Sept? 2025$/);
    expect(t({ value: NOW - 3 * 60_000, threshold: 0, zone: 'UTC' })).toMatch(/^on 2 Nov/);
  });
  it('writes absolute formats in a named zone, and tells the two 01:30s apart on a DST day', () => {
    expect(t({ value: NOW, format: 'date', zone: 'UTC' })).toBe('2 Nov 2026');
    expect(t({ value: NOW, format: 'datetime', zone: 'UTC', seconds: true })).toBe('2 Nov 2026, 13:05:07 UTC');
    // 01:30 happens twice.
    const first = timestampText({ value: '2026-11-01T08:30:00Z', format: 'time', zone: 'America/Los_Angeles', locale: 'en-US' }, NOW);
    const second = timestampText({ value: '2026-11-01T09:30:00Z', format: 'time', zone: 'America/Los_Angeles', locale: 'en-US' }, NOW);
    expect(first).toBe('01:30 PDT');
    expect(second).toBe('01:30 PST');
  });
  it('never moves a calendar date by a zone', () => {
    for (const zone of ['Pacific/Honolulu', 'Asia/Kolkata', 'Australia/Lord_Howe', 'America/Los_Angeles']) {
      expect(t({ value: '2026-11-02', format: 'date', zone })).toBe('2 Nov 2026');
      expect(t({ value: '2026-11-02', format: 'datetime', zone })).toBe('2 Nov 2026');
    }
  });
  it('follows the locale', () => {
    expect(timestampText({ value: NOW - 3 * 60_000, locale: 'de' }, NOW)).toBe('vor 3 Minuten');
    expect(timestampText({ value: NOW, format: 'date', zone: 'UTC', locale: 'en-US' }, NOW)).toBe('2 Nov 2026');
  });
  it('draws an empty or invalid value as —', () => {
    expect(t({ value: null })).toBe('—');
    expect(t({ value: 'garbage' })).toBe('—');
  });
  it('measures elapsed time, running or finished', () => {
    expect(elapsedText(252_000)).toBe('4m 12s');
    expect(elapsedText(2 * 3_600_000 + 5 * 60_000)).toBe('2h 05m');
    expect(elapsedText(3 * 86_400_000 + 4 * 3_600_000)).toBe('3d 4h');
    expect(t({ value: null, format: 'elapsed', since: NOW - 9_000 })).toBe('9s');
    expect(t({ value: NOW, format: 'elapsed', since: NOW - 252_000 })).toBe('4m 12s');
    expect(t({ value: null, format: 'elapsed' })).toBe('—');
  });
  it('knows how often its text can change', () => {
    expect(cadenceOf({ value: NOW - 5_000 }, NOW)).toBe(10_000);
    expect(cadenceOf({ value: NOW - 5 * 60_000 }, NOW)).toBe(60_000);
    expect(cadenceOf({ value: NOW - 5 * 3_600_000 }, NOW)).toBe(0);
    expect(cadenceOf({ value: NOW, format: 'date' }, NOW)).toBe(0);
    expect(cadenceOf({ value: null, format: 'elapsed', since: NOW }, NOW)).toBe(1000);
    expect(cadenceOf({ value: NOW, format: 'elapsed', since: NOW - 5 }, NOW)).toBe(0);
  });
});

describe('Timestamp', () => {
  it('renders <time dateTime> and shows the exact instant on keyboard focus; Escape closes it', async () => {
    const user = userEvent.setup();
    const { container } = render(<Timestamp value={NOW - 3 * 60_000} now={NOW} zone="UTC" locale="en-GB" />);
    const time = container.querySelector('time')!;
    expect(time.textContent).toBe('3 minutes ago');
    expect(time.getAttribute('dateTime')).toBe('2026-11-02T13:02:07.000Z');
    await user.tab();
    expect(document.activeElement).toBe(time);
    expect(screen.getByRole('tooltip').textContent).toBe('Mon 2 Nov 2026, 13:02:07 UTC');
    expect(time.getAttribute('aria-describedby')).toBe(screen.getByRole('tooltip').id);
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('tooltip')).toBeNull();
    expect(await axeCheck(container)).toEqual([]);
  });
  it('inside a link it is not a second Tab stop; the exact instant describes the link', async () => {
    const { container } = render(<a href="/runs/1">Run 1 finished <Timestamp value={NOW - 60_000} now={NOW} zone="UTC" locale="en-GB" /></a>);
    const time = container.querySelector('time')!;
    expect(time.hasAttribute('tabindex')).toBe(false);
    const link = container.querySelector('a')!;
    const ids = (link.getAttribute('aria-describedby') ?? '').split(' ');
    expect(ids.map((id) => document.getElementById(id)?.textContent)).toContain('Mon 2 Nov 2026, 13:04:07 UTC');
    expect(await axeCheck(container)).toEqual([]);
  });
  it('draws — for an empty value, with no Tab stop', () => {
    const { container } = render(<Timestamp value={undefined} />);
    expect(container.textContent).toBe('—');
    expect(container.querySelector('[tabindex]')).toBeNull();
  });
  it('writes an elapsed duration as an ISO 8601 duration', () => {
    const { container } = render(<Timestamp value={NOW} format="elapsed" since={NOW - 252_000} now={NOW} />);
    expect(container.querySelector('time')!.getAttribute('dateTime')).toBe('PT4M12S');
  });

  it('shares one clock across many timestamps and re-renders one only when its text changes', () => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
    let commits = 0;
    const many = Array.from({ length: 50 }, (_, i) => NOW - 5_000 - i);
    render(
      <Profiler id="ts" onRender={() => { commits += 1; }}>
        {many.map((v) => <Timestamp key={v} value={v} />)}
      </Profiler>,
    );
    expect(__timestampClock()).toEqual({ timers: 1, listeners: 50 });
    commits = 0;
    // Three ticks inside the first minute: the text stays "just now", so nothing re-renders.
    act(() => { vi.advanceTimersByTime(30_000); });
    expect(commits).toBe(0);
    // Past a minute every text changes once, in one batched commit per tick.
    act(() => { vi.advanceTimersByTime(30_000); });
    expect(screen.getAllByText('1 minute ago')).toHaveLength(50);
    expect(commits).toBeLessThanOrEqual(1);
    cleanup();
    expect(__timestampClock()).toEqual({ timers: 0, listeners: 0 });
  });
  it('ticks a running elapsed time every second', () => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
    const { container } = render(<Timestamp value={null} format="elapsed" since={NOW - 9_000} />);
    expect(container.textContent).toBe('9s');
    act(() => { vi.advanceTimersByTime(3_000); });
    expect(container.textContent).toBe('12s');
  });
});

describe('keyboard contract (Timestamp.docs keyboard)', () => {
  it('walks every key in the map', async () => {
    const user = userEvent.setup();
    render(<><button type="button">Before</button><Timestamp value={NOW} now={NOW} zone="UTC" locale="en-GB" /></>);
    screen.getByRole('button', { name: 'Before' }).focus();
    for (const { keys } of keyboard) {
      if (keys === 'tab') {
        await user.tab();
        expect(document.activeElement!.tagName).toBe('TIME');
        expect(screen.getByRole('tooltip')).toBeTruthy();
      } else if (keys === 'esc') {
        await user.keyboard('{Escape}');
        expect(screen.queryByRole('tooltip')).toBeNull();
      } else {
        throw new Error(`unwalked key ${keys}`);
      }
    }
  });
});

describe('planted regressions', () => {
  /** The checks: focus reaches the time and opens the exact instant; dateTime carries its offset. */
  async function focusOpensTip(root: HTMLElement): Promise<boolean> {
    const user = userEvent.setup();
    (document.activeElement as HTMLElement | null)?.blur?.();
    await user.tab();
    return document.activeElement?.tagName === 'TIME' && !!root.ownerDocument.querySelector('[role="tooltip"]');
  }
  const offsetKept = (root: HTMLElement) => [...root.querySelectorAll('time')].every((el) => /(Z|[+-]\d\d:\d\d)$|^\d{4}-\d\d-\d\d$|^P/.test(el.getAttribute('dateTime') ?? ''));

  it('a tooltip that stops opening on keyboard focus is caught', async () => {
    const good = render(<Timestamp value={NOW} now={NOW} />).container;
    expect(await focusOpensTip(good)).toBe(true);
    cleanup();
    const broken = render(<Timestamp value={NOW} now={NOW} />).container;
    broken.querySelector('time')!.removeAttribute('tabindex');
    expect(await focusOpensTip(broken)).toBe(false);
  });
  it('a dateTime that drops its offset is caught', () => {
    const { container } = render(<Timestamp value={NOW} now={NOW} />);
    expect(offsetKept(container)).toBe(true);
    container.querySelector('time')!.setAttribute('dateTime', '2026-11-02T13:05:07');
    expect(offsetKept(container)).toBe(false);
  });
});

describe('Timestamp docs', () => {
  it('covers the export', () => { expect(doc.components).toEqual(['Timestamp']); });
});
