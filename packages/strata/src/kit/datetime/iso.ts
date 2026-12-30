/**
 * The date family's boundary: ISO strings at the API, `@internationalized/date`
 * values inside. A caller never imports a date library and an agent writes
 * plain strings (`'2026-12-31'`).
 *
 * A day value is a calendar date with no zone: `'2026-12-31'` is that day
 * wherever the reader is, never shifted (the `dates.ts` rule).
 */
import {
  CalendarDate, CalendarDateTime, GregorianCalendar, Time, fromDate, now, parseAbsolute, parseDate, parseZonedDateTime,
  toCalendarDate, toCalendarDateTime, toTimeZone, toZoned,
  type Calendar as CalendarSystem, type ZonedDateTime,
} from '@internationalized/date';

/** `YYYY-MM-DD`, four-digit year, nothing after it. */
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * The `CalendarDate` an ISO date string names, or null for `''`, `undefined`
 * and anything that is not a real day (`'2026-02-30'`, `'12/31/2026'`).
 */
export function parseIsoDate(iso: string | null | undefined): CalendarDate | null {
  if (!iso || !ISO_DATE.test(iso)) return null;
  try {
    const d = parseDate(iso);
    // parseDate constrains out-of-range parts (Feb 30 → Feb 28): a string that
    // does not round-trip names no real day.
    return d.toString() === iso ? d : null;
  } catch {
    return null;
  }
}

/** The ISO string for a day value, `''` for none. */
export function toIsoDate(d: { year: number; month: number; day: number } | null | undefined): string {
  if (!d) return '';
  const y = String(d.year).padStart(4, '0');
  return `${y}-${String(d.month).padStart(2, '0')}-${String(d.day).padStart(2, '0')}`;
}

/**
 * Gregorian only in v1 (STRATA_STANDARD_COMPONENTS O-2): a locale whose default
 * calendar is another system (`th-TH`, `ar-SA`) still shows Gregorian days,
 * and the other twelve calendar systems stay out of the bundle.
 */
const GREGORIAN = new GregorianCalendar();
export function gregorian(): CalendarSystem {
  return GREGORIAN;
}

/** Day of the week names `firstDayOfWeek` takes, as React Aria spells them. */
export type WeekDay = 'sun' | 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat';

/**
 * Memoised parse for a controlled ISO prop: React Aria resets its display
 * whenever the value's identity changes, so the same string must give the same
 * object on every render.
 */
export function makeIsoCache() {
  let last: { iso: string | null | undefined; value: CalendarDate | null } | null = null;
  return (iso: string | null | undefined): CalendarDate | null => {
    if (last && last.iso === iso) return last.value;
    last = { iso, value: parseIsoDate(iso) };
    return last.value;
  };
}

/** An unavailable-date test over ISO strings, adapted to React Aria's `DateValue`. */
export function adaptUnavailable(fn: ((iso: string) => boolean) | undefined) {
  return fn ? (d: { year: number; month: number; day: number }) => fn(toIsoDate(d)) : undefined;
}

/* ── Date-times and times ───────────────────────────────────────────────── */

/**
 * The viewer's IANA zone (`Intl`'s), `'UTC'` when the runtime does not say.
 * Read on every call, never cached, so a test or a page that changes the zone
 * is seen.
 */
export function viewerZone(): string {
  try {
    return canonicalZoneId(Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC');
  } catch {
    return 'UTC';
  }
}

/** Legacy IANA names some runtimes still return, mapped to the current ones. */
export const ZONE_ALIASES: Record<string, string> = {
  'Asia/Calcutta': 'Asia/Kolkata',
  'Asia/Saigon': 'Asia/Ho_Chi_Minh',
  'Asia/Katmandu': 'Asia/Kathmandu',
  'Asia/Rangoon': 'Asia/Yangon',
  'Europe/Kiev': 'Europe/Kyiv',
  'Atlantic/Faeroe': 'Atlantic/Faroe',
  'America/Buenos_Aires': 'America/Argentina/Buenos_Aires',
  'America/Godthab': 'America/Nuuk',
  'Pacific/Enderbury': 'Pacific/Kanton',
  'Etc/UTC': 'UTC',
  'Etc/GMT': 'UTC',
  'Etc/Universal': 'UTC',
  'Etc/Zulu': 'UTC',
  GMT: 'UTC',
  Universal: 'UTC',
  Zulu: 'UTC',
};

/** The current IANA id for a zone, through the alias table (`'Asia/Calcutta'` → `'Asia/Kolkata'`). */
export function canonicalZoneId(zone: string): string {
  return ZONE_ALIASES[zone] ?? zone;
}

/** Whether the runtime knows the zone. */
export function isKnownZone(zone: string | null | undefined): boolean {
  if (!zone) return false;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: zone });
    return true;
  } catch {
    return false;
  }
}

/** How a wall time in a DST gap or overlap becomes an instant (`@internationalized/date`'s names). */
export type Disambiguation = 'compatible' | 'earlier' | 'later' | 'reject';

/** `YYYY-MM-DDTHH:mm[:ss[.sss]]±HH:MM[Zone/Id]`, or the same with `Z` and no zone. */
const ISO_ZONED = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?([+-]\d{2}:\d{2}|Z)(\[[^\]]+\])?$/;

/**
 * The `ZonedDateTime` a zoned ISO string names, in `zone`:
 *  - `'2026-11-02T14:05:00+01:00[Europe/Madrid]'` is read as written, then moved to `zone` if it names another;
 *  - an instant with an offset or `Z` and no bracket (`'2026-11-02T13:05:00Z'`) is placed in `zone`;
 *  - anything else (`''`, a bare date, a wall time with no offset, an offset that does not match its zone) is null.
 */
export function parseIsoZoned(iso: string | null | undefined, zone: string): ZonedDateTime | null {
  if (!iso || !ISO_ZONED.test(iso)) return null;
  try {
    if (iso.includes('[')) {
      const at = iso.indexOf('[');
      const named = canonicalZoneId(iso.slice(at + 1, -1));
      if (!isKnownZone(named)) return null;
      const z = parseZonedDateTime(`${iso.slice(0, at)}[${named}]`);
      return z.timeZone === zone ? z : toTimeZone(z, zone);
    }
    return parseAbsolute(iso, zone);
  } catch {
    return null;
  }
}

/** The zoned ISO string for a value (`'2026-11-02T14:05:00+01:00[Europe/Madrid]'`), `''` for none. */
export function toIsoZoned(z: ZonedDateTime | null | undefined): string {
  if (!z) return '';
  return z.toString();
}

/** `HH:mm` or `HH:mm:ss`, 24-hour. */
const ISO_TIME = /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/;

/** The `Time` an ISO wall-clock time names (`'02:00'`, `'14:05:30'`), or null. */
export function parseIsoTime(iso: string | null | undefined): Time | null {
  if (!iso || !ISO_TIME.test(iso)) return null;
  const [h, m, s] = iso.split(':').map(Number);
  return new Time(h, m, s ?? 0);
}

/** The ISO string for a wall-clock time: `HH:mm`, or `HH:mm:ss` when `seconds`. `''` for none. */
export function toIsoTime(t: { hour: number; minute: number; second?: number } | null | undefined, seconds = false): string {
  if (!t) return '';
  const p = (n: number) => String(n).padStart(2, '0');
  return seconds ? `${p(t.hour)}:${p(t.minute)}:${p(t.second ?? 0)}` : `${p(t.hour)}:${p(t.minute)}`;
}

/** What a wall time becomes in a zone, and whether the clock change moved it. */
export interface Placed {
  /** The instant, or null when `disambiguation` is `reject` and the wall time does not exist or is ambiguous. */
  value: ZonedDateTime | null;
  /** The wall time does not exist that day (a spring-forward gap); `value` is the time it was moved to. */
  gap: boolean;
  /** The wall time happens twice that day (a fall-back overlap); `earlier` and `later` are both instants. */
  overlap: { earlier: ZonedDateTime; later: ZonedDateTime } | null;
}

/**
 * Places a wall date-time in a zone. A time inside a spring-forward gap moves
 * forward by the gap (`compatible`, the default: 02:30 on the morning Madrid
 * skips to 03:00 becomes 03:30); a time in a fall-back overlap is the first of
 * the two (`compatible`/`earlier`) or the second (`later`).
 */
export function placeWallTime(wall: CalendarDateTime, zone: string, disambiguation: Disambiguation = 'compatible'): Placed {
  const earlier = toZoned(wall, zone, 'earlier');
  const later = toZoned(wall, zone, 'later');
  const gap = toCalendarDateTime(earlier).compare(wall) !== 0 || toCalendarDateTime(later).compare(wall) !== 0;
  const overlap = !gap && earlier.offset !== later.offset ? { earlier, later } : null;
  if (disambiguation === 'reject' && (gap || overlap)) return { value: null, gap, overlap };
  const value = disambiguation === 'later' && overlap ? later : toZoned(wall, zone, disambiguation === 'reject' ? 'compatible' : disambiguation);
  return { value, gap, overlap };
}

/**
 * The next time a wall-clock `time` happens in `zone`, at or after `from`
 * (default now), as a zoned ISO string. DST uses `compatible`: a daily 02:30
 * on the morning the clock skips 02:00–03:00 runs at 03:30; on the morning it
 * repeats 02:00–03:00 it runs at the first 02:30.
 */
export function nextOccurrence(time: string, zone: string, from?: string | Date): string {
  const t = parseIsoTime(time);
  const z = canonicalZoneId(zone);
  if (!t || !isKnownZone(z)) return '';
  const start = from instanceof Date ? fromDate(from, z)
    : from ? parseIsoZoned(from, z) : now(z);
  if (!start) return '';
  for (let i = 0; i < 3; i++) {
    const day = toCalendarDate(start).add({ days: i });
    const at = toZoned(new CalendarDateTime(day.year, day.month, day.day, t.hour, t.minute, t.second), z, 'compatible');
    if (at.compare(start) >= 0) return at.toString();
  }
  return '';
}
