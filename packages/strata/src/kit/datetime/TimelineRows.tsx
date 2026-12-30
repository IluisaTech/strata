/**
 * `TimelineRows`: a timeline (Gantt) of dated items — a name column, a bar
 * over a day grid for each item's start to end, today marked.
 *
 *   <TimelineRows label="Timeline" from="2026-11-23" days={56} today="2026-11-30"
 *     rows={tasks.map((t) => ({ id: t.id, label: t.title, start: t.start_date, end: t.due_date }))}
 *     onRowOpen={(row) => open(row.id)} />
 *
 *  - Dates are calendar dates (`YYYY-MM-DD`), never shifted by zone. A row
 *    with one date is a one-day bar; a row with none goes to `unscheduled`
 *    (the caller draws its own tray from `timelineLayout`); a row wholly
 *    outside the range is left out.
 *  - A bar that began before the range or runs past it has a cut edge on that
 *    side, and says so to a screen reader. A bar too short for its dates says
 *    them beside it.
 *  - The head is a week per column group, from `from`. `weekStartsOn` is not
 *    assumed: pass the `from` you want the weeks to start on.
 *  - Reading only: dates change where the item is edited (Linear's and Jira's
 *    timeline drag is out of scope).
 *
 * Plain CSS on the tokens (`schedule.css`, classes `s-timeline*`).
 */
import { type CSSProperties, type ReactNode } from 'react';
import { addIsoDays, daysBetween, timelineLayout, type DatedItem } from './schedule';

export type TimelineTone = 'accent' | 'info' | 'success' | 'warning' | 'danger' | 'neutral' | 'violet';

export interface TimelineRow extends DatedItem {
  /** The row's name, in the name column and the bar's accessible words. */
  label: string;
  /** Before the name in the column, quiet (a key, "ENG-42"). */
  prefix?: ReactNode;
  /** The bar's colour. Default `accent`. `done` rows draw quiet whatever the tone. */
  tone?: TimelineTone;
  /** Finished: the bar is quiet. */
  done?: boolean;
}

export interface TimelineRowsProps<T extends TimelineRow = TimelineRow> {
  /** The timeline's accessible name. */
  label: string;
  rows: readonly T[];
  /** The first day shown (`YYYY-MM-DD`). */
  from: string;
  /** How many days are shown. Default 56 (eight weeks). */
  days?: number;
  /** Today (`YYYY-MM-DD`), marked with a line when it is in range. */
  today?: string;
  /** A row's name was clicked. Absent, names are text. */
  onRowOpen?: (row: T) => void;
  /** The name column's heading. Default "{n} scheduled". */
  nameHeader?: ReactNode;
  /** Said when no row falls in the range. Default "Nothing is scheduled in these weeks." */
  emptyText?: string;
  className?: string;
}

const ISO = /^(\d{4})-(\d{2})-(\d{2})$/;
const shortFmt = new Map<boolean, Intl.DateTimeFormat>();
function short(iso: string, withYear = false): string {
  const m = ISO.exec(iso);
  if (!m) return iso;
  let f = shortFmt.get(withYear);
  if (!f) { f = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: withYear ? 'numeric' : undefined, timeZone: 'UTC' }); shortFmt.set(withYear, f); }
  return f.format(Date.UTC(+m[1], +m[2] - 1, +m[3]));
}
const rangeWords = (a: string, b: string) => (a === b ? short(a) : `${short(a)} – ${short(b)}`);

export function TimelineRows<T extends TimelineRow = TimelineRow>({
  label, rows, from, days = 56, today, onRowOpen, nameHeader, emptyText = 'Nothing is scheduled in these weeks.', className = '',
}: TimelineRowsProps<T>) {
  const n = Math.max(1, Math.round(days));
  const { bars } = timelineLayout(rows, from, n);
  const weeks = Array.from({ length: Math.ceil(n / 7) }, (_, i) => addIsoDays(from, i * 7));
  const todayCol = today ? daysBetween(from, today) : NaN;
  const vars = { '--s-timeline-days': n } as CSSProperties;
  return (
    <section className={`s-timeline ${className}`.trim()} aria-label={label}>
      <div className="s-timeline-grid" style={vars}>
        <div className="s-timeline-head">
          <div className="s-timeline-corner">{nameHeader ?? `${bars.length} scheduled`}</div>
          <div className="s-timeline-weeks" aria-hidden>
            {weeks.map((w) => (
              <div key={w} className="s-timeline-week" style={{ gridColumn: `${daysBetween(from, w) + 1} / span ${Math.min(7, n - daysBetween(from, w))}` }}>
                {short(w, w.slice(0, 4) !== (today ?? from).slice(0, 4))}
              </div>
            ))}
          </div>
        </div>
        {bars.length === 0 && (
          <div className="s-timeline-row">
            <div className="s-timeline-name s-timeline-empty">{emptyText}</div>
            <div className="s-timeline-track" />
          </div>
        )}
        {bars.map((b) => {
          const words = rangeWords(b.from, b.to);
          const narrow = b.span < 8;
          return (
            <div key={b.item.id} className="s-timeline-row" data-row={b.item.id}>
              <div className="s-timeline-name">
                {b.item.prefix != null && <span className="s-timeline-prefix">{b.item.prefix}</span>}
                {onRowOpen ? (
                  <button type="button" className="s-timeline-title" onClick={() => onRowOpen(b.item)}>{b.item.label}</button>
                ) : (
                  <span className="s-timeline-title">{b.item.label}</span>
                )}
              </div>
              <div className="s-timeline-track">
                {Number.isFinite(todayCol) && todayCol >= 0 && todayCol < n && (
                  <span className="s-timeline-today" aria-hidden style={{ left: `calc(${todayCol + 0.5} * 100% / ${n})` }} />
                )}
                <span className="s-timeline-bar" style={{ gridColumn: `${b.col + 1} / span ${b.span}` }}
                  data-tone={b.item.tone ?? 'accent'} data-done={b.item.done ? '' : undefined}
                  data-clip-start={b.clipStart ? '' : undefined} data-clip-end={b.clipEnd ? '' : undefined}
                  title={`${b.item.label}: ${words}`}>
                  <span className="s-timeline-sr">{`${b.item.label}, `}</span>
                  <span className={narrow ? 's-timeline-sr' : 's-timeline-dates'}>{words}</span>
                  {b.clipStart && <span className="s-timeline-sr">, started before this range</span>}
                  {b.clipEnd && <span className="s-timeline-sr">, runs past this range</span>}
                </span>
                {narrow && b.col + b.span < n && (
                  <span className="s-timeline-aside" aria-hidden style={{ gridColumn: `${b.col + b.span + 1} / -1` }}>{words}</span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
