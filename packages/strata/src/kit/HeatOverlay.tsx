/**
 * HeatOverlay: where people clicked inside an element, drawn over that
 * element (a page section, a button, a screenshot of either).
 *
 * The element is cut into a grid; each cell's count is the opacity of one
 * chart hue, so the scale reads the same in both themes. A "Table" switch
 * shows the same counts as a table of regions, busiest first, which is also
 * how a screen reader reads it. Counts are never coloured by meaning.
 */
import { useId, useMemo, useState, type ReactNode } from 'react';
import { Button } from './Button';
import { formatNumber, type ValueFormat } from './charts/format';

export interface HeatOverlayProps {
  /** What the counts are ("Clicks on the pricing hero, last 14 days"). The figure's name. */
  label: string;
  /** Counts per cell, rows top to bottom, each row left to right. Rows may differ in length; missing cells count 0. */
  grid: number[][];
  /** The element the counts are drawn over. It sets the overlay's size. */
  children: ReactNode;
  /** The unit of a count, for the readout and the table. Defaults to plain numbers. */
  formatValue?: ValueFormat;
  /** Open on the table rather than the overlay. */
  defaultView?: 'overlay' | 'table';
  className?: string;
}

interface Cell { row: number; col: number; count: number }

/** Where a cell is, in words: "top left", "middle", "row 2, column 5" on a finer grid. */
export function regionName(row: number, col: number, rows: number, cols: number): string {
  const third = (i: number, n: number, words: [string, string, string]) => (n === 1 ? '' : n === 2 ? (i === 0 ? words[0] : words[2]) : n === 3 ? words[i] : '');
  if (rows <= 3 && cols <= 3) {
    const v = third(row, rows, ['top', 'middle', 'bottom']);
    const h = third(col, cols, ['left', 'centre', 'right']);
    const name = [v, h].filter(Boolean).join(' ');
    if (!name || name === 'middle centre') return 'Middle';
    return name.charAt(0).toUpperCase() + name.slice(1);
  }
  return `Row ${row + 1}, column ${col + 1}`;
}

/** A region name inside a sentence: "the middle", "the top left", "row 5, column 7". */
function regionPhrase(name: string): string {
  return name.startsWith('Row ') ? name.toLowerCase() : `the ${name.toLowerCase()}`;
}

export function HeatOverlay({ label, grid, children, formatValue = formatNumber, defaultView = 'overlay', className = '' }: HeatOverlayProps) {
  const [view, setView] = useState(defaultView);
  const captionId = useId();
  const rows = grid.length;
  const cols = Math.max(0, ...grid.map((r) => r.length));
  const cells = useMemo(() => grid.flatMap((r, row) => r.map((count, col): Cell => ({ row, col, count: Number.isFinite(count) && count > 0 ? count : 0 }))), [grid]);
  const total = cells.reduce((s, c) => s + c.count, 0);
  const max = Math.max(0, ...cells.map((c) => c.count));
  const ranked = useMemo(() => cells.filter((c) => c.count > 0).sort((a, b) => b.count - a.count || a.row - b.row || a.col - b.col), [cells]);
  const busiest = ranked[0];
  const sentence = total === 0
    ? `${label}: none yet.`
    : `${label}: ${formatValue(total)} in all; the busiest region is ${regionPhrase(regionName(busiest.row, busiest.col, rows, cols))}, with ${formatValue(busiest.count)}.`;
  const share = (n: number) => `${Math.round((n / Math.max(1, total)) * 100)}%`;

  return (
    <figure aria-labelledby={captionId} className={`min-w-0 ${className}`}>
      <div className="mb-2 flex items-baseline justify-between gap-3">
        <figcaption id={captionId} className="text-small text-ink">{label}</figcaption>
        <Button size="sm" variant="ghost" pressed={view === 'table'} onClick={() => setView(view === 'table' ? 'overlay' : 'table')}>
          Table
        </Button>
      </div>
      <p className="text-small text-ink-muted">{sentence}</p>
      {view === 'overlay' ? (
        <div className="relative mt-2 overflow-hidden rounded-md border border-edge">
          {children}
          {max > 0 && (
            <svg
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 h-full w-full"
              viewBox={`0 0 ${cols} ${rows}`}
              preserveAspectRatio="none"
              data-heat-overlay=""
            >
              {cells.filter((c) => c.count > 0).map((c) => (
                <rect
                  key={`${c.row}-${c.col}`}
                  x={c.col}
                  y={c.row}
                  width={1}
                  height={1}
                  style={{ fill: 'var(--chart-1)', opacity: 0.1 + 0.6 * (c.count / max) }}
                />
              ))}
            </svg>
          )}
        </div>
      ) : (
        <table className="mt-2 w-full text-small">
          <caption className="sr-only">{label}, by region</caption>
          <thead>
            <tr className="border-b border-edge text-left text-ink-muted">
              <th scope="col" className="h-8 pr-3 font-normal">Region</th>
              <th scope="col" className="h-8 pr-3 text-right font-normal">Count</th>
              <th scope="col" className="h-8 text-right font-normal">Share</th>
            </tr>
          </thead>
          <tbody>
            {ranked.length === 0 ? (
              <tr><td colSpan={3} className="h-8 text-ink-muted">None yet.</td></tr>
            ) : ranked.map((c) => (
              <tr key={`${c.row}-${c.col}`} className="border-b border-edge">
                <th scope="row" className="h-8 pr-3 text-left font-normal text-ink">{regionName(c.row, c.col, rows, cols)}</th>
                <td className="h-8 pr-3 text-right tabular-nums text-ink">{formatValue(c.count)}</td>
                <td className="h-8 text-right tabular-nums text-ink-muted">{share(c.count)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </figure>
  );
}
