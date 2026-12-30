/**
 * `LabelChip`: a label a person put on something (a task's "Bug", a board's
 * "Q4"): a coloured dot and the name on a quiet chip.
 *
 *   <LabelChip name="Bug" color="red" />
 *   <LabelChips labels={task.labels} max={3} />
 *
 * One of nine named colours, so a label keeps its colour wherever it is drawn
 * and in both themes. The colour is the person's choice, not a state: a state
 * is `StatusTag`, a kind is `TypeTag`. The name always carries the meaning, so
 * the dot is hidden from assistive technology.
 *
 * `LabelChips` draws a row of them and folds the rest into "+N", which
 * names the folded labels on hover and to assistive technology ("2 more: …").
 *
 * The styles are plain CSS (`LabelChip.css`, classes `strata-label-chip*`).
 */
/** The nine label colours, in the order a picker shows them. */
export const LABEL_COLORS = ['gray', 'red', 'orange', 'yellow', 'green', 'teal', 'blue', 'purple', 'pink'] as const;
export type LabelColor = (typeof LABEL_COLORS)[number];

/** A stored colour to one of the nine: `grey` reads as `gray`; anything unknown is `gray`. */
export function labelColor(value: string | null | undefined): LabelColor {
  const v = (value ?? '').trim().toLowerCase();
  if (v === 'grey') return 'gray';
  return (LABEL_COLORS as readonly string[]).includes(v) ? (v as LabelColor) : 'gray';
}

export interface LabelChipProps {
  /** The label's name, as the person wrote it. */
  name: string;
  /** One of the nine colours (`LABEL_COLORS`). A stored value is read with `labelColor`. Default `gray`. */
  color?: LabelColor | string;
  className?: string;
}

export function LabelChip({ name, color, className = '' }: LabelChipProps) {
  return (
    <span className={`strata-label-chip ${className}`.trim()} data-color={labelColor(color)} title={name}>
      <span className="strata-label-chip__dot" aria-hidden />
      <span className="strata-label-chip__name">{name}</span>
    </span>
  );
}

export interface LabelChipsProps {
  /** The labels, in the order to draw them. `id` keys each one (its name when absent). */
  labels: readonly { id?: string; name: string; color?: LabelColor | string }[];
  /** How many to draw before "+N". Default 3. */
  max?: number;
  className?: string;
}

export function LabelChips({ labels, max = 3, className = '' }: LabelChipsProps) {
  if (!labels.length) return null;
  const shown = labels.slice(0, Math.max(0, max));
  const rest = labels.slice(shown.length);
  const restNames = rest.map((l) => l.name).join(', ');
  return (
    <span className={`strata-label-chips ${className}`.trim()}>
      {shown.map((l) => <LabelChip key={l.id ?? l.name} name={l.name} color={l.color} />)}
      {rest.length > 0 && (
        <span className="strata-label-chips__more" title={restNames}>
          <span aria-hidden>{`+${rest.length}`}</span>
          <span className="strata-label-chips__hidden">{`${rest.length} more: ${restNames}`}</span>
        </span>
      )}
    </span>
  );
}
