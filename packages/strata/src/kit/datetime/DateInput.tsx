/**
 * `DateInput`: a date typed segment by segment (month, day and year, in the
 * locale's order), with a calendar in a popover beside it (the date picker).
 * With `granularity="minute"` (or `hour`, `second`) it is the date-time
 * picker: hour and minute segments follow, the zone is named after them, and
 * the value is a zoned ISO string.
 *
 * The field is React Aria's date field model (`useDateField`,
 * `useDateSegment`, `useDateFieldState`): each segment is a `spinbutton`, Up
 * and Down step it, digits fill it and move on, Left and Right move between
 * segments, Backspace clears. Alt+Down or the button opens the `Calendar` in
 * the kit's own `Popover` (a non-modal dialog on the kit's layer stack: Escape
 * closes the popover only, focus goes back to the button). Picking a day
 * commits and closes.
 *
 * Values are ISO strings: a calendar day with no zone (`'2026-12-31'`) at
 * `granularity="day"`, a zoned date-time
 * (`'2026-11-02T14:05:00+01:00[Europe/Madrid]'`) otherwise. Inside a `Field`
 * the label, the help or error line and `required` come from the field, as
 * for the kit's other inputs.
 */
import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type FocusEvent, type KeyboardEvent } from 'react';
import { CalendarDays } from 'lucide-react';
import { useDateField } from '@react-aria/datepicker';
import { I18nProvider, useDateFormatter, useLocale } from '@react-aria/i18n';
import { useDateFieldState, type DateFieldState } from '@react-stately/datepicker';
import { CalendarDateTime, toCalendarDate, toCalendarDateTime, type CalendarDate } from '@internationalized/date';
import { useFieldIds } from '../Field';
import { Popover } from '../Popover';
import { Calendar } from './Calendar';
import {
  adaptUnavailable, canonicalZoneId, gregorian, parseIsoDate, parseIsoZoned, placeWallTime, toIsoDate, toIsoZoned, viewerZone,
  type Disambiguation, type WeekDay,
} from './iso';
import { Segment, isEmpty, isPartial, isWhole } from './segments';

/** How fine the field is: `day` is a date; the others are a date and a time, to that unit. */
export type DateGranularity = 'day' | 'hour' | 'minute' | 'second';

export interface DateInputProps {
  /**
   * The value. At `granularity="day"` an ISO date (`'YYYY-MM-DD'`); otherwise
   * a zoned ISO date-time (`'2026-11-02T14:05:00+01:00[Europe/Madrid]'`; an
   * instant such as `'2026-11-02T13:05:00Z'` is read too and placed in
   * `timeZone`). `''` for none. Controlled; pass `defaultValue` instead for an
   * uncontrolled field.
   */
  value?: string;
  /** The first value of an uncontrolled field, in the same shape. Also what `form.reset()` puts back. */
  defaultValue?: string;
  /**
   * Called with the value once every segment is filled (and the year has four
   * digits), and with `''` when the field is cleared or stops being whole.
   * Never called with a partial value. A value outside `minValue`/`maxValue`,
   * or unavailable, is passed on and the field says why it is wrong; the form
   * refuses it. With a time, the value is always zoned, with seconds.
   */
  onChange?: (iso: string) => void;
  /** The earliest value allowed: an ISO date, or (with a time) a zoned ISO date-time. An earlier typed value is kept and marked invalid, never clamped. */
  minValue?: string;
  /** The latest value allowed: an ISO date (that whole day counts), or (with a time) a zoned ISO date-time. */
  maxValue?: string;
  /** Dates inside the range that still cannot be chosen. Called with each date as an ISO date. */
  isDateUnavailable?: (iso: string) => boolean;
  /** `day` (the default) for a date; `hour`, `minute` or `second` for a date and a time (the date-time picker). */
  granularity?: DateGranularity;
  /** With a time: the IANA zone the time is in (`'Europe/Madrid'`). Defaults to the viewer's; it is named after the segments either way. */
  timeZone?: string;
  /**
   * With a time: how a wall time inside a clock change becomes an instant.
   * `compatible` (default) moves a time in the spring-forward gap forward by
   * the gap and says so, and takes the first of two in a fall-back overlap
   * (the field offers the second); `reject` refuses both with a message.
   */
  disambiguation?: Disambiguation;
  /** With a time: 12 or 24 hours. Defaults to the locale's. */
  hourCycle?: 12 | 24;
  /** The calendar's first column. Defaults to the locale's. */
  firstDayOfWeek?: WeekDay;
  /** A BCP 47 locale for the segment order, the month names and the week start. Defaults to the page's. */
  locale?: string;
  /**
   * Shows the calendar button and its popover; `false` is a bare typed field.
   * @default true
   */
  calendar?: boolean;
  /** Submits the ISO value under this name in a `<form>`. */
  name?: string;
  /** The id of a `<form>` the field belongs to when it is not inside it. */
  form?: string;
  /** The form refuses an empty field ("Enter a date"). Inside a `Field`, the field's `required` applies. */
  required?: boolean;
  /** Nothing can be typed or picked. */
  disabled?: boolean;
  /** The value is shown and focusable but cannot change. */
  readOnly?: boolean;
  /** Focuses the first segment on mount. */
  autoFocus?: boolean;
  /** The field's name when it is not inside a `Field` and no visible label names it. */
  'aria-label'?: string;
  /** The id of a visible label, when it is not inside a `Field`. */
  'aria-labelledby'?: string;
  /** Ids of more text that describes the field. */
  'aria-describedby'?: string;
  /** Called when focus leaves the field and its popover. */
  onBlur?: () => void;
  /** Layout only, on the outer box. */
  className?: string;
}

/** A date, or a date and a time, typed by segment or picked from a calendar. Values are ISO strings. */
export function DateInput({ locale, ...rest }: DateInputProps) {
  return locale ? <I18nProvider locale={locale}><DateInputInner {...rest} /></I18nProvider> : <DateInputInner {...rest} />;
}

/** The sentence the field shows and the form reports, and when it shows. */
export interface DateValidity {
  /** What blocks the form now (`''` when nothing does). */
  message: string;
  /** Whether the sentence is on screen now. */
  shown: boolean;
}

/** A field value with its comparison: a day, or a wall date-time. */
type Wall = CalendarDate | CalendarDateTime;

/**
 * The field's validity, from its state:
 *  - a partial value ("12 / __ / 2026") or a year under 1000 is not a value; it shows "Enter a whole date" once focus has left;
 *  - an empty required field shows "Enter a date" once a submit was refused;
 *  - a value outside min/max or on an unavailable day shows at once, with the bound or the reason.
 * `min`/`max` are of the same kind as the value (days, or wall date-times in the field's zone).
 */
export function dateValidity(
  state: Pick<DateFieldState, 'segments' | 'value'>,
  opts: {
    required: boolean; min: Wall | null; max: Wall | null;
    unavailable?: (d: CalendarDate) => boolean; focused: boolean; submitted: boolean; format: (d: Wall) => string;
    /** What the field holds, in the messages: `date` (default) or `date and time`. */
    noun?: 'date' | 'date and time';
  },
): DateValidity {
  const noun = opts.noun ?? 'date';
  const v = state.value as Wall | null;
  if (isPartial(state)) return { message: `Enter a whole ${noun}`, shown: !opts.focused || opts.submitted };
  if (!v) return opts.required ? { message: `Enter a ${noun}`, shown: opts.submitted } : { message: '', shown: false };
  // A year under 1000 is a year still being typed ("2", "20", "202"): not judged against the bounds while focus is in the field.
  if (v.year < 1000) return { message: `Enter a whole ${noun}`, shown: !opts.focused || opts.submitted };
  const word = noun === 'date' ? 'a date' : 'a time';
  if (opts.min && v.compare(opts.min) < 0) return { message: `Pick ${word} on or after ${opts.format(opts.min)}`, shown: true };
  if (opts.max && v.compare(opts.max) > 0) return { message: `Pick ${word} on or before ${opts.format(opts.max)}`, shown: true };
  const day = 'hour' in v ? toCalendarDate(v as CalendarDateTime) : v;
  if (opts.unavailable?.(day as CalendarDate)) return { message: `${opts.format(day as Wall)} is not available; pick another date`, shown: true };
  return { message: '', shown: false };
}

/** A clock change met by the wall time just typed. */
type Dst =
  | { kind: 'gap'; wall: CalendarDateTime; to: CalendarDateTime }
  | { kind: 'overlap'; wall: CalendarDateTime; earlier: string; later: string };

/** The zone's short name at an instant ("GMT+1", "CET", "PST"), for the zone label. */
function zoneName(locale: string, zone: string, at: Date): string {
  try {
    return new Intl.DateTimeFormat(locale, { timeZone: zone, timeZoneName: 'short' }).formatToParts(at).find((p) => p.type === 'timeZoneName')?.value ?? zone;
  } catch {
    return zone;
  }
}

/** A bound for a date-time field, as a wall time in the field's zone: a zoned ISO string, or a day (its start for `min`, its end for `max`). */
function wallBound(iso: string | undefined, zone: string, end: boolean): CalendarDateTime | null {
  if (!iso) return null;
  const day = parseIsoDate(iso);
  if (day) return end ? new CalendarDateTime(day.year, day.month, day.day, 23, 59, 59, 999) : new CalendarDateTime(day.year, day.month, day.day);
  const z = parseIsoZoned(iso, zone);
  return z ? toCalendarDateTime(z) : null;
}

function DateInputInner({
  value, defaultValue, onChange, minValue, maxValue, isDateUnavailable, firstDayOfWeek, granularity = 'day', timeZone,
  disambiguation = 'compatible', hourCycle,
  calendar = true, name, form, required: requiredProp, disabled = false, readOnly = false, autoFocus,
  onBlur, className = '', ...aria
}: Omit<DateInputProps, 'locale'>) {
  const field = useFieldIds();
  // `invalid` is on the field's ids from 0.3.0 (the caller's `Field error`); read defensively.
  const fieldInvalid = !!(field as { invalid?: boolean } | null)?.invalid;
  const required = requiredProp ?? field?.required ?? false;
  const { locale } = useLocale();
  const timed = granularity !== 'day';
  const zone = canonicalZoneId(timeZone || viewerZone());
  const noun = timed ? 'date and time' : 'date';

  // ISO in, wall value out (a day, or the wall date-time in `zone`), memoised
  // per string: React Aria resets its display whenever the value's identity changes.
  const memo = useRef<{ key: string; wall: Wall | null; later: boolean } | null>(null);
  const read = (iso: string | undefined) => {
    const key = `${iso ?? ''}|${zone}|${timed}`;
    if (memo.current?.key === key) return memo.current;
    let wall: Wall | null = null;
    let later = false;
    if (timed) {
      const z = parseIsoZoned(iso, zone);
      if (z) {
        wall = toCalendarDateTime(z);
        const placed = placeWallTime(wall, zone, 'compatible');
        later = !!placed.overlap && placed.overlap.later.offset === z.offset;
      }
    } else wall = parseIsoDate(iso);
    memo.current = { key, wall, later };
    return memo.current;
  };
  const controlled = value !== undefined;
  const parsed = read(value);

  // The second of two wall times in a fall-back overlap, when the person (or the value) chose it.
  const [preferLater, setPreferLater] = useState(parsed.later);
  const [dst, setDst] = useState<Dst | null>(null);
  /** The ISO a wall value emits, and the clock change it met. */
  const place = (wall: Wall | null, later = preferLater): { iso: string; dst: Dst | null; rejected: boolean } => {
    if (!wall) return { iso: '', dst: null, rejected: false };
    if (!timed) return { iso: toIsoDate(wall), dst: null, rejected: false };
    const w = wall as CalendarDateTime;
    const p = placeWallTime(w, zone, later && disambiguation !== 'reject' ? 'later' : disambiguation);
    // A refused gap still says where the time would have moved, so the sentence can name it.
    const moved = p.gap ? (p.value ?? placeWallTime(w, zone, 'compatible').value) : null;
    const d: Dst | null = p.gap && moved ? { kind: 'gap', wall: w, to: toCalendarDateTime(moved) }
      : p.overlap ? { kind: 'overlap', wall: w, earlier: toIsoZoned(p.overlap.earlier), later: toIsoZoned(p.overlap.later) } : null;
    return { iso: toIsoZoned(p.value), dst: d, rejected: !p.value };
  };

  // A controlled field whose value stops being whole ("12 / 31 / 202" while the
  // year is retyped) tells the caller '' but keeps showing what was typed:
  // React Aria shows the value prop, so while the prop is that '' (or the
  // caller ignored the change), React Aria is handed the value it proposed.
  const [held, setHeld] = useState<{ date: Wall | null; from: string | undefined } | null>(null);
  const holding = controlled && held && (value === '' || value === held.from) ? held : null;
  if (held && !holding && controlled) setHeld(null);
  // A gap moves the time (02:30 → 03:30); while focus is in the field it keeps showing what was typed, and moves on blur.
  const [typedGap, setTypedGap] = useState<{ iso: string; wall: Wall } | null>(null);
  const ariaValue = holding ? holding.date : typedGap && value === typedGap.iso ? typedGap.wall : parsed.wall;
  const last = useRef(value ?? defaultValue ?? '');
  if (controlled) last.current = value;
  const emit = (iso: string) => {
    if (iso === last.current) return;
    last.current = iso;
    onChange?.(iso);
  };
  /** The value is not whole: hold what React Aria shows and tell the caller ''. */
  const hold = (date: Wall | null) => {
    if (controlled && (!held || held.date !== date)) setHeld({ date, from: held?.from ?? value });
    emit('');
  };

  // Read once, outside the value's memo (a second key there would make a new value object every render).
  const [initial] = useState(() => (timed ? (() => { const z = parseIsoZoned(defaultValue, zone); return z ? toCalendarDateTime(z) : null; })() : parseIsoDate(defaultValue)));
  const min = useMemo<Wall | null>(() => (timed ? wallBound(minValue, zone, false) : parseIsoDate(minValue)), [minValue, zone, timed]);
  const max = useMemo<Wall | null>(() => (timed ? wallBound(maxValue, zone, true) : parseIsoDate(maxValue)), [maxValue, zone, timed]);
  const unavailable = useMemo(() => adaptUnavailable(isDateUnavailable), [isDateUnavailable]);
  const [rejected, setRejected] = useState(false);

  const commit = (d: Wall, later = preferLater) => {
    const out = place(d, later);
    // A gap's note stays while the field shows the time it was moved to.
    setDst((prev) => (out.dst ?? (prev?.kind === 'gap' && 'hour' in d && prev.to.compare(d as CalendarDateTime) === 0 ? prev : null)));
    setRejected(out.rejected);
    if (out.dst?.kind !== 'overlap' && preferLater) setPreferLater(false);
    setTypedGap(out.dst?.kind === 'gap' && !out.rejected ? { iso: out.iso, wall: d } : null);
    emit(out.iso);
  };

  // A value that arrives at a repeated time (the overlap) says so from the start, with its toggle.
  useEffect(() => {
    const z = timed ? parseIsoZoned(controlled ? value : defaultValue, zone) : null;
    if (!z) return;
    const out = place(toCalendarDateTime(z), false);
    if (out.dst?.kind !== 'overlap') return;
    setDst(out.dst);
    setPreferLater(out.dst.later === toIsoZoned(z));
    // Only for a value from outside, keyed by it; typing sets the note itself.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value ?? '', timed, zone]);

  const state = useDateFieldState({
    locale,
    createCalendar: gregorian,
    ...(controlled ? { value: ariaValue } : { defaultValue: initial }),
    // A year under 1000 is a year still being typed: the caller hears '' until it is whole.
    onChange: (d) => {
      if (d && d.year < 1000) hold(d as Wall);
      else if (!d) { if (held) setHeld(null); setDst(null); setRejected(false); emit(''); }
      else { if (held) setHeld(null); commit(d as Wall); }
    },
    minValue: min,
    maxValue: max,
    isDateUnavailable: unavailable,
    granularity,
    hourCycle,
    isDisabled: disabled,
    isReadOnly: readOnly,
    isRequired: required,
    validationBehavior: 'aria',
  });

  const [focused, setFocused] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [open, setOpen] = useState(false);
  const formatter = useDateFormatter(timed ? { dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC' } : { dateStyle: 'medium', timeZone: 'UTC' });
  const dayFormatter = useDateFormatter({ dateStyle: 'medium', timeZone: 'UTC' });
  const timeFormatter = useDateFormatter({ timeStyle: 'short', timeZone: 'UTC', hourCycle: hourCycle === 24 ? 'h23' : hourCycle === 12 ? 'h12' : undefined });
  const format = useCallback((d: Wall) => ('hour' in d ? formatter : dayFormatter).format(d.toDate('UTC')), [formatter, dayFormatter]);
  const base = dateValidity(state, { required, min, max, unavailable, focused: focused || open, submitted, format, noun });
  const whole = isWhole(state);
  const wall = whole ? (state.value as Wall) : null;
  const wholeIso = wall ? place(wall).iso : '';
  const dayIso = wall ? toIsoDate(wall) : '';
  const dstText = dst && wall && timed
    ? dst.kind === 'gap'
      ? `${timeFormatter.format(dst.wall.toDate('UTC'))} does not exist on ${dayFormatter.format(dst.wall.toDate('UTC'))} in ${zone}; ${rejected ? 'pick another time' : `set to ${timeFormatter.format(dst.to.toDate('UTC'))}`}`
      : `${timeFormatter.format(dst.wall.toDate('UTC'))} happens twice on ${dayFormatter.format(dst.wall.toDate('UTC'))} in ${zone}${rejected ? '; pick another time' : ''}`
    : '';
  const validity: DateValidity = !base.message && rejected && dstText ? { message: dstText, shown: true } : base;
  // React Aria does not call onChange for a partial value; the caller hears ''
  // so it never holds a value the field no longer shows.
  useEffect(() => {
    if (!whole && !isEmpty(state) && last.current !== '') hold(ariaValue);
  });
  const invalid = fieldInvalid || validity.shown;
  const msgId = useId();
  const zoneId = `${msgId}-zone`;
  const noteId = `${msgId}-note`;
  // The caller's own `Field error` wins: one sentence under the field, not two.
  const showOwn = validity.shown && !fieldInvalid;
  const showNote = !!dstText && !rejected;

  const groupRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const describedBy = [field?.describedBy, aria['aria-describedby'], timed ? zoneId : undefined, showOwn ? msgId : undefined, showNote ? noteId : undefined].filter(Boolean).join(' ') || undefined;
  const labelledBy = aria['aria-labelledby'] ?? field?.labelId;
  const { fieldProps } = useDateField({
    'aria-label': labelledBy ? undefined : aria['aria-label'],
    'aria-labelledby': labelledBy,
    'aria-describedby': describedBy,
    isDisabled: disabled,
    isReadOnly: readOnly,
    isRequired: required,
    autoFocus,
    validationBehavior: 'aria',
    // `form.reset()` puts the first value back (React Aria's form reset reads this input's form).
    inputRef,
  }, state, groupRef);

  // What blocks the form: the hidden input carries the sentence as its custom validity.
  useLayoutEffect(() => {
    inputRef.current?.setCustomValidity(validity.message);
  });
  // A reset clears the refused-submit state with the value.
  useEffect(() => {
    const f = inputRef.current?.form;
    if (!f) return undefined;
    const reset = () => { setSubmitted(false); setDst(null); setRejected(false); };
    f.addEventListener('reset', reset);
    return () => f.removeEventListener('reset', reset);
  }, []);
  // The `Field` label is a `<label for>` and the field is a group of segments: a press on the label focuses the first one.
  useEffect(() => {
    const label = field?.labelId ? document.getElementById(field.labelId) : null;
    if (!label) return undefined;
    const go = () => { if (!disabled) groupRef.current?.querySelector<HTMLElement>('[role="spinbutton"], [role="textbox"]')?.focus(); };
    label.addEventListener('click', go);
    return () => label.removeEventListener('click', go);
  }, [field?.labelId, disabled]);

  const owns = (to: Element | null) => !!to && (wrapRef.current?.contains(to) || !!to.closest?.(`[data-date-owner="${msgId}"]`));
  const onFocusIn = () => setFocused(true);
  const onFocusOut = (e: FocusEvent) => {
    if (owns(e.relatedTarget as Element | null)) return;
    setFocused(false);
    // The field now shows the time a gap moved it to (uncontrolled: set it; controlled: the value prop already is).
    if (typedGap) {
      const to = dst?.kind === 'gap' ? dst.to : null;
      setTypedGap(null);
      if (!controlled && to) state.setValue(to);
    }
    onBlur?.();
  };
  const onKeyDownCapture = (e: KeyboardEvent) => {
    if (calendar && !disabled && !readOnly && e.altKey && e.key === 'ArrowDown') {
      e.preventDefault();
      e.stopPropagation();
      setOpen(true);
    }
  };

  const pick = (iso: string, close: () => void) => {
    const d = parseIsoDate(iso);
    if (!d) { close(); return; }
    if (!timed) { state.setValue(d); close(); return; }
    close();
    // With a time: the day changes and the time stays; an empty time is typed next.
    if (wall) state.setValue((wall as CalendarDateTime).set({ year: d.year, month: d.month, day: d.day }));
    // React Aria's setSegment reads the value of the render it was made in, so
    // the three date parts go in one per render (the effect below).
    else setPendingDay([['year', d.year], ['month', d.month], ['day', d.day]]);
  };
  const [pendingDay, setPendingDay] = useState<Array<['year' | 'month' | 'day', number]>>([]);
  useEffect(() => {
    if (!pendingDay.length) return;
    const [[part, n], ...rest] = pendingDay;
    state.setSegment(part, n);
    setPendingDay(rest);
    if (!rest.length) setTimeout(() => groupRef.current?.querySelector<HTMLElement>('[data-segment="hour"]')?.focus(), 0);
  }, [pendingDay, state]);

  // The zone named after the segments: its short name at the value (else now).
  const at = (timed && parseIsoZoned(wholeIso, zone)?.toDate()) || new Date();
  const shortZone = timed ? zoneName(locale, zone, at) : '';
  const other = dst?.kind === 'overlap' ? parseIsoZoned(preferLater ? dst.earlier : dst.later, zone) : null;

  return (
    <div ref={wrapRef} className={`s-date ${className}`.trim()} onFocus={onFocusIn} onBlur={onFocusOut}>
      {/* The chrome holds the segments and the button; the group (React Aria's focus scope) is the segments only, so a full year does not jump focus onto the button. */}
      <div
        className="s-date-field"
        data-invalid={invalid || undefined}
        data-disabled={disabled || undefined}
        data-readonly={readOnly || undefined}
        onKeyDownCapture={onKeyDownCapture}
      >
        <div {...fieldProps} ref={groupRef} className="s-date-segments">
          {state.segments.map((segment, i) => <Segment key={i} segment={segment} state={state} invalid={invalid} />)}
        </div>
        {timed && (
          <span className="s-date-zone" title={zone}>
            <span aria-hidden>{shortZone}</span>
            <span id={zoneId} hidden>{`Time zone ${zone}, ${shortZone}`}</span>
          </span>
        )}
        {calendar && (
          <Popover
            open={open}
            onOpenChange={setOpen}
            title="Choose date"
            align="end"
            panelClassName="s-date-popover"
            trigger={(t) => (
              <button
                ref={t.ref}
                id={t.id}
                type="button"
                className="s-date-button"
                aria-label="Choose date"
                aria-haspopup={t['aria-haspopup']}
                aria-expanded={t['aria-expanded']}
                aria-controls={t['aria-controls']}
                disabled={disabled || readOnly}
                onClick={t.onClick}
              >
                <CalendarDays aria-hidden className="s-date-icon" />
              </button>
            )}
          >
            {(close) => (
              <div data-date-owner={msgId}>
                <Calendar
                  aria-label="Choose date"
                  value={dayIso}
                  onChange={(iso) => pick(iso, close)}
                  minValue={min ? toIsoDate(min) : undefined}
                  maxValue={max ? toIsoDate(max) : undefined}
                  isDateUnavailable={isDateUnavailable}
                  firstDayOfWeek={firstDayOfWeek}
                  timeZone={timed ? zone : undefined}
                  autoFocus
                />
              </div>
            )}
          </Popover>
        )}
      </div>
      <input
        ref={inputRef}
        type="text"
        hidden
        name={name}
        form={form}
        value={rejected ? '' : wholeIso}
        required={required}
        disabled={disabled}
        onChange={() => {}}
        onInvalid={() => setSubmitted(true)}
      />
      {showOwn && <p id={msgId} className="s-date-msg" role="alert">{validity.message}</p>}
      {showNote && (
        <p id={noteId} className="s-date-note" role="status">
          {dstText}.
          {other && wall && (
            <>
              {' '}
              <button
                type="button"
                className="s-date-link"
                onClick={() => { const next = !preferLater; setPreferLater(next); commit(wall, next); }}
              >
                {`Use the ${preferLater ? 'first' : 'second'} (${zoneName(locale, zone, other.toDate())})`}
              </button>
            </>
          )}
        </p>
      )}
    </div>
  );
}
