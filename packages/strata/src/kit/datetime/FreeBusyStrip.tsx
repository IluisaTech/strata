/**
 * `FreeBusyStrip`: when the people in a meeting are busy on one day, a row
 * each over working hours, with the chosen slot outlined and the times
 * everyone is free as one-click suggestions.
 *
 *   <FreeBusyStrip day={day} people={people} chosen={{ start, end }}
 *     suggestions={freeSlots(people.map((p) => p.busy), day, 7, { length: 30, notBefore: now })}
 *     onPick={setStart} />
 *
 *  - Busy blocks are shaded; a tentative block is hatched and still a conflict
 *    (Outlook's Scheduling Assistant and Google's Find a time do the same).
 *  - With `chosen`, the slot is outlined across every row and a verdict says
 *    "Everyone is free then" or "Someone is busy then" (in danger ink).
 *  - With `onPick`, a click on a row's track picks that slot (rounded to
 *    `step`); each suggestion is a button, the picked one pressed. A screen
 *    reader reads each row as its busy times in words.
 *  - `state="loading"` keeps the rows and pulses the tracks; `state="error"`
 *    says so with Try again (`onRetry`).
 *
 * Busy blocks only: no titles, as free/busy shares no more than that. Plain
 * CSS on the tokens (`schedule.css`, classes `s-freebusy*`).
 */
import { type CSSProperties, type MouseEvent, type ReactNode } from 'react';
import { Button } from '../Button';
import { formatTime } from '../dates';
import { conflicts, instantMs, sameDay, slotAt, startOfDay, trackSpan, type BusyBlock, type ScheduleInstant } from './schedule';

export interface FreeBusyPerson {
  id: string;
  /** The row's name ("You", "Lee Wong"). */
  name: string;
  /** Their busy blocks around the day shown; blocks on other days are ignored. */
  busy: readonly BusyBlock[];
}

export interface FreeBusyStripProps {
  /** The day shown. */
  day: ScheduleInstant;
  people: readonly FreeBusyPerson[];
  /** Working hours shown, [startHour, endHour). Default 8–18. */
  hours?: readonly [number, number];
  /** The chosen slot, outlined. */
  chosen?: { start: ScheduleInstant; end: ScheduleInstant } | null;
  /** Times everyone is free (from `freeSlots`), offered as buttons. */
  suggestions?: readonly Date[];
  /** A suggestion or a track was picked. Absent, the strip only shows. */
  onPick?: (start: Date) => void;
  /** Minutes a track click rounds down to. Default 30. */
  step?: number;
  /** `loading` keeps the rows and pulses the tracks; `error` says so with Try again. */
  state?: 'ready' | 'loading' | 'error';
  onRetry?: () => void;
  /** Said when there are no suggestions. Default "No time everyone is free in working hours". */
  noSuggestionsText?: string;
  /** Your own controls in the head row (day stepping, a date field). */
  headEnd?: ReactNode;
  /** The strip's heading. Default "Find a time". */
  title?: string;
  className?: string;
}

const fmts = new Map<string, Intl.DateTimeFormat>();
function fmt(o: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  const key = JSON.stringify(o);
  let f = fmts.get(key);
  if (!f) { f = new Intl.DateTimeFormat(undefined, o); fmts.set(key, f); }
  return f;
}

function onDayBlocks(blocks: readonly BusyBlock[], day: Date): BusyBlock[] {
  const d0 = day.getTime();
  const d1 = d0 + 86_400_000;
  return blocks.filter((b) => instantMs(b.start) < d1 && instantMs(b.end) > d0);
}

export function FreeBusyStrip({
  day, people, hours = [8, 18], chosen, suggestions, onPick, step = 30, state = 'ready', onRetry,
  noSuggestionsText = 'No time everyone is free in working hours', headEnd, title = 'Find a time', className = '',
}: FreeBusyStripProps) {
  const d = startOfDay(day);
  const dayWords = fmt({ weekday: 'short', month: 'short', day: 'numeric' }).format(d);
  const hourCount = Math.max(1, hours[1] - hours[0]);
  const cs = chosen ? instantMs(chosen.start) : NaN;
  const ce = chosen ? instantMs(chosen.end) : NaN;
  const hasChosen = Number.isFinite(cs) && Number.isFinite(ce) && ce > cs;
  const anyConflict = hasChosen && state === 'ready' && people.some((p) => conflicts(p.busy, cs, ce));
  const chosenSpan = hasChosen && sameDay(cs, d) ? trackSpan(d, hours, cs, ce) : null;
  const pick = (e: MouseEvent<HTMLSpanElement>) => {
    if (!onPick) return;
    const r = e.currentTarget.getBoundingClientRect();
    if (r.width <= 0) return;
    const frac = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
    onPick(slotAt(d, hours[0] * 60 + frac * hourCount * 60, step));
  };

  return (
    <div className={`s-freebusy ${className}`.trim()} aria-busy={state === 'loading' || undefined}
      style={{ '--s-freebusy-hours': hourCount } as CSSProperties}>
      <div className="s-freebusy-head">
        <span className="s-freebusy-title">{title}</span>
        {headEnd}
        {hasChosen && state === 'ready' && (
          <span className="s-freebusy-verdict" data-conflict={anyConflict ? '' : undefined} role="status">
            {anyConflict ? 'Someone is busy then' : 'Everyone is free then'}
          </span>
        )}
      </div>
      {state === 'error' ? (
        <div className="s-freebusy-error" role="alert">
          <span>Couldn’t read when people are busy.</span>
          {onRetry && <Button size="sm" variant="ghost" onClick={onRetry}>Try again</Button>}
        </div>
      ) : (
        <>
          <div className="s-freebusy-grid" role="table" aria-label={`Busy times on ${dayWords}`}>
            <div className="s-freebusy-row s-freebusy-hours" role="row" aria-hidden>
              <span className="s-freebusy-name" />
              <span className="s-freebusy-track">
                {Array.from({ length: hourCount }, (_, i) => hours[0] + i).map((h) => (
                  <span key={h} className="s-freebusy-hour" style={{ left: `${((h - hours[0]) / hourCount) * 100}%` }}>{formatTime(new Date(2026, 0, 1, h))}</span>
                ))}
              </span>
            </div>
            {people.length === 0 && (
              <div className="s-freebusy-row" role="row">
                <span className="s-freebusy-name s-freebusy-none" role="cell">No one to check yet.</span>
              </div>
            )}
            {people.map((p) => {
              const blocks = state === 'ready' ? onDayBlocks(p.busy, d) : [];
              const words = state !== 'ready'
                ? 'Loading'
                : blocks.length
                  ? blocks.map((b) => `busy ${formatTime(instantMs(b.start))}–${formatTime(instantMs(b.end))}${b.tentative ? ' (maybe)' : ''}`).join(', ')
                  : 'free';
              return (
                <div key={p.id} className="s-freebusy-row" role="row" data-person={p.id}>
                  <span className="s-freebusy-name" role="rowheader" title={p.name}>{p.name}</span>
                  <span className="s-freebusy-track" role="cell" aria-label={words} data-loading={state === 'loading' ? '' : undefined}
                    data-pickable={onPick ? '' : undefined} onClick={pick}>
                    {blocks.map((b) => {
                      const s = trackSpan(d, hours, instantMs(b.start), instantMs(b.end));
                      if (!s) return null;
                      return <span key={`${instantMs(b.start)}-${instantMs(b.end)}`} className="s-freebusy-busy" data-tentative={b.tentative ? '' : undefined}
                        style={{ left: `${s.left}%`, width: `${s.width}%` }} />;
                    })}
                  </span>
                </div>
              );
            })}
            {chosenSpan && (
              <span className="s-freebusy-chosen" aria-hidden data-conflict={anyConflict ? '' : undefined}
                style={{ left: `calc(var(--s-freebusy-name) + (100% - var(--s-freebusy-name)) * ${chosenSpan.left / 100})`, width: `calc((100% - var(--s-freebusy-name)) * ${chosenSpan.width / 100})` }} />
            )}
          </div>
          {state === 'ready' && suggestions && (
            <div className="s-freebusy-suggest" role="group" aria-label="Suggested times">
              <span className="s-freebusy-suggest-label">{suggestions.length ? 'Everyone’s free' : noSuggestionsText}</span>
              {suggestions.map((s) => {
                const label = sameDay(s, d) ? formatTime(s) : `${fmt({ weekday: 'short' }).format(s)} ${formatTime(s)}`;
                const picked = hasChosen && s.getTime() === cs;
                return onPick ? (
                  <Button key={s.getTime()} size="sm" variant={picked ? 'primary' : 'secondary'} aria-pressed={picked} onClick={() => onPick(s)}>{label}</Button>
                ) : (
                  <span key={s.getTime()} className="s-freebusy-suggestion">{label}</span>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}
