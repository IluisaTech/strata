/**
 * Time windows as text: the stored form is Grafana's relative grammar
 * (`now-6h`, `now/d`, `now-1d/d`, `now/d+8h`) or an ISO instant, so a range
 * stays relative in a URL and is read again each time. `normalizeTimeInput`
 * also takes the shorter forms people type (`15m`, `yesterday`, `3 hours ago`,
 * `2026-11-02 13:05`, Unix seconds or milliseconds) and turns them into that
 * stored form. `resolveRange` turns a stored range into instants in a zone.
 *
 * Units: `s` second, `m` minute, `h` hour, `d` day, `w` week, `M` month,
 * `Q` quarter, `y` year. `m` is always a minute and `M` a month.
 */
import {
  CalendarDateTime, endOfMonth, endOfWeek, endOfYear, fromAbsolute, now as zonedNow, startOfMonth, startOfWeek, startOfYear,
  toCalendarDateTime, toZoned, type ZonedDateTime,
} from '@internationalized/date';
import { canonicalZoneId, isKnownZone, parseIsoZoned, toIsoZoned, viewerZone } from './iso';

/** A stored time range: each end is relative grammar (`now-1h`) or an ISO instant. */
export interface TimeRange {
  from: string;
  to: string;
}

/** Where the times are read: the viewer's zone, UTC, or an IANA id. */
export type TimeZoneChoice = 'browser' | 'UTC' | (string & {});

/** The IANA id a zone choice stands for. */
export function zoneOf(choice: TimeZoneChoice | undefined): string {
  if (!choice || choice === 'browser') return viewerZone();
  const id = canonicalZoneId(choice);
  return isKnownZone(id) ? id : 'UTC';
}

export type TimeUnit = 's' | 'm' | 'h' | 'd' | 'w' | 'M' | 'Q' | 'y';
const UNIT_WORDS: Record<TimeUnit, [string, string]> = {
  s: ['second', 'seconds'], m: ['minute', 'minutes'], h: ['hour', 'hours'], d: ['day', 'days'],
  w: ['week', 'weeks'], M: ['month', 'months'], Q: ['quarter', 'quarters'], y: ['year', 'years'],
};

/** "1 hour", "15 minutes". */
export function unitWords(n: number, u: TimeUnit): string {
  return `${n} ${UNIT_WORDS[u][n === 1 ? 0 : 1]}`;
}

function add(z: ZonedDateTime, n: number, u: TimeUnit): ZonedDateTime {
  switch (u) {
    case 's': return z.add({ seconds: n });
    case 'm': return z.add({ minutes: n });
    case 'h': return z.add({ hours: n });
    case 'd': return z.add({ days: n });
    case 'w': return z.add({ weeks: n });
    case 'M': return z.add({ months: n });
    case 'Q': return z.add({ months: 3 * n });
    default: return z.add({ years: n });
  }
}

/** The start (or, for an end, the last millisecond) of the unit `z` is in, in its own zone. */
function round(z: ZonedDateTime, u: TimeUnit, end: boolean, locale: string): ZonedDateTime {
  const wall = toCalendarDateTime(z);
  const day = (d: { year: number; month: number; day: number }, last: boolean) => toZoned(
    last ? new CalendarDateTime(d.year, d.month, d.day, 23, 59, 59, 999) : new CalendarDateTime(d.year, d.month, d.day),
    z.timeZone, 'compatible',
  );
  switch (u) {
    case 's': return end ? z.set({ millisecond: 999 }) : z.set({ millisecond: 0 });
    case 'm': return end ? z.set({ second: 59, millisecond: 999 }) : z.set({ second: 0, millisecond: 0 });
    case 'h': return end ? z.set({ minute: 59, second: 59, millisecond: 999 }) : z.set({ minute: 0, second: 0, millisecond: 0 });
    case 'd': return day(wall, end);
    case 'w': return day(end ? endOfWeek(wall, locale) : startOfWeek(wall, locale), end);
    case 'M': return day(end ? endOfMonth(wall) : startOfMonth(wall), end);
    case 'Q': {
      const first = wall.set({ month: Math.floor((wall.month - 1) / 3) * 3 + 1, day: 1 });
      return day(end ? endOfMonth(first.add({ months: 2 })) : first, end);
    }
    default: return day(end ? endOfYear(wall) : startOfYear(wall), end);
  }
}

const RELATIVE = /^now((?:[+-]\d+[smhdwMQy]|\/[smhdwMQy])*)$/;
const TOKEN = /([+-])(\d+)([smhdwMQy])|\/([smhdwMQy])/g;

/** Whether a stored end is relative to now (Grafana grammar). */
export function isRelative(expr: string): boolean {
  return RELATIVE.test(expr.trim());
}

export interface ResolveOptions {
  /** "Now", for tests and for a page that pins it. Defaults to the clock. */
  now?: Date;
  /** The zone choice that relative days, weeks and months are counted in. Defaults to the viewer's zone. */
  zone?: TimeZoneChoice;
  /** The locale whose first day of the week `/w` rounds to. Defaults to the page's. */
  locale?: string;
}

/**
 * The instant one stored end names, or null. `end` rounds `/d` (and the other
 * units) to the last millisecond of the unit, as Grafana does for "To".
 */
export function resolveTime(expr: string, end: boolean, opts: ResolveOptions = {}): ZonedDateTime | null {
  const zone = zoneOf(opts.zone);
  const text = expr.trim();
  const m = RELATIVE.exec(text);
  if (m) {
    let z = opts.now ? fromAbsolute(opts.now.getTime(), zone) : zonedNow(zone);
    const locale = opts.locale ?? (typeof navigator !== 'undefined' ? navigator.language : 'en-US');
    for (const t of m[1].matchAll(TOKEN)) {
      z = t[4] ? round(z, t[4] as TimeUnit, end, locale) : add(z, (t[1] === '-' ? -1 : 1) * Number(t[2]), t[3] as TimeUnit);
    }
    return z;
  }
  return parseIsoZoned(text, zone);
}

/** A stored range in instants: zoned ISO strings, whether it moves with the clock, and its words. */
export interface ResolvedRange {
  start: string;
  end: string;
  /** An end is relative (it moves with the clock); a fetch reads it again each time. */
  live: boolean;
  /** What the range is called: "Last 1 hour", "Today so far", or its two times. */
  words: string;
}

/** A named quick range. */
export interface QuickRange {
  label: string;
  from: string;
  to: string;
}

const last = (n: number, u: TimeUnit): QuickRange => ({ label: `Last ${unitWords(n, u)}`, from: `now-${n}${u}`, to: 'now' });

/** The observability set: the minutes-to-days windows logs, metrics and traces use. */
export const OBSERVABILITY_RANGES: QuickRange[] = [
  last(5, 'm'), last(15, 'm'), last(30, 'm'), last(1, 'h'), last(3, 'h'), last(6, 'h'), last(12, 'h'), last(24, 'h'),
  last(2, 'd'), last(7, 'd'), last(30, 'd'),
  { label: 'Today so far', from: 'now/d', to: 'now' },
  { label: 'Yesterday', from: 'now-1d/d', to: 'now-1d/d' },
  { label: 'This week so far', from: 'now/w', to: 'now' },
  { label: 'Previous week', from: 'now-1w/w', to: 'now-1w/w' },
  { label: 'This month so far', from: 'now/M', to: 'now' },
];

/** The words for a stored range, without resolving it: a quick range's label, "Last 3 hours", or null. */
export function rangeWords(range: TimeRange, quick: QuickRange[] = OBSERVABILITY_RANGES): string | null {
  const q = quick.find((x) => x.from === range.from.trim() && x.to === range.to.trim());
  if (q) return q.label;
  const m = /^now-(\d+)([smhdwMQy])$/.exec(range.from.trim());
  if (m && range.to.trim() === 'now') return `Last ${unitWords(Number(m[1]), m[2] as TimeUnit)}`;
  return null;
}

/** "2 Nov 2026, 13:05" in the zone; with the offset when `offset`. */
export function formatInstant(z: ZonedDateTime, locale?: string, offset = false): string {
  return new Intl.DateTimeFormat(locale, {
    day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    timeZone: z.timeZone, ...(offset ? { timeZoneName: 'shortOffset' as const } : {}),
  }).format(z.toDate());
}

/**
 * A stored range as instants in a zone, or null when an end does not parse.
 * Relative ends are read against `now` each call, so call it at fetch time.
 */
export function resolveRange(range: TimeRange, opts: ResolveOptions & { quickRanges?: QuickRange[] } = {}): ResolvedRange | null {
  const s = resolveTime(range.from, false, opts);
  const e = resolveTime(range.to, true, opts);
  if (!s || !e) return null;
  // Across a clock change, both times carry their offset.
  const crossesDst = s.offset !== e.offset;
  const words = rangeWords(range, opts.quickRanges) ?? `${formatInstant(s, opts.locale, crossesDst)} to ${formatInstant(e, opts.locale, crossesDst)}`;
  return { start: toIsoZoned(s), end: toIsoZoned(e), live: isRelative(range.from) || isRelative(range.to), words };
}

/** What typing produced: the stored form, or why it is not one (with both readings when it is ambiguous). */
export type Normalized = { value: string } | { error: string };

const DD_UNITS: Record<string, TimeUnit> = {
  s: 's', sec: 's', secs: 's', second: 's', seconds: 's',
  m: 'm', min: 'm', mins: 'm', minute: 'm', minutes: 'm',
  h: 'h', hr: 'h', hrs: 'h', hour: 'h', hours: 'h',
  d: 'd', day: 'd', days: 'd',
  w: 'w', wk: 'w', week: 'w', weeks: 'w',
  M: 'M', mo: 'M', month: 'M', months: 'M',
  Q: 'Q', quarter: 'Q', quarters: 'Q',
  y: 'y', yr: 'y', year: 'y', years: 'y',
};
const unitOf = (u: string): TimeUnit | undefined => DD_UNITS[u] ?? DD_UNITS[u.toLowerCase()];

/**
 * Typed text as the stored form, for the From (`end: false`) or To (`end: true`) field:
 *  - Grafana grammar is kept as typed (`now-6h`, `now/d`);
 *  - `15m`, `3 hours ago`, `last hour` → `now-15m`, `now-3h`, `now-1h`;
 *  - `now`, `today`, `yesterday`, `week to date` → `now`, `now/d`, `now-1d/d`, `now/w`;
 *  - an ISO instant is kept; a date and time with no offset (`2026-11-02 13:05`) is read in `zone`;
 *  - a bare date is its first millisecond for From and its last for To;
 *  - Unix seconds (10 digits) or milliseconds (13);
 *  - `03/04/2026` is refused with both readings; `13/04/2026` and `04/13/2026` are not ambiguous.
 */
export function normalizeTimeInput(text: string, end: boolean, opts: ResolveOptions = {}): Normalized {
  const t = text.trim();
  const zone = zoneOf(opts.zone);
  if (!t) return { error: 'Enter a time' };
  if (RELATIVE.test(t)) return { value: t };
  const lower = t.toLowerCase();
  if (lower === 'today') return { value: 'now/d' };
  if (lower === 'yesterday') return { value: 'now-1d/d' };
  if (lower === 'week to date') return { value: 'now/w' };
  if (lower === 'month to date') return { value: 'now/M' };
  if (lower === 'year to date') return { value: 'now/y' };
  let m = /^(\d+)\s*([a-zA-Z]+)(?:\s+ago)?$/.exec(t);
  if (m && unitOf(m[2])) return { value: `now-${Number(m[1])}${unitOf(m[2])}` };
  m = /^last\s+([a-z]+)$/i.exec(t);
  if (m && unitOf(m[1])) return { value: `now-1${unitOf(m[1])}` };
  if (/^\d{10}$/.test(t) || /^\d{13}$/.test(t)) {
    const ms = t.length === 10 ? Number(t) * 1000 : Number(t);
    return { value: toIsoZoned(fromAbsolute(ms, zone)) };
  }
  if (parseIsoZoned(t, zone)) return { value: t };
  const wall = /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2})(?::(\d{2}))?)?$/.exec(t);
  if (wall) return place(+wall[1], +wall[2], +wall[3], wall[4], wall[5], wall[6], end, zone);
  const slash = /^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2}))?$/.exec(t);
  if (slash) {
    const [a, b, y] = [+slash[1], +slash[2], +slash[3]];
    if (a <= 12 && b <= 12 && a !== b) {
      const fmt = (mo: number, d: number) => new Intl.DateTimeFormat(opts.locale, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(Date.UTC(y, mo - 1, d));
      const iso = (mo: number, d: number) => `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      return { error: `${t} could be ${fmt(a, b)} or ${fmt(b, a)}; type ${iso(a, b)} or ${iso(b, a)}` };
    }
    const [mo, d] = a > 12 ? [b, a] : [a, b];
    return place(y, mo, d, slash[4]?.padStart(2, '0'), slash[5], undefined, end, zone);
  }
  return { error: 'Type a time such as now-6h, 15m, yesterday, or a date and time as YYYY-MM-DD HH:mm' };
}

function place(y: number, mo: number, d: number, h: string | undefined, mi: string | undefined, s: string | undefined, end: boolean, zone: string): Normalized {
  try {
    const timed = h !== undefined;
    const wall = timed
      ? new CalendarDateTime(y, mo, d, +h!, +mi!, s ? +s : 0)
      : end ? new CalendarDateTime(y, mo, d, 23, 59, 59, 999) : new CalendarDateTime(y, mo, d);
    if (wall.month !== mo || wall.day !== d || (timed && (wall.hour !== +h! || wall.minute !== +mi!))) return { error: 'That date does not exist' };
    return { value: toIsoZoned(toZoned(wall, zone, 'compatible')) };
  } catch {
    return { error: 'That date does not exist' };
  }
}

/** Why a resolved range cannot be applied, or `''`. */
export function rangeProblem(range: TimeRange, opts: ResolveOptions & { maxSpan?: { days: number }; minFrom?: string; allowFuture?: boolean } = {}): string {
  const s = resolveTime(range.from, false, opts);
  const e = resolveTime(range.to, true, opts);
  if (!s) return 'From is not a time';
  if (!e) return 'To is not a time';
  if (s.compare(e) >= 0) return 'From is after To';
  const nowMs = opts.now?.getTime() ?? Date.now();
  if (!opts.allowFuture && !isRelative(range.to) && e.toDate().getTime() > nowMs) return 'Ends in the future';
  if (opts.maxSpan && e.toDate().getTime() - s.toDate().getTime() > opts.maxSpan.days * 86_400_000) return `Longer than ${unitWords(opts.maxSpan.days, 'd')}`;
  if (opts.minFrom) {
    const floor = resolveTime(opts.minFrom, false, opts);
    if (floor && s.compare(floor) < 0) return `Starts before the oldest data kept (${rangeWords({ from: opts.minFrom, to: 'now' })?.replace(/^Last /, '') ?? opts.minFrom} back)`;
  }
  return '';
}

/**
 * The range moved by half its span, earlier (`-1`) or later (`1`), as instants;
 * a later step stops at now unless `allowFuture`.
 */
export function shiftRange(range: TimeRange, dir: -1 | 1, opts: ResolveOptions & { allowFuture?: boolean } = {}): TimeRange | null {
  const s = resolveTime(range.from, false, opts);
  const e = resolveTime(range.to, true, opts);
  if (!s || !e) return null;
  const a = s.toDate().getTime();
  const b = e.toDate().getTime();
  const half = Math.round((b - a) / 2) * dir;
  const nowMs = opts.now?.getTime() ?? Date.now();
  let to = b + half;
  let from = a + half;
  if (!opts.allowFuture && to > nowMs) { from -= to - nowMs; to = nowMs; }
  const zone = zoneOf(opts.zone);
  return { from: toIsoZoned(fromAbsolute(from, zone)), to: toIsoZoned(fromAbsolute(to, zone)) };
}

/** The range twice as long around its middle; `now-1h`…`now` stays relative as `now-2h`…`now`. */
export function zoomOut(range: TimeRange, opts: ResolveOptions & { allowFuture?: boolean } = {}): TimeRange | null {
  const m = /^now-(\d+)([smhdwMQy])$/.exec(range.from.trim());
  if (m && range.to.trim() === 'now') return { from: `now-${Number(m[1]) * 2}${m[2]}`, to: 'now' };
  const s = resolveTime(range.from, false, opts);
  const e = resolveTime(range.to, true, opts);
  if (!s || !e) return null;
  const a = s.toDate().getTime();
  const b = e.toDate().getTime();
  const quarter = Math.round((b - a) / 2);
  const nowMs = opts.now?.getTime() ?? Date.now();
  let from = a - quarter;
  let to = b + quarter;
  if (!opts.allowFuture && to > nowMs) { from -= to - nowMs; to = nowMs; }
  const zone = zoneOf(opts.zone);
  return { from: toIsoZoned(fromAbsolute(from, zone)), to: toIsoZoned(fromAbsolute(to, zone)) };
}

/** A window value of the compact variant (`'15m'`, `'24h'`, `'7d'`) as a range: `now-15m` to `now`. */
export function windowRange(w: string): TimeRange | null {
  const m = /^(\d+)([smhdwMQy])$/.exec(w);
  return m ? { from: `now-${m[1]}${m[2]}`, to: 'now' } : null;
}

/** A window value's words: `'24h'` → "24 hours". */
export function windowWords(w: string): string {
  const m = /^(\d+)([smhdwMQy])$/.exec(w);
  return m ? unitWords(Number(m[1]), m[2] as TimeUnit) : w;
}


