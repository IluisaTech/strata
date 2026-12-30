/**
 * `UnitStrip` — one row of units with a label and a status (a cluster's
 * nodes, a release ring, a device group).
 *
 * A compact `UnitGrid`: the label on the left, a cell per unit in the middle,
 * the status on the right. It follows the unit-grid colour rule (see `UnitGrid`):
 * a strip is a **solid** fill in the state's tone, a full-size cell is a tint;
 * `empty` is dashed and `other` hatched. On a phone the cells wrap under the
 * label.
 */
import type { ReactNode } from 'react';
import { BLANK_LOOK, HATCH, STRIP_FILL, resolveUnit, type Unit } from './UnitGrid';

export function UnitStrip({
  label, sub, units, status, words, max = 64, className = '',
}: {
  /** "Ring 2", "rack-07". */
  label: ReactNode;
  /** One muted line under the label: "us-east clusters". */
  sub?: ReactNode;
  units: Unit[];
  /** A `StatusTag` or a short line: "Installing", "Waits for ring 2". */
  status?: ReactNode;
  /** Better words than the state's: `{ running: 'Serving' }`. */
  words?: Partial<Record<string, string>>;
  /** Units beyond this are summed as "+N". */
  max?: number;
  className?: string;
}) {
  const resolved = units.map((u) => ({ u, r: resolveUnit(u.state) }));
  const counts = new Map<string, { word: string; n: number }>();
  for (const { r } of resolved) {
    const c = counts.get(r.key);
    if (c) c.n += 1;
    else counts.set(r.key, { word: words?.[r.key] ?? r.word, n: 1 });
  }
  const summary = [...counts.values()].map((c) => `${c.n} ${c.word.toLowerCase()}`).join(', ');
  const shown = resolved.slice(0, max);
  const more = resolved.length - shown.length;
  const name = typeof label === 'string' ? label : 'Units';

  return (
    <div
      data-unit-strip
      className={`grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5 sm:grid-cols-[minmax(5rem,0.8fr)_minmax(0,2fr)_auto] ${className}`}
    >
      <div className="min-w-0">
        <p className="truncate text-sm text-ink">{label}</p>
        {sub != null && <p className="truncate text-xs text-ink-muted">{sub}</p>}
      </div>
      <div
        role="img"
        aria-label={`${name}: ${summary || 'none'} of ${units.length}`}
        className="col-span-2 row-start-2 flex min-w-0 flex-wrap gap-0.5 sm:col-span-1 sm:row-start-1 sm:col-start-2"
      >
        {shown.map(({ u, r }) => (
          <span
            key={u.id}
            title={`${u.name ?? u.label ?? u.id}, ${(words?.[r.key] ?? r.word).toLowerCase()}`}
            className={`h-2.5 w-2.5 shrink-0 rounded-sm ${r.blank ? BLANK_LOOK[r.blank] : STRIP_FILL[r.tone]}`}
            style={r.blank === 'other' ? HATCH : undefined}
          />
        ))}
        {more > 0 && <span className="text-xs tabular-nums text-ink-muted">+{more}</span>}
      </div>
      {status != null && <div className="min-w-0 justify-self-end text-xs sm:col-start-3 sm:row-start-1">{status}</div>}
    </div>
  );
}
