/**
 * `NumberInput`: a number typed or stepped, in the reader's own notation.
 *
 *   <NumberInput aria-label="Replicas" value={n} onChange={setN} min={1} max={20} />
 *   <NumberInput value={ttl} onChange={setTtl} unit="duration" min={60} max={604800} step={3600} />   seconds; "7d", typed "90m"
 *   <NumberInput value={size} onChange={setSize} unit="bytes" min={0} />                             bytes; "1.5 GiB", typed "512Mi"
 *   <NumberInput value={pct} onChange={setPct} unit="percent" min={0} max={100} />                   "50%"
 *   <NumberInput value={cap} onChange={setCap} currency="USD" step={0.01} />                         "$1,250.00"
 *   <NumberInput value={cores} onChange={setCores} unit="cores" />                                   a word after the number
 *
 * It is a WAI-ARIA spinbutton: ↑ ↓ step, Page Up and Page Down take a large
 * step, Home and End go to the minimum and maximum. The − and + buttons are
 * for the pointer and are not Tab stops. The mouse wheel never changes it.
 *
 * What is typed is read in the reader's locale (`@internationalized/number`)
 * and committed on Enter or when focus leaves. `commit="snap"` (default)
 * brings a value back inside `min`/`max` and onto the step; `commit="validate"`
 * keeps it and says what is wrong ("At most 7d"). Text that is not a number is
 * kept, marked invalid, and nothing is committed. Empty is `null`.
 *
 * With `name` it posts its canonical value (seconds, bytes) through a hidden
 * input, and a form reset brings back the value it started with.
 *
 * Inside a `Field` it takes the field's label, help and required state.
 * The styles are plain CSS (`NumberInput.css`, classes `strata-number*`).
 */
import { NumberFormatter, NumberParser } from '@internationalized/number';
import { useEffect, useId, useMemo, useRef, useState, type ChangeEvent, type FocusEvent, type KeyboardEvent } from 'react';
import { Button } from './Button';
import { useFieldIds } from './Field';

export type NumberUnit = 'duration' | 'bytes' | 'percent' | (string & {});

export interface NumberInputProps {
  /** The value in its canonical unit (seconds for `duration`, bytes for `bytes`), or `null` when empty. */
  value: number | null;
  /** Called with the committed value: on a step, and on Enter or blur after typing. */
  onChange: (value: number | null) => void;
  /** The smallest value allowed. */
  min?: number;
  /** The largest value allowed. */
  max?: number;
  /** One step (↑ ↓, − +), in the canonical unit. Default 1. */
  step?: number;
  /** One large step (Page Up, Page Down). Default ten steps. */
  largeStep?: number;
  /**
   * `duration`: seconds, written "1h 30m". `bytes`: bytes, written "1.5 GiB"
   * (K M G T are powers of 1000, Ki Mi Gi Ti of 1024). `percent`: 0–100,
   * written "50%". Any other word is drawn after the number ("cores") and read
   * with it.
   */
  unit?: NumberUnit;
  /** An ISO 4217 currency ("USD"): the value is written and read as money. */
  currency?: string;
  /** Digits after the point. Default: as many as `step` has (none for a whole step). */
  decimals?: number;
  /** A BCP 47 locale for the digits and separators. Default: the reader's. */
  locale?: string;
  /** `snap` (default): bring a typed value inside the range and onto the step. `validate`: keep it and say what is wrong. */
  commit?: 'snap' | 'validate';
  /** Show the − and + buttons. Default `true`. */
  stepper?: boolean;
  /** Posts the canonical value under this name in a form. */
  name?: string;
  /** The input's id; a surrounding Field supplies one. */
  id?: string;
  /** Off: no typing or steps, and skipped by Tab. */
  disabled?: boolean;
  /** Shown and focusable, but not editable; the steppers are off. */
  readOnly?: boolean;
  /** A form can't submit it empty. */
  required?: boolean;
  /** A hint shown while empty; not a label. */
  placeholder?: string;
  /** Its name when no visible label names it. */
  'aria-label'?: string;
  /** The id of the element that names it. */
  'aria-labelledby'?: string;
  /** The ids of the elements that describe it (hint, error). */
  'aria-describedby'?: string;
  /** Marks it invalid from outside (a server error). */
  invalid?: boolean;
  className?: string;
}

/* ---- Durations: seconds ⇄ "1h 30m" ---- */

const DURATION: [suffix: string, seconds: number, one: string, many: string][] = [
  ['d', 86_400, 'day', 'days'], ['h', 3600, 'hour', 'hours'], ['m', 60, 'minute', 'minutes'], ['s', 1, 'second', 'seconds'],
];

/** Seconds as "1h 30m", "7d", "45s" (two units at most). */
export function formatDuration(seconds: number): string {
  if (seconds === 0) return '0s';
  const sign = seconds < 0 ? '-' : '';
  let rest = Math.abs(Math.round(seconds));
  const out: string[] = [];
  for (const [suffix, size] of DURATION) {
    const n = Math.floor(rest / size);
    if (n) { out.push(`${n}${suffix}`); rest -= n * size; }
    if (out.length === 2) break;
  }
  return sign + out.join(' ');
}

function durationWords(seconds: number): string {
  if (seconds === 0) return '0 seconds';
  let rest = Math.abs(Math.round(seconds));
  const out: string[] = [];
  for (const [, size, one, many] of DURATION) {
    const n = Math.floor(rest / size);
    if (n) { out.push(`${n} ${n === 1 ? one : many}`); rest -= n * size; }
    if (out.length === 2) break;
  }
  return (seconds < 0 ? 'minus ' : '') + out.join(' ');
}

/** "1h 30m", "90m", "1.5h", "2d 4h" or a bare number of seconds → seconds; NaN when it is not a duration. */
export function parseDuration(text: string, parse: (s: string) => number): number {
  const t = text.trim().toLowerCase();
  if (!t) return NaN;
  const bare = parse(t);
  if (!Number.isNaN(bare)) return bare;
  const re = /([-+]?[\d.,٠-٩]+)\s*(d|days?|h|hrs?|hours?|m|mins?|minutes?|s|secs?|seconds?)\b/gy;
  let total = 0;
  let any = false;
  let at = 0;
  const s = t.replace(/\s+/g, ' ');
  re.lastIndex = 0;
  while (at < s.length) {
    while (s[at] === ' ') at += 1;
    if (at >= s.length) break;
    re.lastIndex = at;
    const m = re.exec(s);
    if (!m) return NaN;
    const n = parse(m[1]);
    if (Number.isNaN(n)) return NaN;
    const size = DURATION.find(([suffix]) => m[2][0] === suffix)![1];
    total += n * size;
    any = true;
    at = re.lastIndex;
  }
  return any ? total : NaN;
}

/* ---- Bytes: bytes ⇄ "1.5 GiB" ---- */

const IEC = ['B', 'KiB', 'MiB', 'GiB', 'TiB', 'PiB'];
const IEC_WORDS = ['bytes', 'kibibytes', 'mebibytes', 'gibibytes', 'tebibytes', 'pebibytes'];
const BYTE_SUFFIX: Record<string, number> = {
  b: 1, k: 1e3, kb: 1e3, m: 1e6, mb: 1e6, g: 1e9, gb: 1e9, t: 1e12, tb: 1e12, p: 1e15, pb: 1e15,
  ki: 1024, kib: 1024, mi: 1024 ** 2, mib: 1024 ** 2, gi: 1024 ** 3, gib: 1024 ** 3, ti: 1024 ** 4, tib: 1024 ** 4, pi: 1024 ** 5, pib: 1024 ** 5,
};

function bytesParts(bytes: number): [n: number, i: number] {
  let i = 0;
  let n = Math.abs(bytes);
  while (n >= 1024 && i < IEC.length - 1) { n /= 1024; i += 1; }
  return [Math.sign(bytes) * n, i];
}

/** "512Mi", "2 GB", "1.5GiB", or a bare number of bytes → bytes; NaN otherwise. */
export function parseBytes(text: string, parse: (s: string) => number): number {
  const m = /^\s*([-+]?[^a-z]+?)\s*([a-z]*)\s*$/i.exec(text);
  if (!m) return NaN;
  const n = parse(m[1]);
  if (Number.isNaN(n)) return NaN;
  if (!m[2]) return n;
  const size = BYTE_SUFFIX[m[2].toLowerCase()];
  return size ? Math.round(n * size) : NaN;
}

/* ---- The control ---- */

function decimalsOf(step: number): number {
  const s = String(step);
  const e = /e-(\d+)$/.exec(s);
  if (e) return Number(e[1]);
  const dot = s.indexOf('.');
  return dot < 0 ? 0 : s.length - dot - 1;
}

/** `value` brought inside `[min, max]` and onto the step counted from `min` (or 0). */
export function snapValue(value: number, o: { min?: number; max?: number; step?: number }): number {
  const step = o.step ?? 1;
  const base = o.min ?? 0;
  let v = step > 0 ? base + Math.round((value - base) / step) * step : value;
  const d = decimalsOf(step);
  v = Number(v.toFixed(Math.min(20, Math.max(d, decimalsOf(base)))));
  if (o.max !== undefined && v > o.max) v = o.max;
  if (o.min !== undefined && v < o.min) v = o.min;
  return v;
}

const viewerLocale = () => {
  try { return new Intl.NumberFormat().resolvedOptions().locale; } catch { return 'en-US'; }
};

interface Notation { text: (v: number) => string; words: (v: number) => string; parse: (s: string) => number }

function useNotation(unit: NumberUnit | undefined, currency: string | undefined, decimals: number, locale: string): Notation {
  return useMemo(() => {
    if (currency) {
      const o: Intl.NumberFormatOptions = { style: 'currency', currency, minimumFractionDigits: decimals, maximumFractionDigits: decimals };
      const f = new NumberFormatter(locale, o);
      const p = new NumberParser(locale, o);
      return { text: (v) => f.format(v), words: (v) => f.format(v), parse: (s) => p.parse(s) };
    }
    const plainF = new NumberFormatter(locale, { maximumFractionDigits: decimals });
    const plainP = new NumberParser(locale, { maximumFractionDigits: 20 });
    const parse = (s: string) => plainP.parse(s.trim());
    if (unit === 'percent') {
      const f = new NumberFormatter(locale, { style: 'percent', maximumFractionDigits: decimals });
      const p = new NumberParser(locale, { style: 'percent', maximumFractionDigits: 20 });
      // The parser reads "50" and "50%" alike as a ratio (0.5); the value is 0–100.
      const read = (s: string) => {
        const r = p.parse(s.trim());
        return Number.isNaN(r) ? r : Number((r * 100).toFixed(Math.max(decimals, 10)));
      };
      return { text: (v) => f.format(v / 100), words: (v) => f.format(v / 100), parse: read };
    }
    if (unit === 'duration') return { text: formatDuration, words: durationWords, parse: (s) => parseDuration(s, parse) };
    if (unit === 'bytes') {
      const f1 = new NumberFormatter(locale, { maximumFractionDigits: 1 });
      return {
        text: (v) => { const [n, i] = bytesParts(v); return `${f1.format(n)} ${IEC[i]}`; },
        words: (v) => { const [n, i] = bytesParts(v); return `${f1.format(n)} ${n === 1 && i === 0 ? 'byte' : IEC_WORDS[i]}`; },
        parse: (s) => parseBytes(s, parse),
      };
    }
    const word = unit ? ` ${unit}` : '';
    return { text: (v) => plainF.format(v), words: (v) => plainF.format(v) + word, parse };
  }, [unit, currency, decimals, locale]);
}

const MAX_SAFE = Number.MAX_SAFE_INTEGER;

export function NumberInput({
  value, onChange, min, max, step = 1, largeStep, unit, currency, decimals: decimalsProp, locale: localeProp,
  commit = 'snap', stepper = true, name, id, disabled = false, readOnly = false, required, placeholder,
  'aria-label': ariaLabel, 'aria-labelledby': labelledBy, 'aria-describedby': describedByProp, invalid: invalidProp = false, className = '',
}: NumberInputProps) {
  const field = useFieldIds();
  const locale = useMemo(() => localeProp ?? viewerLocale(), [localeProp]);
  const decimals = decimalsProp ?? (currency ? 2 : decimalsOf(step));
  const n = useNotation(unit, currency, decimals, locale);
  const big = largeStep ?? step * 10;
  const messageId = useId();
  const ownId = useId();
  const inputId = id ?? field?.controlId ?? ownId;

  // What is in the box. It follows `value` while the box is not being edited.
  const [draft, setDraft] = useState<string | null>(null);
  const shown = draft ?? (value === null || Number.isNaN(value) ? '' : n.text(value));

  // A form reset brings back the value the control started with.
  const initial = useRef(value);
  const box = useRef<HTMLInputElement>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  useEffect(() => {
    const form = box.current?.form;
    if (!form) return undefined;
    const reset = () => { setDraft(null); onChangeRef.current(initial.current); };
    form.addEventListener('reset', reset);
    return () => form.removeEventListener('reset', reset);
  }, []);

  const typed = draft === null ? value : (draft.trim() === '' ? null : n.parse(draft));
  const unreadable = draft !== null && typed !== null && (Number.isNaN(typed as number) || Math.abs(typed as number) > MAX_SAFE);
  const range = value !== null && !Number.isNaN(value)
    ? (max !== undefined && value > max ? `At most ${n.text(max)}` : min !== undefined && value < min ? `At least ${n.text(min)}` : null)
    : null;
  const message = unreadable ? (unit === 'duration' ? 'Enter a duration, such as 90m or 1h 30m' : unit === 'bytes' ? 'Enter a size, such as 512 MiB' : 'Enter a number') : range;
  const invalid = invalidProp || !!field?.invalid || !!message;

  function emit(next: number | null) {
    setDraft(null);
    if (next === value || (next !== null && value !== null && Object.is(next, value))) return;
    onChange(next);
  }

  function commitDraft() {
    if (draft === null) return;
    const t = draft.trim();
    if (t === '') { emit(null); return; }
    const v = n.parse(t);
    if (Number.isNaN(v) || Math.abs(v) > MAX_SAFE) return; // kept, marked invalid
    emit(commit === 'snap' ? snapValue(v, { min, max, step }) : v);
  }

  function stepBy(delta: number) {
    if (disabled || readOnly) return;
    const from = typed === null || Number.isNaN(typed) ? (delta > 0 ? (min ?? 0) - delta : (max ?? min ?? 0) - delta) : typed;
    const raw = from + delta;
    // A step lands on the grid, inside the range, even from an off-grid value.
    emit(snapValue(raw, { min, max, step }));
  }

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.nativeEvent.isComposing) return;
    const keys: Record<string, () => void> = {
      ArrowUp: () => stepBy(step),
      ArrowDown: () => stepBy(-step),
      PageUp: () => stepBy(big),
      PageDown: () => stepBy(-big),
      Home: () => { if (min !== undefined && !disabled && !readOnly) emit(min); },
      End: () => { if (max !== undefined && !disabled && !readOnly) emit(max); },
      Enter: () => commitDraft(),
    };
    const run = keys[e.key];
    if (!run) return;
    if ((e.key === 'Home' || e.key === 'End') && (e.key === 'Home' ? min : max) === undefined) return; // the caret moves
    if (e.key !== 'Enter') e.preventDefault();
    run();
  }

  const atMin = value !== null && min !== undefined && value <= min;
  const atMax = value !== null && max !== undefined && value >= max;
  const describedBy = [describedByProp, field?.describedBy, message ? messageId : undefined].filter(Boolean).join(' ') || undefined;
  const suffix = unit && unit !== 'duration' && unit !== 'bytes' && unit !== 'percent' && !currency ? unit : null;

  return (
    <span className={`strata-number ${className}`.trim()} data-invalid={invalid ? '' : undefined} data-disabled={disabled ? '' : undefined}>
      <span className="strata-number__box">
        {stepper && (
          <Button
            variant="ghost" size="icon-sm" aria-label="Decrease" tabIndex={-1}
            className="strata-number__step" disabled={disabled || readOnly || atMin}
            onClick={() => { stepBy(-step); box.current?.focus(); }}
          >
            <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" focusable="false"><path d="M3.5 8h9" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /></svg>
          </Button>
        )}
        <input
          ref={box}
          id={inputId}
          type="text"
          role="spinbutton"
          inputMode={decimals > 0 || currency ? 'decimal' : 'numeric'}
          autoComplete="off"
          spellCheck={false}
          className="strata-number__input"
          value={shown}
          placeholder={placeholder}
          disabled={disabled}
          readOnly={readOnly}
          aria-label={ariaLabel}
          aria-labelledby={labelledBy ?? (ariaLabel ? undefined : field ? field.labelId : undefined)}
          aria-describedby={describedBy}
          aria-required={required ?? field?.required ?? undefined}
          aria-invalid={invalid || undefined}
          aria-valuenow={value === null || Number.isNaN(value) ? undefined : value}
          aria-valuemin={min}
          aria-valuemax={max}
          aria-valuetext={value === null || Number.isNaN(value) ? 'Empty' : n.words(value)}
          onChange={(e: ChangeEvent<HTMLInputElement>) => setDraft(e.target.value)}
          onBlur={(_e: FocusEvent<HTMLInputElement>) => commitDraft()}
          onKeyDown={onKeyDown}
        />
        {suffix && <span className="strata-number__suffix" aria-hidden="true">{suffix}</span>}
        {stepper && (
          <Button
            variant="ghost" size="icon-sm" aria-label="Increase" tabIndex={-1}
            className="strata-number__step" disabled={disabled || readOnly || atMax}
            onClick={() => { stepBy(step); box.current?.focus(); }}
          >
            <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" focusable="false"><path d="M3.5 8h9M8 3.5v9" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /></svg>
          </Button>
        )}
      </span>
      {name && <input type="hidden" name={name} value={value === null || Number.isNaN(value) ? '' : String(value)} />}
      {message && <span id={messageId} className="strata-number__message">{message}</span>}
    </span>
  );
}
