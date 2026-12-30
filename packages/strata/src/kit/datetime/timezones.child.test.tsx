// @vitest-environment jsdom
/**
 * A day is a day in every zone: the value, today's mark and the label do not
 * shift by one when the reader is west of UTC, east of it, on a half-hour
 * offset, or on the morning a clock changes. "Now" is pinned to a DST
 * transition in each zone.
 *
 * A worker thread cannot change its time zone, and React Aria caches the zone
 * at first use, so this file only runs in the processes `timezones.test.ts`
 * starts, one per zone with `TZ` set; in the main run it is skipped.
 */
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Calendar } from './Calendar';
import { DateInput } from './DateInput';
import { nextOccurrence, viewerZone } from './iso';
import { TimeRangePicker } from './TimeRangePicker';
import { resolveRange } from './timeRange';

export const ZONES: Array<[zone: string, now: string, today: string]> = [
  ['UTC', '2026-03-29T00:30:00Z', '2026-03-29'],
  // US spring forward, 8 March 2026 02:00 local; 23:30 local on the 7th is the 8th in UTC.
  ['America/Los_Angeles', '2026-03-08T07:30:00Z', '2026-03-07'],
  // +05:30: 00:15 local on the 1st is still the 31st in UTC.
  ['Asia/Kolkata', '2026-11-30T18:45:00Z', '2026-12-01'],
  // A half-hour DST step: back 30 minutes on 5 April 2026 at 02:00 local (+11 → +10:30).
  ['Australia/Lord_Howe', '2026-04-04T14:45:00Z', '2026-04-05'],
  // Spring forward with a gap, 29 March 2026 02:00 → 03:00 local; 01:30 local (00:30 UTC) is the morning of it.
  ['Europe/Madrid', '2026-03-29T00:30:00Z', '2026-03-29'],
];

/**
 * A date and time typed in the viewer's own zone (no `timeZone` prop): the keys
 * typed, the zoned value it emits, and whether a gap note shows. Zones with a
 * gap type a time inside it; the others type an ordinary time.
 */
export const TYPED: Record<string, [keys: string, value: string, gap: boolean]> = {
  UTC: ['032920260230a', '2026-03-29T02:30:00+00:00[UTC]', false],
  'America/Los_Angeles': ['030820260230a', '2026-03-08T03:30:00-07:00[America/Los_Angeles]', true],
  'Asia/Kolkata': ['120120261215a', '2026-12-01T00:15:00+05:30[Asia/Kolkata]', false],
  // Lord Howe springs forward half an hour on 4 October 2026 at 02:00 (+10:30 → +11).
  'Australia/Lord_Howe': ['100420260215a', '2026-10-04T02:45:00+11:00[Australia/Lord_Howe]', true],
  'Europe/Madrid': ['032920260230a', '2026-03-29T03:30:00+02:00[Europe/Madrid]', true],
};

afterEach(() => { cleanup(); vi.useRealTimers(); });

const MINE = ZONES.filter(([zone]) => zone === process.env.STRATA_TZ_CHILD);

describe.skipIf(!MINE.length).each(MINE.length ? MINE : ZONES.slice(0, 1))('in %s', (zone, now, today) => {
  it('today, the value and a pick stay on the same day', async () => {
    expect(Intl.DateTimeFormat().resolvedOptions().timeZone.replace('Calcutta', 'Kolkata')).toBe(zone);
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(now));
    const onChange = vi.fn();
    render(<Calendar aria-label="Due" onChange={onChange} />);
    const mark = document.querySelector('[aria-current="date"]')!;
    expect(mark.getAttribute('data-date')).toBe(today);
    await userEvent.click(mark);
    expect(onChange).toHaveBeenLastCalledWith(today);
    cleanup();
    render(<DateInput aria-label="Due" defaultValue="2026-03-08" maxValue="2026-03-08" name="d" />);
    expect(screen.getAllByRole('spinbutton').map((p) => p.textContent)).toEqual(['3', '8', '2026']);
    expect(screen.queryByRole('alert')).toBeNull();
    expect(document.querySelector<HTMLInputElement>('input[name="d"]')!.value).toBe('2026-03-08');
  });
});

describe.skipIf(!MINE.length).each(MINE.length ? MINE : ZONES.slice(0, 1))('date and time in %s', (zone, now) => {
  it('a typed time is zoned in the viewer\'s zone, a gap moves forward and says so, and nextOccurrence agrees', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(now));
    expect(viewerZone()).toBe(zone);
    const [keys, value, gap] = TYPED[zone];
    const onChange = vi.fn();
    render(<DateInput aria-label="Starts" granularity="minute" onChange={onChange} />);
    screen.getAllByRole('spinbutton')[0].focus();
    await userEvent.keyboard(keys);
    expect(onChange).toHaveBeenLastCalledWith(value);
    expect(document.querySelector('.s-date-note') !== null).toBe(gap);
    // The same wall time, from the day before, lands on the same instant.
    const wall = value.slice(11, 16);
    const typedWall = `${keys.slice(8, 10)}:${keys.slice(10, 12)}`;
    const dayBefore = new Date(Date.parse(value.slice(0, 10)) - 12 * 3600_000).toISOString();
    expect(nextOccurrence(gap ? typedWall : wall, zone, dayBefore)).toBe(value);
  });
});

/** Zones whose pinned "today" is a clock-change day: the day's two ends carry different offsets. */
const CHANGE_DAY = new Set(['Europe/Madrid', 'Australia/Lord_Howe']);

describe.skipIf(!MINE.length).each(MINE.length ? MINE : ZONES.slice(0, 1))('a time range in %s', (zone, now, today) => {
  it('now/d starts at midnight in the viewer\'s zone, the zone is named, and a clock-change day shows both offsets', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(now));
    const r = resolveRange({ from: 'now/d', to: 'now/d' }, { locale: 'en-GB' })!;
    expect(r.start.startsWith(`${today}T00:00:00`)).toBe(true);
    expect(r.end.startsWith(`${today}T23:59:59.999`)).toBe(true);
    const offsets = new Set(r.words.match(/GMT[+-][\d:]+|GMT(?![+-])/g) ?? []);
    expect(offsets.size).toBe(CHANGE_DAY.has(zone) ? 2 : 0);
    render(<TimeRangePicker value={{ from: 'now/d', to: 'now' }} onChange={() => {}} locale="en-GB" />);
    const trigger = screen.getByRole('button', { description: 'Time range' });
    expect(trigger.getAttribute('aria-label')).toBe(`Today so far ${zone}, browser time`);
    await userEvent.click(trigger);
    const from = screen.getByRole('textbox', { name: 'From' });
    const said = document.getElementById(from.getAttribute('aria-describedby')!.split(' ')[1])!.textContent!;
    expect(said).toMatch(new RegExp(`^From: .*00:00.* ${zone.replace('/', '\\/')}$`));
  });
});
