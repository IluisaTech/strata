/**
 * `DateRangeInput`: a from–to period, typed as two dates in one field or
 * picked from presets and two months in a popover.
 *
 * One `group` named by the label holds a start and an end segment group
 * ("Report period, start" / "end"), each React Aria's date field; one button
 * opens the kit's `Popover` with the presets (a `listbox`, first: presets are
 * the common path) and a two-month range calendar. A preset or a second pick
 * commits and closes; Escape closes without changing anything.
 *
 * Values are `{ start, end }` ISO dates, the end inclusive, `end: ''` for an
 * open end (`allowOpenEnd`). In a form, `name` carries the period as an ISO
 * 8601 interval of the two dates (`start/end`), or `start/..` when open.
 */
import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type FocusEvent, type KeyboardEvent } from 'react';
import { CalendarRange } from 'lucide-react';
import { useDateField } from '@react-aria/datepicker';
import { I18nProvider, useDateFormatter, useLocale } from '@react-aria/i18n';
import { useDateFieldState } from '@react-stately/datepicker';
import type { CalendarDate } from '@internationalized/date';
import { useFieldIds } from '../Field';
import { Popover } from '../Popover';
import { adaptUnavailable, gregorian, parseIsoDate, toIsoDate, type WeekDay } from './iso';
import { RangeCalendar, todayIso, type DateRange } from './RangeCalendar';
import { FUTURE_PRESETS, PAST_PRESETS, rangeRules, resolvePreset, spanDays, type DatePreset } from './rangeRules';
import { Segment, isEmpty, isPartial, isWhole } from './segments';

export type { DateRange } from './RangeCalendar';
export type { DatePreset } from './rangeRules';

export interface DateRangeInputProps {
  /** The period: `{ start, end }` ISO dates, end inclusive; `''` for a side not set. Controlled; pass `defaultValue` for an uncontrolled field. */
  value?: DateRange;
  /** The first period of an uncontrolled field. */
  defaultValue?: DateRange;
  /** Called with the period whenever a side becomes whole or empty; each side is a whole ISO date or `''`, never partial. A period that breaks a rule is passed on and the field says why; the form refuses it. */
  onChange?: (range: DateRange) => void;
  /** Presets in the popover: `'past'` (Today … Year to date), `'future'` (Today … End of month), your own list, or none. */
  presets?: 'past' | 'future' | DatePreset[];
  /** The longest period allowed, counting both ends (`{ days: 366 }`). Longer presets are disabled; while picking, days too far from the first pick cannot end it. */
  maxSpan?: { days: number };
  /** An empty end is allowed: an open-ended period ("End date (optional)"). */
  allowOpenEnd?: boolean;
  /** The earliest day allowed, as an ISO date. */
  minValue?: string;
  /** The latest day allowed, as an ISO date. */
  maxValue?: string;
  /** Days that cannot start or end the period, and that a picked period cannot cross. Called with each day as an ISO date. */
  isDateUnavailable?: (iso: string) => boolean;
  /** The calendar's first column. Defaults to the locale's. */
  firstDayOfWeek?: WeekDay;
  /** A BCP 47 locale. Defaults to the page's. */
  locale?: string;
  /** The IANA zone whose "today" the presets count from. Defaults to the viewer's. */
  timeZone?: string;
  /** Submits the period as an ISO 8601 interval under this name. */
  name?: string;
  /** The id of a `<form>` the field belongs to when it is not inside it. */
  form?: string;
  /** The form refuses an empty start ("Enter a start date"). Inside a `Field`, the field's `required` applies. */
  required?: boolean;
  /** Greys out both ends and the calendar button; nothing can be typed or picked. */
  disabled?: boolean;
  /** Shows the value and keeps it focusable, but it cannot be changed. */
  readOnly?: boolean;
  /** The field's name when it is not inside a `Field`. */
  'aria-label'?: string;
  /** Ids of more text that describes the field. */
  'aria-describedby'?: string;
  /** Called when focus leaves the field and its popover. */
  onBlur?: () => void;
  /** Layout only, on the outer box. */
  className?: string;
}

/** A from–to period, typed or picked on two months, with presets. */
export function DateRangeInput({ locale, ...rest }: DateRangeInputProps) {
  return locale ? <I18nProvider locale={locale}><RangeInner {...rest} /></I18nProvider> : <RangeInner {...rest} />;
}

const EMPTY: DateRange = { start: '', end: '' };

function RangeInner({
  value, defaultValue, onChange, presets, maxSpan, allowOpenEnd = false, minValue, maxValue, isDateUnavailable,
  firstDayOfWeek, timeZone, name, form, required: requiredProp, disabled = false, readOnly = false, onBlur, className = '', ...aria
}: Omit<DateRangeInputProps, 'locale'>) {
  const field = useFieldIds();
  const fieldInvalid = !!(field as { invalid?: boolean } | null)?.invalid;
  const required = requiredProp ?? field?.required ?? false;
  const controlled = value !== undefined;
  const [own, setOwn] = useState<DateRange>(defaultValue ?? EMPTY);
  const range = controlled ? value : own;
  const [partial, setPartial] = useState({ start: false, end: false });
  const rangeRef = useRef(range);
  rangeRef.current = range;
  const set = useCallback((next: DateRange) => {
    const cur = rangeRef.current;
    if (next.start === cur.start && next.end === cur.end) return;
    rangeRef.current = next;
    if (!controlled) setOwn(next);
    onChange?.(next);
  }, [controlled, onChange]);

  const [focused, setFocused] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [open, setOpen] = useState(false);
  const dayFmt = useDateFormatter({ dateStyle: 'medium', timeZone: 'UTC' });
  const format = useCallback((iso: string) => { const d = parseIsoDate(iso); return d ? dayFmt.format(d.toDate('UTC')) : iso; }, [dayFmt]);
  const verdict = rangeRules({
    start: range.start, end: range.end, startPartial: partial.start, endPartial: partial.end, required, allowOpenEnd,
    minValue, maxValue, maxSpanDays: maxSpan?.days, isDateUnavailable, format,
  });
  const shown = verdict.when === 'now' || (verdict.when === 'blur' && (!(focused || open) || submitted)) || (verdict.when === 'submit' && submitted);
  const invalid = fieldInvalid || shown;
  const showOwn = shown && !fieldInvalid;

  const baseId = useId();
  const msgId = `${baseId}-msg`;
  const startWord = `${baseId}-start`;
  const endWord = `${baseId}-end`;
  const ownLabel = `${baseId}-label`;
  const labelId = field?.labelId ?? (aria['aria-label'] ? ownLabel : undefined);
  const describedBy = [field?.describedBy, aria['aria-describedby'], showOwn ? msgId : undefined].filter(Boolean).join(' ') || undefined;
  const inputRef = useRef<HTMLInputElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const groupRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => { inputRef.current?.setCustomValidity(verdict.message); });
  useEffect(() => {
    const f = inputRef.current?.form;
    if (!f) return undefined;
    const reset = () => { setSubmitted(false); set(defaultValue ?? EMPTY); };
    f.addEventListener('reset', reset);
    return () => f.removeEventListener('reset', reset);
  }, [set, defaultValue]);
  useEffect(() => {
    const label = field?.labelId ? document.getElementById(field.labelId) : null;
    if (!label) return undefined;
    const go = () => { if (!disabled) groupRef.current?.querySelector<HTMLElement>('[role="spinbutton"]')?.focus(); };
    label.addEventListener('click', go);
    return () => label.removeEventListener('click', go);
  }, [field?.labelId, disabled]);

  const owns = (to: Element | null) => !!to && (wrapRef.current?.contains(to) || !!to.closest?.(`[data-date-owner="${baseId}"]`));
  const onFocusOut = (e: FocusEvent) => {
    if (owns(e.relatedTarget as Element | null)) return;
    setFocused(false);
    onBlur?.();
  };
  const sides = () => Array.from(groupRef.current?.querySelectorAll<HTMLElement>('.s-date-segments') ?? []);
  const parts = (side?: HTMLElement) => Array.from(side?.querySelectorAll<HTMLElement>('[role="spinbutton"]') ?? []);
  const onKeyDownCapture = (e: KeyboardEvent) => {
    if (!disabled && !readOnly && e.altKey && e.key === 'ArrowDown') {
      e.preventDefault();
      e.stopPropagation();
      setOpen(true);
      return;
    }
    // Left and Right cross from one side to the other, as within a side.
    const [start, end] = sides();
    const a = document.activeElement as HTMLElement | null;
    if (e.key === 'ArrowRight' && a && parts(start).at(-1) === a) { e.preventDefault(); e.stopPropagation(); parts(end)[0]?.focus(); }
    if (e.key === 'ArrowLeft' && a && parts(end)[0] === a) { e.preventDefault(); e.stopPropagation(); parts(start).at(-1)?.focus(); }
  };
  /** The start became whole by typing its last segment: typing goes on into the end. */
  const startFilled = () => {
    const [start, end] = sides();
    // After React Aria has finished with the key (it keeps focus on a full last segment).
    if (parts(start).at(-1) === document.activeElement) setTimeout(() => { if (parts(start).at(-1) === document.activeElement) parts(end)[0]?.focus(); }, 0);
  };

  const list = presets === 'past' ? PAST_PRESETS : presets === 'future' ? FUTURE_PRESETS : presets ?? [];
  const today = todayIso(timeZone);
  const interval = range.start ? `${range.start}/${range.end || '..'}` : '';

  return (
    <div ref={wrapRef} className={`s-date s-date-range ${className}`.trim()} onFocus={() => setFocused(true)} onBlur={onFocusOut}>
      {labelId === ownLabel && <span id={ownLabel} hidden>{aria['aria-label']}</span>}
      <span id={startWord} hidden>start</span>
      <span id={endWord} hidden>{allowOpenEnd ? 'end (optional)' : 'end'}</span>
      <div
        className="s-date-field"
        data-invalid={invalid || undefined}
        data-disabled={disabled || undefined}
        data-readonly={readOnly || undefined}
        onKeyDownCapture={onKeyDownCapture}
      >
        <div ref={groupRef} role="group" aria-labelledby={labelId} aria-describedby={describedBy} className="s-date-sides">
          <Side
            iso={range.start}
            onIso={(iso) => { set({ ...rangeRef.current, start: iso }); if (iso) startFilled(); }}
            onPartial={(p) => setPartial((x) => (x.start === p ? x : { ...x, start: p }))}
            labelledBy={[labelId, startWord].filter(Boolean).join(' ')}
            describedBy={describedBy}
            invalid={invalid}
            required={required}
            disabled={disabled}
            readOnly={readOnly}
            minValue={minValue}
            maxValue={maxValue}
            isDateUnavailable={isDateUnavailable}
            inputRef={inputRef}
          />
          <span className="s-date-dash" aria-hidden>–</span>
          <Side
            iso={range.end}
            onIso={(iso) => set({ ...rangeRef.current, end: iso })}
            onPartial={(p) => setPartial((x) => (x.end === p ? x : { ...x, end: p }))}
            labelledBy={[labelId, endWord].filter(Boolean).join(' ')}
            describedBy={describedBy}
            invalid={invalid}
            required={required && !allowOpenEnd}
            disabled={disabled}
            readOnly={readOnly}
            minValue={minValue}
            maxValue={maxValue}
            isDateUnavailable={isDateUnavailable}
          />
        </div>
        <Popover
          open={open}
          onOpenChange={setOpen}
          title="Choose dates"
          align="end"
          panelClassName="s-date-popover"
          trigger={(t) => (
            <button
              ref={t.ref}
              id={t.id}
              type="button"
              className="s-date-button"
              aria-label="Choose dates"
              aria-haspopup={t['aria-haspopup']}
              aria-expanded={t['aria-expanded']}
              aria-controls={t['aria-controls']}
              disabled={disabled || readOnly}
              onClick={t.onClick}
            >
              <CalendarRange aria-hidden className="s-date-icon" />
            </button>
          )}
        >
          {(close) => (
            <div data-date-owner={baseId} className="s-date-range-panel">
              {list.length > 0 && (
                <PresetList
                  presets={list}
                  today={today}
                  range={range}
                  minValue={minValue}
                  maxValue={maxValue}
                  maxSpanDays={maxSpan?.days}
                  isDateUnavailable={isDateUnavailable}
                  onPick={(r) => { set(r); close(); }}
                />
              )}
              <RangeCalendar
                label="Choose dates"
                value={range}
                onChange={(r) => { set(r); close(); }}
                minValue={minValue}
                maxValue={maxValue}
                isDateUnavailable={isDateUnavailable}
                maxSpanDays={maxSpan?.days}
                firstDayOfWeek={firstDayOfWeek}
                autoFocus={list.length === 0}
              />
            </div>
          )}
        </Popover>
      </div>
      <input
        ref={inputRef}
        type="text"
        hidden
        name={name}
        form={form}
        value={interval}
        required={required}
        disabled={disabled}
        onChange={() => {}}
        onInvalid={() => setSubmitted(true)}
      />
      {showOwn && <p id={msgId} className="s-date-msg" role="alert">{verdict.message}</p>}
    </div>
  );
}

/** One side of the period: a date field kept in step with the period's value. */
function Side({
  iso, onIso, onPartial, labelledBy, describedBy, invalid, required, disabled, readOnly, minValue, maxValue, isDateUnavailable, inputRef,
}: {
  iso: string; onIso: (iso: string) => void; onPartial: (p: boolean) => void; labelledBy: string; describedBy?: string; invalid: boolean;
  required: boolean; disabled: boolean; readOnly: boolean; minValue?: string; maxValue?: string; isDateUnavailable?: (iso: string) => boolean;
  inputRef?: React.RefObject<HTMLInputElement | null>;
}) {
  const { locale } = useLocale();
  const last = useRef(iso);
  const [initial] = useState(() => parseIsoDate(iso));
  const min = useMemo(() => parseIsoDate(minValue), [minValue]);
  const max = useMemo(() => parseIsoDate(maxValue), [maxValue]);
  const unavailable = useMemo(() => adaptUnavailable(isDateUnavailable), [isDateUnavailable]);
  const emit = (next: string) => {
    if (next === last.current) return;
    last.current = next;
    onIso(next);
  };
  const state = useDateFieldState({
    locale,
    createCalendar: gregorian,
    defaultValue: initial,
    // A year under 1000 is still being typed: not a value yet.
    onChange: (d) => emit(d && d.year >= 1000 ? toIsoDate(d as CalendarDate) : ''),
    minValue: min,
    maxValue: max,
    isDateUnavailable: unavailable,
    granularity: 'day',
    isDisabled: disabled,
    isReadOnly: readOnly,
    isRequired: required,
    validationBehavior: 'aria',
  });
  // A period from outside (a preset, a pick, the caller) replaces what this side shows.
  useEffect(() => {
    if (iso === last.current) return;
    last.current = iso;
    const d = parseIsoDate(iso);
    state.setValue(d);
  }, [iso, state]);
  const notWhole = !isWhole(state) && !isEmpty(state);
  useEffect(() => {
    onPartial(notWhole || isPartial(state));
    if (notWhole && last.current !== '') emit('');
  });
  const ref = useRef<HTMLDivElement>(null);
  const { fieldProps } = useDateField({
    'aria-labelledby': labelledBy,
    'aria-describedby': describedBy,
    isDisabled: disabled,
    isReadOnly: readOnly,
    isRequired: required,
    validationBehavior: 'aria',
    inputRef: inputRef as React.RefObject<HTMLInputElement>,
  }, state, ref);
  return (
    <div {...fieldProps} ref={ref} className="s-date-segments">
      {state.segments.map((segment, i) => <Segment key={i} segment={segment} state={state} invalid={invalid} />)}
    </div>
  );
}

/** Why a preset cannot be picked, or `''`. */
function presetReason(r: DateRange, o: { minValue?: string; maxValue?: string; maxSpanDays?: number; isDateUnavailable?: (iso: string) => boolean }): string {
  if ((o.minValue && r.start < o.minValue) || (o.maxValue && (r.end || r.start) > o.maxValue)) return 'Outside the allowed dates';
  if (o.maxSpanDays && r.end && spanDays(r.start, r.end) > o.maxSpanDays) return `Longer than ${o.maxSpanDays} days`;
  if ([r.start, r.end].some((d) => d && o.isDateUnavailable?.(d))) return 'Starts or ends on an unavailable day';
  return '';
}

/**
 * The presets: an APG listbox with focus on the list and the active option by
 * `aria-activedescendant`. Up and Down move, Home and End jump, Enter or Space
 * picks (commits and closes). The preset that matches the period is
 * `aria-selected`; one that breaks a rule is `aria-disabled`, with its reason.
 */
function PresetList({ presets, today, range, onPick, ...rules }: {
  presets: DatePreset[]; today: string; range: DateRange; onPick: (r: DateRange) => void;
  minValue?: string; maxValue?: string; maxSpanDays?: number; isDateUnavailable?: (iso: string) => boolean;
}) {
  const id = useId();
  const items = presets.map((p) => {
    const r = resolvePreset(p, today);
    return { label: p.label, range: r, reason: presetReason(r, rules), selected: r.start === range.start && r.end === range.end };
  });
  const firstSelected = items.findIndex((x) => x.selected);
  const [active, setActive] = useState(firstSelected >= 0 ? firstSelected : 0);
  const choose = (i: number) => { if (!items[i].reason) onPick(items[i].range); };
  const onKeyDown = (e: KeyboardEvent<HTMLUListElement>) => {
    const last = items.length - 1;
    const to = e.key === 'ArrowDown' ? Math.min(active + 1, last) : e.key === 'ArrowUp' ? Math.max(active - 1, 0)
      : e.key === 'Home' ? 0 : e.key === 'End' ? last : null;
    if (to !== null) { e.preventDefault(); setActive(to); return; }
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); choose(active); }
  };
  return (
    <ul
      role="listbox"
      aria-label="Presets"
      tabIndex={0}
      aria-activedescendant={`${id}-${active}`}
      onKeyDown={onKeyDown}
      // Where the popover puts focus when it opens: presets are the common path.
      data-autofocus=""
      className="s-date-presets"
    >
      {items.map((x, i) => (
        <li
          key={x.label}
          id={`${id}-${i}`}
          role="option"
          aria-selected={x.selected}
          aria-disabled={x.reason ? true : undefined}
          aria-describedby={x.reason ? `${id}-${i}-why` : undefined}
          data-active={i === active || undefined}
          className="s-date-preset"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => { setActive(i); choose(i); }}
        >
          <span>{x.label}</span>
          {x.reason && <span id={`${id}-${i}-why`} className="s-date-preset-why">{x.reason}</span>}
        </li>
      ))}
    </ul>
  );
}
