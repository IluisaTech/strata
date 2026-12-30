/**
 * The schedule arithmetic behind `EventCalendar`, `FreeBusyStrip` and
 * `TimelineRows`: pure functions, so the layout is unit-tested apart from the
 * drawing. Instants (an event's start and end) are in the viewer's own zone;
 * timeline rows are calendar dates (`YYYY-MM-DD`) and never shift by zone.
 *
 * Prior art: Google Calendar's Day / Week / Month grids (overlapping events side
 * by side, a now-line, "N more" in a month cell); Outlook's Scheduling Assistant
 * and Google's "Find a time" (a row per person, busy shaded, suggested times,
 * tentative counts as busy); Linear's and Jira's timeline (a name column, a bar
 * per item, today marked, a bar that runs past the range clipped with a mark).
 */

/** A moment: an ISO string, epoch ms or a `Date`. */
export type ScheduleInstant = string | number | Date;

export type CalendarSpan = 'day' | 'week' | 'month';

/** 0 = Sunday … 6 = Saturday. Monday (1) by default, as ISO 8601. */
export type WeekStart = 0 | 1 | 2 | 3 | 4 | 5 | 6;

const MINUTE = 60_000;
const DAY_MIN = 24 * 60;

/** Epoch ms of an instant, or NaN. */
export function instantMs(v: ScheduleInstant): number {
  if (v instanceof Date) return v.getTime();
  if (typeof v === 'number') return v;
  return Date.parse(v);
}

export function startOfDay(d: ScheduleInstant): Date {
  const x = new Date(instantMs(d));
  x.setHours(0, 0, 0, 0);
  return x;
}

export function addDays(d: Date, n: number): Date {
  const x = new Date(d.getTime());
  x.setDate(x.getDate() + n);
  return x;
}

export function sameDay(a: ScheduleInstant, b: ScheduleInstant): boolean {
  return startOfDay(a).getTime() === startOfDay(b).getTime();
}

/** The first day of `d`'s week, at midnight. */
export function weekStartOf(d: ScheduleInstant, weekStartsOn: WeekStart = 1): Date {
  const x = startOfDay(d);
  return addDays(x, -((x.getDay() - weekStartsOn + 7) % 7));
}

/** The days a span shows and the [from, to) it reads. A month is six whole weeks. */
export function spanRange(span: CalendarSpan, anchor: ScheduleInstant, weekStartsOn: WeekStart = 1): { from: Date; to: Date; days: Date[] } {
  let first: Date;
  let n: number;
  if (span === 'day') { first = startOfDay(anchor); n = 1; }
  else if (span === 'week') { first = weekStartOf(anchor, weekStartsOn); n = 7; }
  else {
    const m = startOfDay(anchor);
    m.setDate(1);
    first = weekStartOf(m, weekStartsOn);
    n = 42;
  }
  const days = Array.from({ length: n }, (_, i) => addDays(first, i));
  return { from: first, to: addDays(first, n), days };
}

/** The next (`delta` 1) or previous (-1) span's anchor. */
export function shiftSpan(span: CalendarSpan, anchor: ScheduleInstant, delta: number): Date {
  const x = startOfDay(anchor);
  if (span === 'day') return addDays(x, delta);
  if (span === 'week') return addDays(x, 7 * delta);
  x.setDate(1);
  x.setMonth(x.getMonth() + delta);
  return x;
}

/** What `layoutDay` needs of an event. */
export interface TimedItem {
  id: string;
  start: ScheduleInstant;
  end: ScheduleInstant;
}

/** One event placed in a day column. */
export interface PlacedItem<T extends TimedItem = TimedItem> {
  item: T;
  /** Minutes from the day's midnight, clipped to the day. */
  top: number;
  /** Minutes drawn within the day (at least `minMinutes`, so a short event stays a target). */
  length: number;
  /** Its lane among the events it overlaps, from 0. */
  lane: number;
  /** How many lanes its overlapping group needs. */
  lanes: number;
  /** It began the day before. */
  continuesBefore: boolean;
  /** It goes on past midnight. */
  continuesAfter: boolean;
}

/**
 * The events that touch `day`, clipped to it, in lanes: events that overlap
 * share the column side by side, each group of overlapping events splitting
 * into as many lanes as it needs at once (Google Calendar). Layout uses the
 * drawn length, so a 5-minute event never lets the next one cover its box.
 */
export function layoutDay<T extends TimedItem>(items: readonly T[], day: ScheduleInstant, minMinutes = 15): PlacedItem<T>[] {
  const d0 = startOfDay(day).getTime();
  const d1 = addDays(startOfDay(day), 1).getTime();
  const list = items
    .map((item) => ({ item, s: instantMs(item.start), e: instantMs(item.end) }))
    .filter((x) => Number.isFinite(x.s) && Number.isFinite(x.e) && x.s < d1 && Math.max(x.e, x.s + 1) > d0)
    .sort((a, b) => a.s - b.s || b.e - a.e || (a.item.id < b.item.id ? -1 : 1));
  const out: PlacedItem<T>[] = [];
  let group: PlacedItem<T>[] = [];
  let groupEnd = -Infinity;
  let laneEnds: number[] = [];
  const flush = () => {
    const lanes = Math.max(1, laneEnds.length);
    for (const p of group) p.lanes = lanes;
    out.push(...group);
    group = [];
    laneEnds = [];
    groupEnd = -Infinity;
  };
  for (const x of list) {
    const s = Math.max(x.s, d0);
    const e = Math.min(Math.max(x.e, x.s), d1);
    const top = (s - d0) / MINUTE;
    const length = Math.min(Math.max(minMinutes, (e - s) / MINUTE), DAY_MIN - top);
    const drawnEnd = s + Math.max(minMinutes, (e - s) / MINUTE) * MINUTE;
    if (group.length && s >= groupEnd) flush();
    let lane = laneEnds.findIndex((end) => end <= s);
    if (lane < 0) { lane = laneEnds.length; laneEnds.push(drawnEnd); } else laneEnds[lane] = drawnEnd;
    groupEnd = Math.max(groupEnd, drawnEnd);
    group.push({ item: x.item, top, length, lane, lanes: 1, continuesBefore: x.s < d0, continuesAfter: x.e > d1 });
  }
  if (group.length) flush();
  return out;
}

/** The events that touch `day` (a month cell), earliest first. */
export function itemsOnDay<T extends TimedItem>(items: readonly T[], day: ScheduleInstant): T[] {
  const d0 = startOfDay(day).getTime();
  const d1 = addDays(startOfDay(day), 1).getTime();
  return items
    .filter((o) => instantMs(o.start) < d1 && Math.max(instantMs(o.end), instantMs(o.start) + 1) > d0)
    .sort((a, b) => instantMs(a.start) - instantMs(b.start));
}

/** A point `minutes` into a day, rounded down to the step, as a start time (never past the day's last step). */
export function slotAt(day: ScheduleInstant, minutes: number, step = 30): Date {
  const m = Math.max(0, Math.min(DAY_MIN - step, Math.floor(minutes / step) * step));
  const x = startOfDay(day);
  x.setMinutes(m);
  return x;
}

/** The viewer's zone as a grid's gutter says it ("GMT-5", "GMT+5:30"). */
export function gutterZone(at: ScheduleInstant): string {
  const mins = -new Date(instantMs(at)).getTimezoneOffset();
  if (mins === 0) return 'GMT';
  const sign = mins > 0 ? '+' : '-';
  const h = Math.floor(Math.abs(mins) / 60);
  const m = Math.abs(mins) % 60;
  return `GMT${sign}${h}${m ? `:${String(m).padStart(2, '0')}` : ''}`;
}

// ---- Free / busy ----

/** A busy stretch on someone's calendar. */
export interface BusyBlock {
  start: ScheduleInstant;
  end: ScheduleInstant;
  /** Answered "maybe": drawn lighter, and still a conflict. */
  tentative?: boolean;
}

/** Whether any block overlaps [start, end). */
export function conflicts(blocks: readonly BusyBlock[] | undefined, start: number, end: number): boolean {
  return !!blocks?.some((b) => instantMs(b.start) < end && instantMs(b.end) > start);
}

export interface FreeSlotOptions {
  /** Minutes the meeting lasts. */
  length: number;
  /** Working hours, [startHour, endHour), in the viewer's zone. Default 9–17. */
  hours?: readonly [number, number];
  /** Starts fall on this grid (minutes). Default 30. */
  step?: number;
  /** Nothing starting before this instant (now). */
  notBefore?: number;
  /** How many to answer. Default 3. */
  limit?: number;
  /** Skip Saturdays and Sundays. Default true. */
  weekdaysOnly?: boolean;
}

/**
 * Times everyone is free, for `days` days from `fromDay`: starts on the step
 * grid within working hours where no one's block overlaps [start, start +
 * length). A tentative block counts as busy (Outlook's AutoPick does too).
 */
export function freeSlots(busy: readonly (readonly BusyBlock[])[], fromDay: ScheduleInstant, days: number, opts: FreeSlotOptions): Date[] {
  const [h0, h1] = opts.hours ?? [9, 17];
  const step = Math.max(5, opts.step ?? 30);
  const limit = opts.limit ?? 3;
  const blocks = busy.flat().map((b) => [instantMs(b.start), instantMs(b.end)] as const);
  const out: Date[] = [];
  for (let i = 0; i < days && out.length < limit; i++) {
    const day = addDays(startOfDay(fromDay), i);
    const wd = day.getDay();
    if (opts.weekdaysOnly !== false && (wd === 0 || wd === 6)) continue;
    for (let m = h0 * 60; m + opts.length <= h1 * 60 && out.length < limit; m += step) {
      const s = new Date(day.getTime());
      s.setMinutes(m);
      const a = s.getTime();
      const b = a + opts.length * MINUTE;
      if (opts.notBefore != null && a < opts.notBefore) continue;
      if (blocks.some(([x, y]) => x < b && y > a)) continue;
      out.push(s);
    }
  }
  return out;
}

/** Where [start, end) falls on a day's working-hours track, as percentages; null when outside it. */
export function trackSpan(day: ScheduleInstant, hours: readonly [number, number], start: number, end: number): { left: number; width: number } | null {
  const d0 = startOfDay(day).getTime();
  const span = (hours[1] - hours[0]) * 60;
  if (span <= 0) return null;
  const pct = (ms: number) => Math.max(0, Math.min(100, (((ms - d0) / MINUTE) - hours[0] * 60) / span * 100));
  const l = pct(start);
  const r = pct(end);
  return r > l ? { left: l, width: r - l } : null;
}

// ---- Timeline ----

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Whole days from `a` to `b` (`YYYY-MM-DD` each), or NaN. Zone-free. */
export function daysBetween(a: string, b: string): number {
  const x = ISO_DATE.exec(a);
  const y = ISO_DATE.exec(b);
  if (!x || !y) return NaN;
  return Math.round((Date.UTC(+y[1], +y[2] - 1, +y[3]) - Date.UTC(+x[1], +x[2] - 1, +x[3])) / 86_400_000);
}

/** `YYYY-MM-DD` plus `n` days. */
export function addIsoDays(iso: string, n: number): string {
  const m = ISO_DATE.exec(iso);
  if (!m) return iso;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3] + n));
  return d.toISOString().slice(0, 10);
}

/** What a timeline row needs: its first and last day, inclusive. One may be missing (a due date alone). */
export interface DatedItem {
  id: string;
  start?: string | null;
  end?: string | null;
}

export interface TimelineBar<T extends DatedItem = DatedItem> {
  item: T;
  /** First column (0-based) the bar covers. */
  col: number;
  /** Columns it covers (at least 1). */
  span: number;
  /** It began before the range: drawn with a cut edge. */
  clipStart: boolean;
  /** It runs past the range. */
  clipEnd: boolean;
  /** Its own first and last day, whatever the range shows. */
  from: string;
  to: string;
}

/**
 * Bars for a range of `days` days from `from`. A row with only one date is a
 * one-day bar; a row with none is unscheduled; a row wholly outside the range
 * is left out (`outside`). Swapped dates are put in order.
 */
export function timelineLayout<T extends DatedItem>(items: readonly T[], from: string, days: number): {
  bars: TimelineBar<T>[]; unscheduled: T[]; outside: T[];
} {
  const bars: TimelineBar<T>[] = [];
  const unscheduled: T[] = [];
  const outside: T[] = [];
  for (const item of items) {
    let a = item.start || item.end || '';
    let b = item.end || item.start || '';
    if (!ISO_DATE.test(a) || !ISO_DATE.test(b)) { unscheduled.push(item); continue; }
    if (a > b) [a, b] = [b, a];
    const s = daysBetween(from, a);
    const e = daysBetween(from, b);
    if (e < 0 || s >= days) { outside.push(item); continue; }
    const col = Math.max(0, s);
    const last = Math.min(days - 1, e);
    bars.push({ item, col, span: last - col + 1, clipStart: s < 0, clipEnd: e > days - 1, from: a, to: b });
  }
  return { bars, unscheduled, outside };
}
