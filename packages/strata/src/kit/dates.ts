/**
 * One way to write a date.
 *
 * A period boundary is a calendar date, not an instant, and it is written in
 * UTC: a billing period that starts at `2026-10-01T00:00:00Z` rendered in the
 * browser's zone reads as **Sep 30** to anybody west of Greenwich.
 *
 *  - `formatDate` — "Sep 30, 2026". A `YYYY-MM-DD` string is a calendar date
 *    and is always read and written in UTC; pass `{ utc: true }` for an
 *    instant that *means* a calendar date (a billing period boundary).
 *  - `formatDateTime` — "Sep 30, 2026, 14:05". Seconds only on request.
 *  - `formatOn` — "on 19 Oct": a date inside a sentence.
 *  - `formatTime` — "14:05".
 *  - `formatRelative` — "3 minutes ago", "in 2 days".
 *  - `formatWeekday` "Mon", `formatMonthYear` "November 2026", `formatLongDay`
 *    "Monday, November 30", `formatHour` "9 AM", `formatDateRange`
 *    "Nov 30 – Dec 4, 2026": the shapes a calendar draws.
 *
 * Every function takes what the API hands over — an ISO string, epoch
 * milliseconds, a `Date`, or nothing — and returns `—` for nothing or for a
 * value that is not a date, so a call site never has to guard twice.
 *
 * Do not call `toLocaleString`, `toLocaleDateString` or `toLocaleTimeString`
 * in components; this module is the one place that formats.
 */

export type DateInput = string | number | Date | null | undefined;

export interface DateOptions {
  /** Write it in UTC: for an instant that stands for a calendar date. */
  utc?: boolean;
  /** An explicit IANA zone; wins over `utc`. */
  timeZone?: string;
  /** Show seconds (date-times and times only). */
  seconds?: boolean;
  /** Prefix the weekday ("Wed, Sep 30, 2026"). */
  weekday?: boolean;
  /** Name the zone ("14:05 UTC"). */
  zoneName?: boolean;
  /** Leave the year out ("Oct 30"): for dates in the current year (formatDate only). */
  noYear?: boolean;
}

export const NO_DATE = '—';

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

// Built on first use: the entry imports the kit barrel, and a module that
// constructs at load time is kept in every graph that imports it.
const cache = /* @__PURE__ */ new Map<string, Intl.DateTimeFormat>();
function fmt(opts: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  const key = JSON.stringify(opts);
  let f = cache.get(key);
  if (!f) { f = new Intl.DateTimeFormat(undefined, opts); cache.set(key, f); }
  return f;
}

/** The instant, or null when the value is empty or not a date. */
export function toDate(value: DateInput): Date | null {
  if (value === null || value === undefined || value === '') return null;
  const d = value instanceof Date ? value : new Date(typeof value === 'string' && DATE_ONLY.test(value) ? `${value}T00:00:00Z` : value);
  return Number.isFinite(d.getTime()) ? d : null;
}

function zone(value: DateInput, o?: DateOptions): string | undefined {
  if (o?.timeZone) return o.timeZone;
  if (o?.utc) return 'UTC';
  if (typeof value === 'string' && DATE_ONLY.test(value)) return 'UTC';
  return undefined;
}

/**
 * The day comes first, whatever the runtime locale's order — "30 Sep 2026", "Wed 30
 * Sep". The month's short name is still the locale's.
 */
function dayFirst(d: Date, o: { year: boolean; weekday?: boolean; timeZone?: string }): string {
  const parts = fmt({
    year: o.year ? 'numeric' : undefined, month: 'short', day: 'numeric',
    weekday: o.weekday ? 'short' : undefined, timeZone: o.timeZone,
  }).formatToParts(d);
  const part = (t: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === t)?.value;
  return [o.weekday ? part('weekday') : undefined, part('day'), part('month'), o.year ? part('year') : undefined]
    .filter(Boolean).join(' ');
}

/**
 * "Sep 30, 2026" — a full date in a table cell or a fact row. It stays
 * month-first: a date *inside a sentence* is `formatOn` ("on 19
 * Oct"), and a stamp in a dense row is `formatAgo`, both day first.
 */
export function formatDate(value: DateInput, o?: DateOptions): string {
  const d = toDate(value);
  if (!d) return NO_DATE;
  return fmt({
    year: o?.noYear ? undefined : 'numeric', month: 'short', day: 'numeric',
    weekday: o?.weekday ? 'short' : undefined,
    timeZone: zone(value, o),
  }).format(d);
}

/** "Sep 30, 2026, 14:05". */
export function formatDateTime(value: DateInput, o?: DateOptions): string {
  const d = toDate(value);
  if (!d) return NO_DATE;
  return fmt({
    year: 'numeric', month: 'short', day: 'numeric',
    weekday: o?.weekday ? 'short' : undefined,
    hour: '2-digit', minute: '2-digit', second: o?.seconds ? '2-digit' : undefined,
    hourCycle: 'h23',
    timeZone: zone(value, o),
    timeZoneName: o?.zoneName || o?.utc ? 'short' : undefined,
  }).format(d);
}

/**
 * "on 19 Oct", or "on 19 Oct 2025" outside the current year: a date inside a
 * sentence ("last event on 17 Sep", "Pushed by Ada · on 16 Sep"). `now` is
 * for tests.
 */
export function formatOn(value: DateInput, o?: DateOptions & { now?: number }): string {
  const d = toDate(value);
  if (!d) return NO_DATE;
  const timeZone = zone(value, o);
  const year = fmt({ year: 'numeric', timeZone });
  return `on ${dayFirst(d, { year: year.format(d) !== year.format(o?.now ?? Date.now()), timeZone })}`;
}

/**
 * An instant inside a sentence ("since …", "stops at …"). A relative day says
 * its word, lower-case, then the time — "today at 07:19", "yesterday at
 * 23:10" — as the chart summaries do; an instant this year drops the year
 * ("Oct 15, 07:19"); anything else is `formatDateTime`. Month-first, like
 * `formatDate`; for day-first use `formatOn`. `now` is for tests.
 */
export function formatWhen(value: DateInput, o?: DateOptions & { now?: number }): string {
  const d = toDate(value);
  if (!d) return NO_DATE;
  const timeZone = zone(value, o);
  const now = o?.now ?? Date.now();
  const dayOf = fmt({ year: 'numeric', month: '2-digit', day: '2-digit', timeZone });
  const day = dayOf.format(d);
  const word = day === dayOf.format(now) ? 'today'
    : day === dayOf.format(now - 86_400_000) ? 'yesterday'
      : day === dayOf.format(now + 86_400_000) ? 'tomorrow' : null;
  if (word) return `${word} at ${formatTime(d, { ...o, timeZone })}`;
  const year = fmt({ year: 'numeric', timeZone });
  if (year.format(d) === year.format(now)) {
    return fmt({
      month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone,
      timeZoneName: o?.zoneName || o?.utc ? 'short' : undefined,
    }).format(d);
  }
  return formatDateTime(d, { ...o, timeZone });
}

/** "14:05". */
export function formatTime(value: DateInput, o?: DateOptions): string {
  const d = toDate(value);
  if (!d) return NO_DATE;
  return fmt({
    hour: '2-digit', minute: '2-digit', second: o?.seconds ? '2-digit' : undefined,
    hourCycle: 'h23',
    timeZone: zone(value, o),
    timeZoneName: o?.zoneName ? 'short' : undefined,
  }).format(d);
}

/**
 * "22 Oct, 11:53" — an instant in a dense control (a snooze preset, an
 * expiry): day first like `formatOn`, the year only outside the current
 * year ("22 Oct 2027, 11:53"), never "Oct 22, 2026, 11:53". `now` is for
 * tests.
 */
export function formatDayTime(value: DateInput, o?: DateOptions & { now?: number }): string {
  const d = toDate(value);
  if (!d) return NO_DATE;
  const timeZone = zone(value, o);
  const year = fmt({ year: 'numeric', timeZone });
  return `${dayFirst(d, { year: year.format(d) !== year.format(o?.now ?? Date.now()), timeZone })}, ${formatTime(d, { timeZone })}`;
}

/** "Sep 2026" — a month, for an expiry or a period label. */
export function formatMonth(value: DateInput, o?: DateOptions): string {
  const d = toDate(value);
  if (!d) return NO_DATE;
  return fmt({ year: 'numeric', month: 'short', timeZone: zone(value, o) }).format(d);
}

/** "Mon" (or "Monday" with `long`) — a day's name, for a calendar column or a week strip. */
export function formatWeekday(value: DateInput, o?: DateOptions & { long?: boolean }): string {
  const d = toDate(value);
  if (!d) return NO_DATE;
  return fmt({ weekday: o?.long ? 'long' : 'short', timeZone: zone(value, o) }).format(d);
}

/** "November 2026" — a month spelled out, for a calendar's title. `formatMonth` is the short "Nov 2026". */
export function formatMonthYear(value: DateInput, o?: DateOptions): string {
  const d = toDate(value);
  if (!d) return NO_DATE;
  return fmt({ year: 'numeric', month: 'long', timeZone: zone(value, o) }).format(d);
}

/**
 * "Monday, November 30" — one day spelled out, for a day view's title or a
 * picked slot. The year is added outside the current year ("Monday, November
 * 30, 2027"), or always with `{ year: true }`. `now` is for tests.
 */
export function formatLongDay(value: DateInput, o?: DateOptions & { year?: boolean; now?: number }): string {
  const d = toDate(value);
  if (!d) return NO_DATE;
  const timeZone = zone(value, o);
  const y = fmt({ year: 'numeric', timeZone });
  const withYear = o?.year ?? y.format(d) !== y.format(o?.now ?? Date.now());
  return fmt({ weekday: 'long', month: 'long', day: 'numeric', year: withYear ? 'numeric' : undefined, timeZone }).format(d);
}

/** "9 AM" (or "09" where the locale counts 24 hours) — an hour alone, for a time grid's gutter. */
export function formatHour(value: DateInput, o?: DateOptions): string {
  const d = toDate(value);
  if (!d) return NO_DATE;
  return fmt({ hour: 'numeric', timeZone: zone(value, o) }).format(d);
}

type RangeFormat = Intl.DateTimeFormat & { formatRange?: (a: Date, b: Date) => string };

/**
 * "Nov 30 – Dec 4, 2026", "Nov 30, 2026, 09:00 – 10:30" — two ends written
 * once, with what they share said once (`Intl.DateTimeFormat.formatRange`).
 * `time` adds the hours and minutes; `noYear` leaves the year out. An end
 * that is missing or not a date gives the other end alone; both missing, `—`.
 */
export function formatDateRange(start: DateInput, end: DateInput, o?: DateOptions & { time?: boolean }): string {
  const a = toDate(start);
  const b = toDate(end);
  if (!a && !b) return NO_DATE;
  const timeZone = zone(start ?? end, o);
  const f = fmt({
    year: o?.noYear ? undefined : 'numeric', month: 'short', day: 'numeric',
    weekday: o?.weekday ? 'short' : undefined,
    hour: o?.time ? '2-digit' : undefined, minute: o?.time ? '2-digit' : undefined,
    hourCycle: o?.time ? 'h23' : undefined,
    timeZone,
  }) as RangeFormat;
  if (!a || !b) return f.format((a ?? b)!);
  const [lo, hi] = a.getTime() <= b.getTime() ? [a, b] : [b, a];
  return typeof f.formatRange === 'function' ? f.formatRange(lo, hi) : `${f.format(lo)} – ${f.format(hi)}`;
}

let rel: Intl.RelativeTimeFormat | null = null;
const STEPS: [Intl.RelativeTimeFormatUnit, number][] = [
  ['year', 365 * 86_400_000],
  ['month', 30 * 86_400_000],
  ['week', 7 * 86_400_000],
  ['day', 86_400_000],
  ['hour', 3_600_000],
  ['minute', 60_000],
];

/** "3 minutes ago", "in 2 days", "just now". */
export function formatRelative(value: DateInput, now: number = Date.now()): string {
  const d = toDate(value);
  if (!d) return NO_DATE;
  const diff = d.getTime() - now;
  const abs = Math.abs(diff);
  if (abs < 45_000) return 'just now';
  rel ??= new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' });
  for (const [unit, ms] of STEPS) {
    if (abs >= ms || unit === 'minute') return rel.format(Math.round(diff / ms), unit);
  }
  return rel.format(Math.round(diff / 60_000), 'minute');
}

/**
 * "4 minutes ago", "3 hours ago", "23 days ago", then "on 17 Sep" — the time
 * stamp of a dense row. Words, not "23 d ago": an abbreviation saves four
 * characters and costs a reading. Past the relative range it is `formatOn`, day first
 * with the word ("on 17 Sep", "on 17 Oct 2025").
 */
export function formatAgo(value: DateInput, now: number = Date.now()): string {
  const d = toDate(value);
  if (!d) return NO_DATE;
  const diff = now - d.getTime();
  if (diff < 60_000 && diff > -60_000) return 'just now';
  if (diff > 0 && diff < 30 * 86_400_000) return formatRelative(d, now);
  return formatOn(d, { now });
}

const INSTANT_IN_TEXT = /\b\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})/g;

/**
 * Server prose ("fell to 120/s at 2026-10-09T15:35:00Z") in the viewer's zone:
 * every RFC 3339 instant becomes "15:35" when it falls on `today`'s date, and
 * "Oct 9, 2026, 15:35" otherwise — the same zone as every chart and
 * timestamp on the page. A bare "14:05" carries no zone and is left alone;
 * servers write instants, not clock times.
 */
export function localizeInstants(text: string, today: DateInput = Date.now()): string {
  const now = toDate(today);
  return text.replace(INSTANT_IN_TEXT, (m) => {
    const d = toDate(m);
    if (!d) return m;
    return now && formatDate(d) === formatDate(now) ? formatTime(d) : formatDateTime(d);
  });
}
