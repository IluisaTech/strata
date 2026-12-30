/**
 * `Calendar`: one month of days to pick from, on its own (a page that is a
 * calendar) or inside `DateInput`'s popover.
 *
 * The grid is the WAI-ARIA APG date grid (roving tabindex: one Tab stop, the
 * arrows move by day and week, PageUp/PageDown by month, Shift+PageUp/PageDown
 * by year, Home/End to the start and end of the week, Enter or Space picks),
 * driven by React Aria's calendar hooks (`useCalendar`, `useCalendarGrid`,
 * `useCalendarCell`) over `@internationalized/date`. The markup and the `s-cal*`
 * classes are the kit's (`datetime.css`); nothing here is a Tailwind class.
 */
import { useId, useMemo, useRef, type FocusEvent, type KeyboardEvent, type ReactNode } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useCalendar, useCalendarCell, useCalendarGrid } from '@react-aria/calendar';
import { I18nProvider, useLocale } from '@react-aria/i18n';
import { useCalendarState, type CalendarState, type RangeCalendarState } from '@react-stately/calendar';
import { endOfMonth, endOfWeek, isSameMonth, isToday, startOfWeek, type CalendarDate } from '@internationalized/date';
import { adaptUnavailable, gregorian, makeIsoCache, parseIsoDate, toIsoDate, type WeekDay } from './iso';

export interface CalendarProps {
  /** The picked day as an ISO date (`'YYYY-MM-DD'`), `''` for none. Controlled; pass `defaultValue` instead for an uncontrolled calendar. */
  value?: string;
  /** The first picked day of an uncontrolled calendar, as an ISO date. */
  defaultValue?: string;
  /** Called with the picked day as an ISO date. */
  onChange?: (iso: string) => void;
  /** The earliest day that can be picked, as an ISO date. Days before it are disabled and the previous-month button stops at its month. */
  minValue?: string;
  /** The latest day that can be picked, as an ISO date. */
  maxValue?: string;
  /** Days inside the range that still cannot be picked (a holiday, a full day). Called with each day as an ISO date. */
  isDateUnavailable?: (iso: string) => boolean;
  /** The first column of the week. Defaults to the locale's (`mon` for `en-GB`, `sun` for `en-US`). */
  firstDayOfWeek?: WeekDay;
  /** A BCP 47 locale for the month names, the weekday letters and the week start. Defaults to the page's (`KitProvider` or the browser). */
  locale?: string;
  /** The calendar's name, when no visible label names it. The month shown is added after it ("Due date, December 2026"). */
  'aria-label'?: string;
  /** The id of a visible label that names the calendar. */
  'aria-labelledby'?: string;
  /** Moves focus into the grid (onto the picked day, else today) when the calendar mounts. */
  autoFocus?: boolean;
  /** Nothing can be picked and the month cannot change. */
  disabled?: boolean;
  /** The month can change but no day can be picked. */
  readOnly?: boolean;
  /** The IANA zone whose "today" is marked. Defaults to the viewer's. */
  timeZone?: string;
  /** Layout only, on the outer box. */
  className?: string;
}

/** A month of days to pick one from. Values are ISO date strings. */
export function Calendar({ locale, ...rest }: CalendarProps) {
  return locale ? <I18nProvider locale={locale}><CalendarInner {...rest} /></I18nProvider> : <CalendarInner {...rest} />;
}

function CalendarInner({
  value, defaultValue, onChange, minValue, maxValue, isDateUnavailable, firstDayOfWeek,
  autoFocus = false, disabled = false, readOnly = false, timeZone, className = '', ...aria
}: Omit<CalendarProps, 'locale'>) {
  const { locale } = useLocale();
  const cache = useRef(makeIsoCache()).current;
  const controlled = value !== undefined;
  const parsed = cache(value);
  const min = useMemo(() => parseIsoDate(minValue), [minValue]);
  const max = useMemo(() => parseIsoDate(maxValue), [maxValue]);
  const unavailable = useMemo(() => adaptUnavailable(isDateUnavailable), [isDateUnavailable]);
  const initial = useRef(parseIsoDate(defaultValue)).current;
  const state = useCalendarState({
    locale,
    createCalendar: gregorian,
    ...(controlled ? { value: parsed } : { defaultValue: initial }),
    onChange: (d) => onChange?.(toIsoDate(d)),
    minValue: min,
    maxValue: max,
    isDateUnavailable: unavailable,
    firstDayOfWeek,
    autoFocus,
    isDisabled: disabled,
    isReadOnly: readOnly,
  });
  const { calendarProps, prevButtonProps, nextButtonProps, title } = useCalendar(
    { 'aria-label': aria['aria-label'], 'aria-labelledby': aria['aria-labelledby'], isDisabled: disabled, isReadOnly: readOnly },
    state,
  );
  return (
    <div {...calendarProps} className={`s-cal ${className}`.trim()} data-disabled={disabled || undefined}>
      <div className="s-cal-head">
        <MonthButton props={prevButtonProps} icon={<ChevronLeft aria-hidden className="s-cal-icon" />} />
        <div className="s-cal-title">{title}</div>
        <MonthButton props={nextButtonProps} icon={<ChevronRight aria-hidden className="s-cal-icon" />} />
      </div>
      <MonthGrid state={state} firstDayOfWeek={firstDayOfWeek} autoFocus={autoFocus} timeZone={timeZone} />
    </div>
  );
}

interface MonthButtonAria {
  onPress?: (...args: never[]) => void;
  'aria-label'?: string;
  isDisabled?: boolean;
  onFocusChange?: (focused: boolean) => void;
}

/** Previous / next month: a native button carrying React Aria's press, name and disabled state. */
export function MonthButton({ props, icon }: { props: MonthButtonAria; icon: ReactNode }) {
  return (
    <button
      type="button"
      className="s-cal-nav"
      aria-label={props['aria-label']}
      disabled={props.isDisabled}
      onClick={() => props.onPress?.()}
      onFocus={() => props.onFocusChange?.(true)}
      onBlur={(e: FocusEvent) => { if (e.currentTarget !== e.relatedTarget) props.onFocusChange?.(false); }}
    >
      {icon}
    </button>
  );
}

/** What a range calendar adds to a day: where the committed range starts, runs and ends. */
export interface RangeMarks {
  /** The committed range (ISO dates), or null. `aria-selected` follows it only, never the pending span. */
  committed: { start: string; end: string } | null;
}

/**
 * One month of the grid. `offset` is the month's place in a multi-month view
 * (0 is the first); a range calendar passes `range`.
 */
export function MonthGrid({ state, firstDayOfWeek, autoFocus, timeZone, offset = 0, range }: {
  state: CalendarState | RangeCalendarState; firstDayOfWeek?: WeekDay; autoFocus: boolean; timeZone?: string; offset?: number; range?: RangeMarks;
}) {
  const startDate = offset ? state.visibleRange.start.add({ months: offset }) : state.visibleRange.start;
  const endDate = endOfMonth(startDate);
  const { gridProps, headerProps, weekDays } = useCalendarGrid({ firstDayOfWeek, weekdayStyle: 'narrow', startDate, endDate }, state);
  const { locale } = useLocale();
  // Home and End go to the start and end of the week (the APG date grid);
  // React Aria's month view sends them to the start and end of the month.
  const onKeyDown = (e: KeyboardEvent<HTMLTableElement>) => {
    if ((e.key === 'Home' || e.key === 'End') && !e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey) {
      e.preventDefault();
      e.stopPropagation();
      const d = state.focusedDate as CalendarDate;
      state.setFocusedDate(e.key === 'Home' ? startOfWeek(d, locale, firstDayOfWeek) : endOfWeek(d, locale, firstDayOfWeek));
      return;
    }
    gridProps.onKeyDown?.(e);
  };
  const weeks = state.getWeeksInMonth(startDate);
  const unavailableId = useId();
  return (
    <>
      <table {...gridProps} onKeyDown={onKeyDown} className="s-cal-grid">
        <thead {...headerProps}>
          <tr>{weekDays.map((d, i) => <th key={i} className="s-cal-weekday">{d}</th>)}</tr>
        </thead>
        <tbody>
          {Array.from({ length: weeks }, (_, w) => (
            <tr key={w}>
              {state.getDatesInWeek(w, startDate).map((date, i) => (date
                ? <Cell key={i} state={state} date={date} month={startDate} unavailableId={unavailableId} autoFocus={autoFocus} timeZone={timeZone} range={range} />
                : <td key={i} />))}
            </tr>
          ))}
        </tbody>
      </table>
      {/* Read after an unavailable day's name; hidden on screen (the day is struck through). */}
      <span id={unavailableId} hidden>Unavailable</span>
    </>
  );
}

function Cell({ state, date, month, unavailableId, autoFocus, timeZone, range }: {
  state: CalendarState | RangeCalendarState; date: CalendarDate; month: CalendarDate; unavailableId: string; autoFocus: boolean; timeZone?: string; range?: RangeMarks;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const outside = !isSameMonth(date, month);
  const { cellProps, buttonProps, isSelected, isDisabled, isUnavailable, formattedDate } = useCalendarCell({ date, isOutsideMonth: outside }, state, ref);
  // A day of the next or previous month is not drawn: the grid is one month,
  // and the arrows still walk into the next one.
  if (outside) return <td {...cellProps} />;
  const today = isToday(date, timeZone ?? state.timeZone);
  const focused = state.focusedDate.compare(date) === 0;
  const describedBy = [buttonProps['aria-describedby'], isUnavailable ? unavailableId : undefined].filter(Boolean).join(' ') || undefined;
  const iso = toIsoDate(date);
  // A range: the pending span is drawn (`data-pending`) but only the committed range is selected.
  const c = range?.committed;
  const inCommitted = !!c && !!c.start && iso >= c.start && (c.end ? iso <= c.end : iso === c.start);
  const selected = range ? inCommitted : isSelected;
  const pending = !!range && isSelected && !inCommitted;
  return (
    <td {...cellProps} aria-selected={selected || undefined} className="s-cal-cell">
      <span
        {...buttonProps}
        ref={ref}
        aria-describedby={describedBy}
        aria-current={today ? 'date' : undefined}
        data-date={iso}
        data-selected={selected || undefined}
        data-pending={pending || undefined}
        data-range-start={(range && selected && iso === c!.start) || undefined}
        data-range-end={(range && selected && iso === (c!.end || c!.start)) || undefined}
        data-today={today || undefined}
        data-disabled={(isDisabled && !isUnavailable) || undefined}
        data-unavailable={isUnavailable || undefined}
        // Where a popover puts focus when it opens (initialFocusTarget).
        data-autofocus={autoFocus && focused ? '' : undefined}
        className="s-cal-day"
      >
        {formattedDate}
      </span>
    </td>
  );
}
