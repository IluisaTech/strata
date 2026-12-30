/**
 * `Slider` and `SliderField`.
 *
 * A slider is good for sizing by feel — nodes, GPUs per node, a grant, a
 * cost — but alone it is a poor way to type an exact number. So the kit has
 * two pieces: `Slider`, the track and thumb, and `SliderField`, the one most
 * screens want — a label, the slider, and an editable number with − and +
 * beside it, all moving one value.
 *
 * Rules it keeps:
 *  - **The keyboard is the first input.** Arrow keys move one step, Page Up
 *    and Page Down a tenth of the range, Home and End the ends. The thumb is
 *    `role="slider"` with `aria-valuenow`, `aria-valuemin`, `aria-valuemax`
 *    and `aria-valuetext` in words ("8 GPUs per node"), not a bare number.
 *  - **Discrete steps** (`steps`, e.g. 1, 2, 4, 8 GPUs per node) are spaced
 *    evenly along the track and marked with their numbers, so the thumb never
 *    rests on a value the server would refuse.
 *  - **44 px to touch** on a phone: the thumb's hit area and the track's
 *    height are 44 px below 640 px; on a desktop the control is 24 px tall.
 *  - **One accent** for the filled part and the focus ring; no shadow, no
 *    gradient. No animation on the thumb, so a reduced-motion reader loses
 *    nothing and every change is immediate.
 *  - **Every slider is paired with a number** in `SliderField`; the number
 *    field may hold an empty value while typing and is clamped on commit
 *    (blur or Enter), so "clear, type 12" is never "112".
 */
import { useEffect, useId, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { Minus, Plus } from 'lucide-react';
import { Button } from './Button';
import { announce } from './announce';

/** The allowed value nearest `v`: one of `steps`, or a whole number in [min, max]. */
export function snapValue(v: number, min: number, max: number, steps?: number[]): number {
  if (!Number.isFinite(v)) return min;
  if (steps && steps.length) {
    let best = steps[0];
    for (const s of steps) if (Math.abs(s - v) < Math.abs(best - v)) best = s;
    return best;
  }
  return Math.min(max, Math.max(min, Math.round(v)));
}

/** Where `value` sits on the track, 0–1. */
function fractionOf(value: number, min: number, max: number, steps?: number[]): number {
  if (steps && steps.length > 1) {
    const i = steps.indexOf(snapValue(value, min, max, steps));
    return i / (steps.length - 1);
  }
  return max > min ? (Math.min(max, Math.max(min, value)) - min) / (max - min) : 0;
}

function valueAt(fraction: number, min: number, max: number, steps?: number[]): number {
  const f = Math.min(1, Math.max(0, fraction));
  if (steps && steps.length) return steps[Math.round(f * (steps.length - 1))];
  return snapValue(min + f * (max - min), min, max);
}

/** The next value for a key, or null when the key is not the slider's. */
export function sliderKey(key: string, value: number, min: number, max: number, steps?: number[]): number | null {
  if (steps && steps.length) {
    const i = Math.max(0, steps.indexOf(snapValue(value, min, max, steps)));
    const page = Math.max(1, Math.round(steps.length / 10));
    const at = (j: number) => steps[Math.min(steps.length - 1, Math.max(0, j))];
    switch (key) {
      case 'ArrowRight': case 'ArrowUp': return at(i + 1);
      case 'ArrowLeft': case 'ArrowDown': return at(i - 1);
      case 'PageUp': return at(i + page);
      case 'PageDown': return at(i - page);
      case 'Home': return steps[0];
      case 'End': return steps[steps.length - 1];
      default: return null;
    }
  }
  const page = Math.max(1, Math.round((max - min) / 10));
  const clamp = (n: number) => Math.min(max, Math.max(min, n));
  switch (key) {
    case 'ArrowRight': case 'ArrowUp': return clamp(value + 1);
    case 'ArrowLeft': case 'ArrowDown': return clamp(value - 1);
    case 'PageUp': return clamp(value + page);
    case 'PageDown': return clamp(value - page);
    case 'Home': return min;
    case 'End': return max;
    default: return null;
  }
}

export function Slider({
  value, onChange, min, max, steps, label, labelledBy, valueText, disabled = false, marks, className = '',
}: {
  /** The current value; snapped to `steps` when they are given. */
  value: number;
  /** Called with the next value as the thumb moves or a key steps it. */
  onChange: (next: number) => void;
  /** The low end of the track (ignored when `steps` is given). */
  min: number;
  /** The high end of the track (ignored when `steps` is given). */
  max: number;
  /** The only values allowed, ascending (1, 2, 4, 8). Spaced evenly on the track. */
  steps?: number[];
  /** The accessible name, when no visible label names it (`labelledBy`). */
  label?: string;
  /** The id of the visible label that names the slider. */
  labelledBy?: string;
  /** Words for assistive technology: "8 GPUs per node". Defaults to the number. */
  valueText?: (v: number) => string;
  /** Greys the track and stops input. Defaults to `false`. */
  disabled?: boolean;
  /** Numbers under the track: every step when `steps` is short (≤ 9), else the two ends. */
  marks?: boolean;
  className?: string;
}) {
  const track = useRef<HTMLDivElement>(null);
  const thumb = useRef<HTMLDivElement>(null);
  const lo = steps && steps.length ? steps[0] : min;
  const hi = steps && steps.length ? steps[steps.length - 1] : max;
  const shown = snapValue(value, lo, hi, steps);
  const pct = Math.round(fractionOf(shown, lo, hi, steps) * 10000) / 100;
  const set = (n: number) => { if (!disabled && n !== shown) onChange(n); };

  const fromPointer = (clientX: number) => {
    const r = track.current?.getBoundingClientRect();
    if (!r || r.width === 0) return;
    set(valueAt((clientX - r.left) / r.width, lo, hi, steps));
  };
  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (disabled || e.button !== 0) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    thumb.current?.focus();
    fromPointer(e.clientX);
  };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (disabled || !e.currentTarget.hasPointerCapture?.(e.pointerId)) return;
    fromPointer(e.clientX);
  };
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const next = sliderKey(e.key, shown, lo, hi, steps);
    if (next === null) return;
    e.preventDefault();
    set(next);
  };

  const markValues = !marks ? [] : steps && steps.length <= 9 ? steps : [lo, hi];
  return (
    <div className={`min-w-0 ${disabled ? 'opacity-50' : ''} ${className}`} data-slider>
      <div
        className={`relative flex h-11 items-center sm:h-6 touch-none select-none ${disabled ? 'cursor-not-allowed' : 'cursor-pointer'}`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
      >
        <div ref={track} className="relative h-1 w-full rounded-sm bg-fill-strong">
          <div className="absolute inset-y-0 left-0 rounded-sm bg-accent" style={{ width: `${pct}%` }} />
        </div>
        <div
          ref={thumb}
          role="slider"
          tabIndex={disabled ? -1 : 0}
          aria-label={labelledBy ? undefined : label}
          aria-labelledby={labelledBy}
          aria-valuemin={lo}
          aria-valuemax={hi}
          aria-valuenow={shown}
          aria-valuetext={valueText ? valueText(shown) : String(shown)}
          aria-disabled={disabled || undefined}
          aria-orientation="horizontal"
          onKeyDown={onKeyDown}
          className="group absolute top-1/2 flex h-11 w-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center sm:h-6 sm:w-6 focus:outline-none focus-visible:outline-none"
          style={{ left: `${pct}%` }}
        >
          <span
            aria-hidden
            className="block h-4 w-4 rounded-full border-2 border-accent bg-panel group-focus-visible:outline group-focus-visible:outline-2 group-focus-visible:outline-offset-2 group-focus-visible:outline-accent"
          />
        </div>
      </div>
      {markValues.length > 0 && (
        <div aria-hidden className="relative h-4 text-meta text-ink-faint tabular-nums">
          {markValues.map((m) => {
            const at = fractionOf(m, lo, hi, steps) * 100;
            const edge = at <= 0 ? 'translate-x-0' : at >= 100 ? '-translate-x-full' : '-translate-x-1/2';
            return (
              <span key={m} className={`absolute top-0 ${edge} ${m === shown ? 'text-ink' : ''}`} style={{ left: `${at}%` }}>{m}</span>
            );
          })}
        </div>
      )}
    </div>
  );
}

/**
 * A label, a slider and an editable number that move one value. The number's
 * − and + step through `steps` when given. `unit` words the value for the
 * slider's `aria-valuetext` ("8 GPUs per node").
 *
 * `variant="compact"` is the instrument-panel form: the label and the
 * worded value on one line, the track under them, no number box. Only inside
 * a panel that explores a what-if; a form that sets a real value keeps the field.
 */
export function SliderField({
  label, value, onChange, min, max, steps, unit, help, disabled = false, marks = true, variant = 'field', className = '',
}: {
  /** The visible label; it names both the slider and the number. */
  label: string;
  /** The current value; snapped to `steps` when they are given. */
  value: number;
  /** Called with the next value from the track, the number or − and +. */
  onChange: (next: number) => void;
  /** The low end of the range (ignored when `steps` is given). */
  min: number;
  /** The high end of the range (ignored when `steps` is given). */
  max: number;
  /** The only values allowed, ascending (1, 2, 4, 8); − and + step through them. */
  steps?: number[];
  /** The value in words, for the slider and the number: (8) => "8 GPUs per node". */
  unit?: (v: number) => string;
  /** One line under the field: a constraint or a consequence. */
  help?: string;
  /** Stops the track, the number and − and +. Defaults to `false`. */
  disabled?: boolean;
  /** Numbers under the track. Defaults to `true`. */
  marks?: boolean;
  /** `field` (label, track, number) or `compact` (label and worded value over the track, for a what-if panel). Defaults to `field`. */
  variant?: 'field' | 'compact';
  className?: string;
}) {
  const id = useId();
  const labelId = `${id}-label`;
  const helpId = help ? `${id}-help` : undefined;
  const lo = steps && steps.length ? steps[0] : min;
  const hi = steps && steps.length ? steps[steps.length - 1] : max;
  const shown = snapValue(value, lo, hi, steps);
  const [text, setText] = useState(String(shown));
  const editing = useRef(false);
  useEffect(() => { if (!editing.current) setText(String(shown)); }, [shown]);

  // A typed number the field does not allow is marked and said as it is typed, and the value it is
  // set to on commit is said, so 999 does not quietly become 8.
  const allowed = steps && steps.length ? `One of ${steps.join(', ')}` : `From ${lo} to ${hi}`;
  const typed = Number(text);
  const invalid = text.trim() !== '' && text !== String(shown)
    && !(Number.isInteger(typed) && typed >= lo && typed <= hi && (!steps || steps.includes(typed)));
  const errorId = `${id}-error`;
  const commit = () => {
    editing.current = false;
    const n = Number(text);
    const next = text.trim() === '' || !Number.isFinite(n) ? shown : snapValue(n, lo, hi, steps);
    setText(String(next));
    if (invalid) announce(`${label} set to ${unit ? unit(next) : next}. ${allowed}.`);
    if (next !== shown) onChange(next);
  };
  const step = (key: 'ArrowUp' | 'ArrowDown') => {
    const next = sliderKey(key, shown, lo, hi, steps);
    if (next !== null && next !== shown) onChange(next);
  };

  if (variant === 'compact') {
    return (
      <div className={`min-w-0 ${className}`} data-slider-field="compact">
        <div className="flex items-baseline justify-between gap-3">
          <span id={labelId} className="text-xs text-ink-muted">{label}</span>
          <span aria-hidden className="text-sm font-semibold tabular-nums text-ink">{unit ? unit(shown) : shown}</span>
        </div>
        <Slider value={shown} onChange={onChange} min={lo} max={hi} steps={steps} labelledBy={labelId}
          valueText={unit} disabled={disabled} />
        {help && <p id={helpId} className="text-xs text-ink-faint">{help}</p>}
      </div>
    );
  }
  return (
    <div className={`min-w-0 ${className}`} data-slider-field>
      <div className="flex items-center justify-between gap-3">
        <label id={labelId} htmlFor={`${id}-n`} className="text-xs font-medium text-ink">{label}</label>
        <div className="flex items-center gap-1">
          <Button size="icon-sm" variant="ghost" aria-label={`Fewer: ${label}`} disabled={disabled || shown <= lo}
            onClick={() => step('ArrowDown')} icon={<Minus className="h-3.5 w-3.5" />} className="max-sm:h-11 max-sm:w-11" />
          <input
            id={`${id}-n`}
            type="text"
            inputMode="numeric"
            aria-describedby={[invalid ? errorId : '', helpId ?? ''].filter(Boolean).join(' ') || undefined}
            aria-invalid={invalid || undefined}
            disabled={disabled}
            value={text}
            onFocus={() => { editing.current = true; }}
            onChange={(e) => {
              editing.current = true;
              setText(e.target.value);
              const n = Number(e.target.value);
              // Live while the typed number is already allowed; anything else waits for the commit.
              if (e.target.value.trim() !== '' && Number.isInteger(n) && n >= lo && n <= hi && (!steps || steps.includes(n))) onChange(n);
            }}
            onBlur={commit}
            onKeyDown={(e) => {
              if (e.key === 'Enter') { e.preventDefault(); commit(); }
              else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); editing.current = false; step(e.key); }
            }}
            className="h-8 w-14 rounded-md border border-edge-control bg-panel px-2 text-center text-sm text-ink tabular-nums disabled:bg-neutral-bg disabled:text-ink-faint max-sm:h-11"
          />
          <Button size="icon-sm" variant="ghost" aria-label={`More: ${label}`} disabled={disabled || shown >= hi}
            onClick={() => step('ArrowUp')} icon={<Plus className="h-3.5 w-3.5" />} className="max-sm:h-11 max-sm:w-11" />
        </div>
      </div>
      <Slider
        value={shown}
        onChange={onChange}
        min={lo}
        max={hi}
        steps={steps}
        labelledBy={labelId}
        valueText={unit}
        disabled={disabled}
        marks={marks}
        className="mt-1"
      />
      {invalid && <p id={errorId} className="mt-1 text-xs text-danger">{allowed}</p>}
      {help && <p id={helpId} className="mt-1 text-xs leading-relaxed text-ink-faint">{help}</p>}
    </div>
  );
}
