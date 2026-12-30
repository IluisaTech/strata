/**
 * SegmentedControl. A small set of mutually exclusive views. Drawn with the kit's shapes, not only its tokens:
 *  - one line system (a `border`, not a `ring`), and one radius.
 *
 * A pill: the container is `rounded-full` and the selected segment a pill
 * inside it.
 *
 * The selected segment is filled with ink, the primary button's colour, on a
 * canvas-coloured track, so a choice reads as made at a glance.
 *
 * Keyboard, the APG radio group: the control is one Tab stop, on the selected
 * segment; ← → (and ↑ ↓) move to the previous or next segment and choose it,
 * Home and End jump to the first and last that can be chosen. Arrows skip a
 * disabled segment (its reason is in one line under the control).
 */
import { useId, useRef, type KeyboardEvent } from 'react';
import { useIndicator } from './motion';

export interface Segment<T extends string> {
  value: T;
  label: string;
  count?: number | string;
  /**
   * An option that exists but cannot be chosen now (GPUs per
   * node 1/2/4/8 where 8 is not on offer). It stays visible and
   * `aria-disabled`, the arrows skip it, and its reason is shown under the control.
   */
  disabled?: boolean;
  /** Why it cannot be chosen: "No node has 8 free GPUs". */
  disabledReason?: string;
}

/**
 * A choice of view, drawn as one control: one `border` (not a ring) and one
 * radius, `rounded-full`.
 */
export function SegmentedControl<T extends string>({
  value, onChange, segments, className = '', label, labelledBy,
}: {
  /** The selected segment's `value`. The control is always controlled. */
  value: T;
  /** Called with a segment's `value` when it is chosen (a click, or an arrow key). Not called for a disabled segment. */
  onChange: (v: T) => void;
  /**
   * The choices, in order. A disabled segment stays visible, the arrows skip
   * it, and its `disabledReason` is shown in one line under the control.
   */
  segments: Segment<T>[];
  className?: string;
  /**
   * The group's accessible name. Each segment is a radio and reports whether it
   * is the selected one with `aria-checked`.
   */
  label?: string;
  /** The id of a visible element that names the group, instead of `label`. */
  labelledBy?: string;
}) {
  const reasonId = useId();
  const groupRef = useRef<HTMLDivElement>(null);
  // The pill slides to the new segment (`useIndicator`, `motion.ts`): one measured element, the move curve.
  useIndicator(groupRef, '[data-segment-selected]', value, 'fill');
  // The one Tab stop: the selected segment, else the first.
  const stopAt = Math.max(0, segments.findIndex((s) => s.value === value));
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
    if (!step && e.key !== 'Home' && e.key !== 'End') return;
    const all = Array.from(groupRef.current?.querySelectorAll<HTMLButtonElement>('[data-segment]') ?? []);
    const at = all.indexOf(document.activeElement as HTMLButtonElement);
    if (at < 0 || !all.length) return;
    e.preventDefault();
    // Arrows skip a disabled segment, as the APG radio group skips a disabled radio.
    const open = (i: number) => !segments[i]?.disabled || segments[i]?.value === value;
    const order = e.key === 'Home' ? all.map((_, i) => i)
      : e.key === 'End' ? all.map((_, i) => all.length - 1 - i)
        : all.map((_, k) => (at + step * (k + 1) + all.length * all.length) % all.length);
    const to = order.find(open);
    if (to === undefined) return;
    all[to].focus();
    const s = segments[to];
    if (s && s.value !== value) onChange(s.value);
  };
  // A disabled option's reason is on screen, in one line under the control — never only a `title`
  // a touch reader cannot see. Options that share a reason share a clause
  // ("2, 4 and 8: L4 nodes hold 1 GPU at most").
  const reasons: { labels: string[]; reason: string }[] = [];
  for (const s of segments) {
    if (!s.disabled || s.value === value || !s.disabledReason) continue;
    const same = reasons.find((r) => r.reason === s.disabledReason);
    if (same) same.labels.push(s.label); else reasons.push({ labels: [s.label], reason: s.disabledReason });
  }
  // The track is sized to its segments: inside a column flex or a grid an
  // inline-flex box is stretched across the row, which would draw an empty
  // pill track to the right of the segments. A caller that sizes it (`w-…`,
  // `flex-…`, `grow`) keeps its own width.
  const fit = /(^|\s)(w-|min-w-|flex-1|flex-\[|grow)/.test(className) ? '' : 'w-fit max-w-full';
  const group = (
    <div
      ref={groupRef}
      role="radiogroup"
      aria-label={label}
      aria-labelledby={labelledBy}
      onKeyDown={onKeyDown}
      // One pill holding its segments: a group of actions is a single pill
      // container, never pills butted together. In a column too narrow for
      // every segment (a phone, 400% zoom) the segments wrap inside the pill
      // rather than run past its edge, where they could not be clicked.
      className={`inline-flex flex-wrap items-center gap-0.5 rounded-[1rem] border border-edge bg-canvas p-0.5 ${reasons.length ? '' : `${fit} ${className}`}`}
    >
      {segments.map((s, i) => {
        const active = s.value === value;
        const off = !!s.disabled && !active;
        return (
          <button
            key={s.value}
            type="button"
            role="radio"
            aria-checked={active}
            tabIndex={i === stopAt ? 0 : -1}
            data-segment
            aria-disabled={off || undefined}
            data-segment-off={off ? '' : undefined}
            data-segment-selected={active ? '' : undefined}
            aria-describedby={off && s.disabledReason ? reasonId : undefined}
            title={off ? s.disabledReason : undefined}
            onClick={() => { if (!off) onChange(s.value); }}
            // No strike-through: it reads as "removed", not "unavailable
            // here". Faint ink alone would match muted ink (faint must pass
            // AA) and read as live, so the off segment takes the kit's
            // disabled opacity.
            className={`inline-flex min-h-6 shrink-0 items-center gap-1.5 px-3 py-1 rounded-full text-xs transition-[color] ${
              active
                ? 'bg-action text-action-fg font-medium'
                : off
                  ? 'cursor-not-allowed text-ink-muted opacity-[0.45]'
                  : 'text-ink-muted hover:text-ink'
            }`}
          >
            <span>{s.label}</span>
            {s.count !== undefined && (
              <span className={`tabular-nums text-xs ${active ? 'opacity-75' : 'text-ink-muted'}`}>{s.count}</span>
            )}
          </button>
        );
      })}
    </div>
  );
  if (!reasons.length) return group;
  return (
    <div className={`inline-flex max-w-full flex-col items-start gap-1 ${fit} ${className}`}>
      {group}
      <p id={reasonId} data-segment-reasons className="text-xs text-ink-muted">
        {reasons.map((r, i) => (
          <span key={r.reason}>
            {i > 0 && ' · '}
            {joinLabels(r.labels)}: {r.reason}
          </span>
        ))}
      </p>
    </div>
  );
}

function joinLabels(labels: string[]): string {
  if (labels.length < 2) return labels[0] ?? '';
  return `${labels.slice(0, -1).join(', ')} and ${labels[labels.length - 1]}`;
}
