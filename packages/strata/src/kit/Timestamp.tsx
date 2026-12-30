/**
 * `Timestamp`: when something happened, with the exact instant one hover or
 * one focus away.
 *
 *   <Timestamp value={run.finishedAt} />                          "3 minutes ago"
 *   <Timestamp value={…} format="date" />                         "2 Nov 2026"
 *   <Timestamp value={…} format="datetime" seconds zone="UTC" />  "2 Nov 2026, 13:05:07 UTC"
 *   <Timestamp value={finishedAt} format="elapsed" since={startedAt} />  "4m 12s", ticking while value is empty
 *
 * It renders `<time dateTime="2026-11-02T13:05:07.000Z">`, wrapped in the kit's
 * `Tooltip` (hover and keyboard focus; Escape closes) whose text is the exact
 * instant in the viewer's zone, the zone named, and UTC beside it:
 * "Mon 2 Nov 2026, 14:05:07 CET (Europe/Madrid) · 13:05:07 UTC". It is a Tab
 * stop only when it is not inside a link or a button; inside one, the exact
 * text joins that control's description instead.
 *
 * Relative text follows one shared clock (one timer per cadence for the whole
 * page, not one per timestamp): every 10 s under a minute old, every minute
 * under an hour, then it stays. An instance re-renders only when its own text
 * changes. It is never a live region.
 *
 * A calendar date (`YYYY-MM-DD`) is a day, not an instant: it is never moved
 * by a zone. An empty or invalid value draws "—".
 *
 * The styles are plain CSS (`Timestamp.css`, classes `strata-timestamp*`).
 */
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Tooltip } from './Tooltip';
import { NO_DATE, toDate, type DateInput } from './dates';

export type TimestampFormat = 'relative' | 'date' | 'datetime' | 'time' | 'elapsed';

export interface TimestampProps {
  /** The instant: an ISO string, epoch milliseconds, a `Date`; or a calendar date `YYYY-MM-DD`. For `elapsed`, the end (empty while still running). */
  value: DateInput;
  /** `relative` (default): "3 minutes ago", then "on 19 Oct" past `threshold` days. `date`, `datetime`, `time`: absolute. `elapsed`: from `since` to `value` (or now). */
  format?: TimestampFormat;
  /** `elapsed`: when it started. */
  since?: DateInput;
  /** Show seconds in `datetime` and `time`. Default `false`. */
  seconds?: boolean;
  /** An IANA zone to write the instant in ("UTC", "Europe/Madrid"). Default: the viewer's zone. Named in the text when given. */
  zone?: string;
  /** A BCP 47 locale for the words and the date order. Default: the viewer's. */
  locale?: string;
  /** `relative`: after this many days the text is the date ("on 19 Oct"). Default 30. */
  threshold?: number;
  /** Fixes "now" (tests, a snapshot of a past page). Unset, the shared clock is used. */
  now?: number;
  className?: string;
}

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;
const MIN = 60_000;
const HOUR = 3_600_000;
const DAY = 86_400_000;

const cache = /* @__PURE__ */ new Map<string, Intl.DateTimeFormat>();
function dtf(locale: string | undefined, o: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  const key = `${locale ?? ''}|${JSON.stringify(o)}`;
  let f = cache.get(key);
  if (!f) { f = new Intl.DateTimeFormat(locale, o); cache.set(key, f); }
  return f;
}

function parts(d: Date, locale: string | undefined, o: Intl.DateTimeFormatOptions): Record<string, string> {
  const out: Record<string, string> = {};
  for (const p of dtf(locale, o).formatToParts(d)) if (p.type !== 'literal') out[p.type] = p.value;
  return out;
}

/** "Mon 2 Nov 2026" (day first, the month's name in the locale). */
function dayText(d: Date, locale: string | undefined, timeZone: string | undefined, o: { weekday?: boolean; year?: boolean } = {}): string {
  const p = parts(d, locale, { weekday: o.weekday ? 'short' : undefined, day: 'numeric', month: 'short', year: o.year === false ? undefined : 'numeric', timeZone });
  return [p.weekday, p.day, p.month, p.year].filter(Boolean).join(' ');
}

function clockText(d: Date, locale: string | undefined, timeZone: string | undefined, seconds: boolean): string {
  return dtf(locale, { hour: '2-digit', minute: '2-digit', second: seconds ? '2-digit' : undefined, hourCycle: 'h23', timeZone }).format(d);
}

function zoneAbbr(d: Date, locale: string | undefined, timeZone: string | undefined): string {
  return parts(d, locale, { timeZoneName: 'short', timeZone }).timeZoneName ?? '';
}

/** The viewer's IANA zone. */
export function viewerZone(): string {
  try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'; } catch { return 'UTC'; }
}

/** The `dateTime` attribute: the instant in UTC with its offset (`…Z`), or the calendar date as given. */
export function machineTime(value: DateInput): string | null {
  if (typeof value === 'string' && DATE_ONLY.test(value)) return value;
  const d = toDate(value);
  return d ? d.toISOString() : null;
}

/**
 * The exact instant for the tooltip: "Mon 2 Nov 2026, 14:05:07 CET (Europe/Madrid) · 13:05:07 UTC".
 * A calendar date is the day alone; an instant in UTC is written once.
 */
export function exactText(value: DateInput, o: { zone?: string; locale?: string } = {}): string {
  const d = toDate(value);
  if (!d) return NO_DATE;
  if (typeof value === 'string' && DATE_ONLY.test(value)) return dayText(d, o.locale, 'UTC', { weekday: true });
  const zone = o.zone ?? viewerZone();
  const local = `${dayText(d, o.locale, zone, { weekday: true })}, ${clockText(d, o.locale, zone, true)}`;
  if (zone === 'UTC' || zone === 'Etc/UTC') return `${local} UTC`;
  const utc = `${clockText(d, o.locale, 'UTC', true)} UTC`;
  const utcDay = dayText(d, o.locale, 'UTC', { weekday: true });
  const sameDay = utcDay === dayText(d, o.locale, zone, { weekday: true });
  return `${local} ${zoneAbbr(d, o.locale, zone)} (${zone}) · ${sameDay ? utc : `${utcDay}, ${utc}`}`;
}

/** "4m 12s", "2h 05m", "3d 4h". */
export function elapsedText(ms: number): string {
  if (!Number.isFinite(ms)) return NO_DATE;
  const s = Math.max(0, Math.floor(ms / 1000));
  const d = Math.floor(s / 86_400);
  const h = Math.floor((s % 86_400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (d) return `${d}d ${h}h`;
  if (h) return `${h}h ${String(m).padStart(2, '0')}m`;
  if (m) return `${m}m ${String(sec).padStart(2, '0')}s`;
  return `${sec}s`;
}

/** The visible text at `now`. */
export function timestampText(props: Pick<TimestampProps, 'value' | 'format' | 'since' | 'seconds' | 'zone' | 'locale' | 'threshold'>, now: number): string {
  const { value, format = 'relative', since, seconds = false, zone, locale, threshold = 30 } = props;
  if (format === 'elapsed') {
    const start = toDate(since);
    if (!start) return NO_DATE;
    const end = value === null || value === undefined || value === '' ? now : toDate(value)?.getTime();
    return end === undefined ? NO_DATE : elapsedText(end - start.getTime());
  }
  const d = toDate(value);
  if (!d) return NO_DATE;
  const calendar = typeof value === 'string' && DATE_ONLY.test(value);
  const tz = calendar ? 'UTC' : zone;
  const named = !!zone && !calendar;
  switch (format) {
    case 'date': return dayText(d, locale, tz);
    case 'time': return `${clockText(d, locale, tz, seconds)}${named ? ` ${zoneAbbr(d, locale, tz)}` : ''}`;
    case 'datetime': return calendar ? dayText(d, locale, tz) : `${dayText(d, locale, tz)}, ${clockText(d, locale, tz, seconds)}${named ? ` ${zoneAbbr(d, locale, tz)}` : ''}`;
    default: break;
  }
  if (calendar) return dayText(d, locale, 'UTC');
  const diff = d.getTime() - now;
  // Clock skew: a server instant a little in the future is "just now", never "in 2 seconds".
  if (Math.abs(diff) < MIN) return 'just now';
  if (diff < 0 && -diff < threshold * DAY) return relative(diff, locale);
  if (diff > 0 && diff < threshold * DAY) return relative(diff, locale);
  const thisYear = parts(new Date(now), locale, { year: 'numeric', timeZone: tz }).year;
  return `on ${dayText(d, locale, tz, { year: parts(d, locale, { year: 'numeric', timeZone: tz }).year !== thisYear })}`;
}

const rtfCache = /* @__PURE__ */ new Map<string, Intl.RelativeTimeFormat>();
function relative(diff: number, locale: string | undefined): string {
  const key = locale ?? '';
  let rtf = rtfCache.get(key);
  if (!rtf) { rtf = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' }); rtfCache.set(key, rtf); }
  const abs = Math.abs(diff);
  if (abs < HOUR) return rtf.format(Math.round(diff / MIN), 'minute');
  if (abs < DAY) return rtf.format(Math.round(diff / HOUR), 'hour');
  if (abs < 7 * DAY) return rtf.format(Math.round(diff / DAY), 'day');
  return rtf.format(Math.round(diff / (7 * DAY)), 'week');
}

/**
 * How often the text can change: every second for a running `elapsed`, every
 * 10 s under a minute old, every minute under an hour, else never (0).
 */
export function cadenceOf(props: Pick<TimestampProps, 'value' | 'format' | 'since'>, now: number): number {
  const { value, format = 'relative' } = props;
  if (format === 'elapsed') return value === null || value === undefined || value === '' ? 1000 : 0;
  if (format !== 'relative') return 0;
  if (typeof value === 'string' && DATE_ONLY.test(value)) return 0;
  const d = toDate(value);
  if (!d) return 0;
  const age = Math.abs(now - d.getTime());
  return age < MIN ? 10_000 : age < HOUR ? MIN : 0;
}

/* ---- The shared clock: one interval per cadence, however many timestamps listen. ---- */

interface Ticker { now: number; listeners: Set<() => void>; timer: ReturnType<typeof setInterval> | null }
const tickers = /* @__PURE__ */ new Map<number, Ticker>();

function tickerFor(period: number): Ticker {
  let t = tickers.get(period);
  if (!t) { t = { now: Date.now(), listeners: new Set(), timer: null }; tickers.set(period, t); }
  return t;
}

function subscribeClock(period: number, listener: () => void): () => void {
  if (!period) return () => {};
  const t = tickerFor(period);
  t.listeners.add(listener);
  if (!t.timer) {
    t.now = Date.now();
    t.timer = setInterval(() => {
      t.now = Date.now();
      for (const l of [...t.listeners]) l();
    }, period);
  }
  return () => {
    t.listeners.delete(listener);
    if (!t.listeners.size && t.timer) { clearInterval(t.timer); t.timer = null; }
  };
}

/** Test helper: how many clock timers run (one per cadence in use), and how many timestamps listen. */
export function __timestampClock(): { timers: number; listeners: number } {
  let timers = 0;
  let listeners = 0;
  for (const t of tickers.values()) { if (t.timer) timers += 1; listeners += t.listeners.size; }
  return { timers, listeners };
}

function clockNow(period: number): number {
  if (!period) return Date.now();
  const t = tickerFor(period);
  return t.timer ? t.now : Date.now();
}

const INSIDE = 'a[href], button, [role="button"], [role="link"], summary';

export function Timestamp({
  value, format = 'relative', since, seconds = false, zone, locale, threshold = 30, now, className = '',
}: TimestampProps) {
  const opts = { value, format, since, seconds, zone, locale, threshold };
  // The text at render, from the fixed `now` or the shared clock.
  const period = now !== undefined ? 0 : cadenceOf({ value, format, since }, Date.now());
  const getText = () => timestampText(opts, now ?? clockNow(period));
  const subscribe = useCallback((l: () => void) => subscribeClock(period, l), [period]);
  const text = useSyncExternalStore(subscribe, getText, getText);

  const ref = useRef<HTMLTimeElement & HTMLSpanElement>(null);
  const descId = useId();
  const [inside, setInside] = useState(false);
  // Inside a link or a button the control is the Tab stop: no second stop, no second tooltip.
  useLayoutEffect(() => {
    setInside(!!ref.current?.parentElement?.closest(INSIDE));
  }, []);

  const machine = format === 'elapsed' ? null : machineTime(value);
  const exact = format === 'elapsed'
    ? (toDate(since) ? `Started ${exactText(since, { zone, locale })}` : '')
    : (machine ? exactText(value, { zone, locale }) : '');

  // The exact text joins the enclosing control's description.
  useEffect(() => {
    if (!inside || !exact) return undefined;
    const host = ref.current?.parentElement?.closest(INSIDE);
    if (!host) return undefined;
    const before = host.getAttribute('aria-describedby');
    const ids = new Set((before ?? '').split(/\s+/).filter(Boolean));
    ids.add(descId);
    host.setAttribute('aria-describedby', [...ids].join(' '));
    return () => {
      const left = (host.getAttribute('aria-describedby') ?? '').split(/\s+/).filter((x) => x && x !== descId);
      if (left.length) host.setAttribute('aria-describedby', left.join(' ')); else host.removeAttribute('aria-describedby');
    };
  }, [inside, exact, descId]);

  if (!machine && format !== 'elapsed') {
    return <span ref={ref} className={`strata-timestamp ${className}`.trim()} data-empty="">{NO_DATE}</span>;
  }

  const el = (
    <time
      ref={ref}
      className={`strata-timestamp ${className}`.trim()}
      dateTime={format === 'elapsed' ? durationAttr(text) : machine!}
      tabIndex={inside || !exact ? undefined : 0}
    >
      {text}
      {inside && exact && <span id={descId} hidden>{exact}</span>}
    </time>
  );
  if (inside || !exact) return el;
  return <Tooltip content={exact} side="top">{el}</Tooltip>;
}

/** "4m 12s" as an ISO 8601 duration for `dateTime` ("PT4M12S"). */
function durationAttr(text: string): string | undefined {
  const m = /^(?:(\d+)d )?(?:(\d+)h ?)?(?:(\d+)m ?)?(?:(\d+)s)?$/.exec(text);
  if (!m) return undefined;
  const [, d, h, mi, s] = m;
  const time = `${h ? `${Number(h)}H` : ''}${mi ? `${Number(mi)}M` : ''}${s ? `${Number(s)}S` : ''}`;
  const out = `P${d ? `${d}D` : ''}${time ? `T${time}` : ''}`;
  return out === 'P' ? 'PT0S' : out;
}
