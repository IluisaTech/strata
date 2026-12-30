/**
 * What makes a from–to period wrong, as one sentence, and the built-in
 * presets. Pure functions over ISO dates, so `DateRangeInput`, its tests and
 * a server can share them.
 */
import { CalendarDate, endOfMonth, startOfMonth, toZoned } from '@internationalized/date';
import { canonicalZoneId, parseIsoDate, toIsoDate } from './iso';
import type { DateRange } from './RangeCalendar';

export interface RangeRuleInput {
  start: string;
  end: string;
  /** Some segments of a side are filled, not all (or the year is still being typed). */
  startPartial: boolean;
  endPartial: boolean;
  required: boolean;
  /** An empty end is allowed (an open-ended period). */
  allowOpenEnd: boolean;
  minValue?: string;
  maxValue?: string;
  /** The longest period allowed, in days, counting both ends. */
  maxSpanDays?: number;
  isDateUnavailable?: (iso: string) => boolean;
  format: (iso: string) => string;
}

/** The first rule a period breaks, and whether it shows at once or only after focus leaves or a submit is refused. */
export interface RangeVerdict {
  message: string;
  /** `now`: shown at once. `blur`: once focus has left. `submit`: once a submit was refused. */
  when: 'now' | 'blur' | 'submit' | null;
}

export function rangeRules(r: RangeRuleInput): RangeVerdict {
  if (r.startPartial) return { message: 'Enter a whole start date', when: 'blur' };
  if (r.endPartial) return { message: 'Enter a whole end date', when: 'blur' };
  if (!r.start) {
    if (r.end) return { message: 'Enter a start date', when: 'blur' };
    return r.required ? { message: 'Enter a start date', when: 'submit' } : { message: '', when: null };
  }
  if (!r.end && !r.allowOpenEnd) return { message: 'Enter an end date', when: r.required ? 'submit' : 'blur' };
  if (r.end && r.end < r.start) return { message: 'End is before start', when: 'now' };
  if (r.minValue && r.start < r.minValue) return { message: `Pick dates on or after ${r.format(r.minValue)}`, when: 'now' };
  if (r.maxValue && (r.end || r.start) > r.maxValue) return { message: `Pick dates on or before ${r.format(r.maxValue)}`, when: 'now' };
  if (r.maxSpanDays && r.end && spanDays(r.start, r.end) > r.maxSpanDays) return { message: `Pick at most ${r.maxSpanDays} days`, when: 'now' };
  for (const d of [r.start, r.end]) if (d && r.isDateUnavailable?.(d)) return { message: `${r.format(d)} is not available; pick another date`, when: 'now' };
  return { message: '', when: null };
}

/** Days in a period, counting both ends (`'2026-10-01'`–`'2026-10-31'` is 31). */
export function spanDays(start: string, end: string): number {
  const s = parseIsoDate(start);
  const e = parseIsoDate(end);
  return s && e ? e.compare(s) + 1 : 0;
}

/**
 * A day period as the instants it covers in a zone: `[start 00:00, the day
 * after end 00:00)`, end exclusive, each as a zoned ISO string. October in
 * Madrid is `2026-10-01T00:00:00+02:00[Europe/Madrid]` to
 * `2026-11-01T00:00:00+01:00[Europe/Madrid]`, across the clock change. An open
 * end gives `end: ''`.
 */
export function toInterval(range: DateRange, zone: string): { start: string; end: string } {
  const z = canonicalZoneId(zone);
  const s = parseIsoDate(range.start);
  const e = parseIsoDate(range.end);
  return {
    start: s ? toZoned(s, z).toString() : '',
    end: e ? toZoned(e.add({ days: 1 }), z).toString() : '',
  };
}

/** A preset: a name and the period it picks, fixed or computed from today (an ISO date). */
export interface DatePreset {
  label: string;
  range: DateRange | ((today: string) => DateRange);
}

const iso = (d: CalendarDate) => toIsoDate(d);

/** Today, Yesterday, Last 7 days, Last 30 days, This month, Last month, This quarter, Year to date. */
export const PAST_PRESETS: DatePreset[] = [
  { label: 'Today', range: (t) => ({ start: t, end: t }) },
  { label: 'Yesterday', range: (t) => { const y = iso(parseIsoDate(t)!.subtract({ days: 1 })); return { start: y, end: y }; } },
  { label: 'Last 7 days', range: (t) => ({ start: iso(parseIsoDate(t)!.subtract({ days: 6 })), end: t }) },
  { label: 'Last 30 days', range: (t) => ({ start: iso(parseIsoDate(t)!.subtract({ days: 29 })), end: t }) },
  { label: 'This month', range: (t) => ({ start: iso(startOfMonth(parseIsoDate(t)!)), end: t }) },
  { label: 'Last month', range: (t) => { const m = startOfMonth(parseIsoDate(t)!).subtract({ months: 1 }); return { start: iso(m), end: iso(endOfMonth(m)) }; } },
  { label: 'This quarter', range: (t) => { const d = parseIsoDate(t)!; return { start: iso(new CalendarDate(d.year, Math.floor((d.month - 1) / 3) * 3 + 1, 1)), end: t }; } },
  { label: 'Year to date', range: (t) => ({ start: iso(new CalendarDate(parseIsoDate(t)!.year, 1, 1)), end: t }) },
];

/** Today, Tomorrow, Next 7 days, Next 30 days, End of month. */
export const FUTURE_PRESETS: DatePreset[] = [
  { label: 'Today', range: (t) => ({ start: t, end: t }) },
  { label: 'Tomorrow', range: (t) => { const y = iso(parseIsoDate(t)!.add({ days: 1 })); return { start: y, end: y }; } },
  { label: 'Next 7 days', range: (t) => ({ start: t, end: iso(parseIsoDate(t)!.add({ days: 6 })) }) },
  { label: 'Next 30 days', range: (t) => ({ start: t, end: iso(parseIsoDate(t)!.add({ days: 29 })) }) },
  { label: 'End of month', range: (t) => ({ start: t, end: iso(endOfMonth(parseIsoDate(t)!)) }) },
];

/** A preset's period for today. */
export function resolvePreset(p: DatePreset, today: string): DateRange {
  return typeof p.range === 'function' ? p.range(today) : p.range;
}
