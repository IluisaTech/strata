/**
 * Two months (or one) to pick a from–to period on, inside `DateRangeInput`'s popover.
 * React Aria's range calendar (`useRangeCalendar`, `useRangeCalendarState`)
 * with the kit's month grid (`MonthGrid`): the first Enter (or click) sets the
 * anchor, the second the end; the span between is drawn while it is pending,
 * and only the committed range is `aria-selected`.
 *
 * Internal: `DateRangeInput` is the export.
 */
import { useMemo, useRef } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useRangeCalendar } from '@react-aria/calendar';
import { useDateFormatter, useLocale } from '@react-aria/i18n';
import { useRangeCalendarState, type RangeCalendarState } from '@react-stately/calendar';
import type { CalendarDate, DateValue } from '@internationalized/date';
import { MonthButton, MonthGrid } from './Calendar';
import { adaptUnavailable, gregorian, parseIsoDate, toIsoDate, type WeekDay } from './iso';

export interface DateRange {
  /** The first day, as an ISO date; `''` for none. */
  start: string;
  /** The last day (inclusive), as an ISO date; `''` for none or an open end. */
  end: string;
}

export function RangeCalendar({
  value, onChange, minValue, maxValue, isDateUnavailable, maxSpanDays, firstDayOfWeek, autoFocus, label, months = 2,
}: {
  value: DateRange; onChange: (r: DateRange) => void; minValue?: string; maxValue?: string;
  isDateUnavailable?: (iso: string) => boolean; maxSpanDays?: number; firstDayOfWeek?: WeekDay; autoFocus: boolean; label: string;
  /** Months shown side by side: two in `DateRangeInput`, one inside `TimeRangePicker`'s panel. */
  months?: 1 | 2;
}) {
  const { locale } = useLocale();
  const committed = useMemo(() => {
    const s = parseIsoDate(value.start);
    const e = parseIsoDate(value.end);
    return s && e && e.compare(s) >= 0 ? { start: s, end: e } : null;
  }, [value.start, value.end]);
  const min = useMemo(() => parseIsoDate(minValue), [minValue]);
  const max = useMemo(() => parseIsoDate(maxValue), [maxValue]);
  const base = useMemo(() => adaptUnavailable(isDateUnavailable), [isDateUnavailable]);
  const stateRef = useRef<RangeCalendarState | null>(null);
  // A maximum span: while an anchor is set, days too far from it cannot end the range.
  const unavailable = (d: DateValue) => {
    if (base?.(d)) return true;
    const anchor = stateRef.current?.anchorDate;
    return !!(maxSpanDays && anchor && Math.abs((d as CalendarDate).compare(anchor)) >= maxSpanDays);
  };
  const state = useRangeCalendarState({
    locale,
    createCalendar: gregorian,
    visibleDuration: { months },
    value: committed,
    onChange: (r) => { if (r) onChange({ start: toIsoDate(r.start), end: toIsoDate(r.end) }); },
    minValue: min,
    maxValue: max,
    isDateUnavailable: unavailable,
    firstDayOfWeek,
    autoFocus,
    defaultFocusedValue: committed?.start ?? (min && min.compare(parseIsoDate(todayIso())!) > 0 ? min : undefined),
  });
  stateRef.current = state;
  const ref = useRef<HTMLDivElement>(null);
  const { calendarProps, prevButtonProps, nextButtonProps } = useRangeCalendar({ 'aria-label': label,
    // Focus leaving the grid mid-pick (Escape, Tab, a click outside) drops the
    // pending start; React Aria's default commits the half-picked span.
    commitBehavior: 'reset' }, state, ref);
  const monthTitle = useDateFormatter({ month: 'long', year: 'numeric', timeZone: state.timeZone });
  const second = state.visibleRange.start.add({ months: 1 });
  const marks = { committed: committed ? { start: toIsoDate(committed.start), end: toIsoDate(committed.end) } : null };
  return (
    <div {...calendarProps} ref={ref} className="s-cal s-cal-range">
      <div className="s-cal-head">
        <MonthButton props={prevButtonProps} icon={<ChevronLeft aria-hidden className="s-cal-icon" />} />
        <div className="s-cal-title" aria-hidden>{monthTitle.format(state.visibleRange.start.toDate(state.timeZone))}</div>
        {months === 2 && <div className="s-cal-title" aria-hidden>{monthTitle.format(second.toDate(state.timeZone))}</div>}
        <MonthButton props={nextButtonProps} icon={<ChevronRight aria-hidden className="s-cal-icon" />} />
      </div>
      <div className="s-cal-months">
        <MonthGrid state={state} firstDayOfWeek={firstDayOfWeek} autoFocus={autoFocus} range={marks} />
        {months === 2 && <MonthGrid state={state} firstDayOfWeek={firstDayOfWeek} autoFocus={autoFocus} range={marks} offset={1} />}
      </div>
    </div>
  );
}

/** Today in the viewer's zone (or `zone`), as an ISO date. */
export function todayIso(zone?: string): string {
  const d = new Date();
  if (!zone) return toIsoDate({ year: d.getFullYear(), month: d.getMonth() + 1, day: d.getDate() });
  // en-CA formats as YYYY-MM-DD.
  return new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
}
