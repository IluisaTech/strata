/**
 * `TimeInput`: a wall-clock time (`'02:00'`), typed segment by segment: hour,
 * minute, (second), and AM/PM in 12-hour locales. React Aria's time field
 * model (`useTimeField`, `useTimeFieldState`). No popover: typing is faster
 * than a clock face.
 *
 * A wall-clock time has no zone. Pair it with `TimeZoneSelect` and say the
 * next occurrence in the viewer's zone with `nextOccurrence(time, zone)`.
 */
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type FocusEvent } from 'react';
import { useTimeField } from '@react-aria/datepicker';
import { I18nProvider, useDateFormatter, useLocale } from '@react-aria/i18n';
import { useTimeFieldState } from '@react-stately/datepicker';
import type { Time } from '@internationalized/date';
import { useFieldIds } from '../Field';
import { parseIsoTime, toIsoTime } from './iso';
import { Segment, isPartial, isWhole } from './segments';

export interface TimeInputProps {
  /** The time as `HH:mm` (`'02:00'`), or `HH:mm:ss` with `granularity="second"`; `''` for none. Controlled; pass `defaultValue` for an uncontrolled field. */
  value?: string;
  /** The first time of an uncontrolled field. Also what `form.reset()` puts back. */
  defaultValue?: string;
  /** Called with the time once every segment is filled, and with `''` when it is cleared or stops being whole. Never a partial time. */
  onChange?: (iso: string) => void;
  /** `minute` (default) or `second`; `hour` shows the hour only and reports `HH:00`. */
  granularity?: 'hour' | 'minute' | 'second';
  /** 12 or 24 hours. Defaults to the locale's. */
  hourCycle?: 12 | 24;
  /** The earliest time allowed (`'09:00'`). An earlier typed time is kept and marked invalid. */
  minValue?: string;
  /** The latest time allowed (`'17:30'`). */
  maxValue?: string;
  /** A BCP 47 locale for the segment order and the hour cycle. Defaults to the page's. */
  locale?: string;
  /** Submits the time under this name in a `<form>`. */
  name?: string;
  /** The id of a `<form>` the field belongs to when it is not inside it. */
  form?: string;
  /** The form refuses an empty field ("Enter a time"). Inside a `Field`, the field's `required` applies. */
  required?: boolean;
  /** Nothing can be typed. */
  disabled?: boolean;
  /** The time is shown and focusable but cannot change. */
  readOnly?: boolean;
  /** Focuses the first segment on mount. */
  autoFocus?: boolean;
  /** The field's name when it is not inside a `Field`. */
  'aria-label'?: string;
  /** The id of a visible label, when it is not inside a `Field`. */
  'aria-labelledby'?: string;
  /** Ids of more text that describes the field (the next-occurrence line). */
  'aria-describedby'?: string;
  /** Called when focus leaves the field. */
  onBlur?: () => void;
  /** Layout only, on the outer box. */
  className?: string;
}

/** A wall-clock time such as 02:00, typed by segment. Values are `HH:mm` strings. */
export function TimeInput({ locale, ...rest }: TimeInputProps) {
  return locale ? <I18nProvider locale={locale}><TimeInputInner {...rest} /></I18nProvider> : <TimeInputInner {...rest} />;
}

function TimeInputInner({
  value, defaultValue, onChange, granularity = 'minute', hourCycle, minValue, maxValue, name, form,
  required: requiredProp, disabled = false, readOnly = false, autoFocus, onBlur, className = '', ...aria
}: Omit<TimeInputProps, 'locale'>) {
  const field = useFieldIds();
  const fieldInvalid = !!(field as { invalid?: boolean } | null)?.invalid;
  const required = requiredProp ?? field?.required ?? false;
  const { locale } = useLocale();
  const seconds = granularity === 'second';
  const controlled = value !== undefined;
  const [initial] = useState(() => parseIsoTime(defaultValue));
  const min = useMemo(() => parseIsoTime(minValue), [minValue]);
  const max = useMemo(() => parseIsoTime(maxValue), [maxValue]);
  const last = useRef(value ?? defaultValue ?? '');
  const emit = (iso: string) => {
    if (iso === last.current) return;
    last.current = iso;
    onChange?.(iso);
  };

  // One object per string: React Aria resets its display when the value's identity changes.
  const memo = useRef<{ iso: string | undefined; t: Time | null } | null>(null);
  if (!memo.current || memo.current.iso !== value) memo.current = { iso: value, t: parseIsoTime(value) };
  if (controlled) last.current = value;
  const state = useTimeFieldState({
    locale,
    ...(controlled ? { value: memo.current.t } : { defaultValue: initial }),
    onChange: (t) => emit(t ? toIsoTime(t, seconds) : ''),
    minValue: min,
    maxValue: max,
    granularity,
    hourCycle,
    isDisabled: disabled,
    isReadOnly: readOnly,
    isRequired: required,
    validationBehavior: 'aria',
  });
  // React Aria does not call onChange for a partial time; the caller hears ''.
  useEffect(() => {
    if (isPartial(state) && last.current !== '') emit('');
  });

  const [focused, setFocused] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const fmt = useDateFormatter({ timeStyle: seconds ? 'medium' : 'short', timeZone: 'UTC', hourCycle: hourCycle === 24 ? 'h23' : hourCycle === 12 ? 'h12' : undefined });
  const say = (t: Time) => fmt.format(new Date(Date.UTC(2000, 0, 1, t.hour, t.minute, t.second)));
  const tv = isWhole(state) ? (state.timeValue as Time | null) : null;
  const message = isPartial(state) ? 'Enter a whole time'
    : !tv ? (required ? 'Enter a time' : '')
      : min && tv.compare(min) < 0 ? `Pick a time at or after ${say(min)}`
        : max && tv.compare(max) > 0 ? `Pick a time at or before ${say(max)}` : '';
  const shown = !!message && (isPartial(state) ? !focused || submitted : !tv ? submitted : true);
  const invalid = fieldInvalid || shown;
  const showOwn = shown && !fieldInvalid;
  const msgId = useId();

  const groupRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const labelledBy = aria['aria-labelledby'] ?? field?.labelId;
  const describedBy = [field?.describedBy, aria['aria-describedby'], showOwn ? msgId : undefined].filter(Boolean).join(' ') || undefined;
  const { fieldProps } = useTimeField({
    'aria-label': labelledBy ? undefined : aria['aria-label'],
    'aria-labelledby': labelledBy,
    'aria-describedby': describedBy,
    isDisabled: disabled,
    isReadOnly: readOnly,
    isRequired: required,
    autoFocus,
    validationBehavior: 'aria',
    inputRef,
  }, state, groupRef);

  useLayoutEffect(() => { inputRef.current?.setCustomValidity(message); });
  useEffect(() => {
    const f = inputRef.current?.form;
    if (!f) return undefined;
    const reset = () => setSubmitted(false);
    f.addEventListener('reset', reset);
    return () => f.removeEventListener('reset', reset);
  }, []);
  useEffect(() => {
    const label = field?.labelId ? document.getElementById(field.labelId) : null;
    if (!label) return undefined;
    const go = () => { if (!disabled) groupRef.current?.querySelector<HTMLElement>('[role="spinbutton"]')?.focus(); };
    label.addEventListener('click', go);
    return () => label.removeEventListener('click', go);
  }, [field?.labelId, disabled]);

  const onFocusOut = (e: FocusEvent) => {
    if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
    setFocused(false);
    onBlur?.();
  };

  return (
    <div className={`s-date s-date-time ${className}`.trim()} onFocus={() => setFocused(true)} onBlur={onFocusOut}>
      <div className="s-date-field" data-invalid={invalid || undefined} data-disabled={disabled || undefined} data-readonly={readOnly || undefined}>
        <div {...fieldProps} ref={groupRef} className="s-date-segments">
          {state.segments.map((segment, i) => <Segment key={i} segment={segment} state={state} invalid={invalid} />)}
        </div>
      </div>
      <input
        ref={inputRef}
        type="text"
        hidden
        name={name}
        form={form}
        value={tv ? toIsoTime(tv, seconds) : ''}
        required={required}
        disabled={disabled}
        onChange={() => {}}
        onInvalid={() => setSubmitted(true)}
      />
      {showOwn && <p id={msgId} className="s-date-msg" role="alert">{message}</p>}
    </div>
  );
}
