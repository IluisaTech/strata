/**
 * `EventCalendar`: a Day / Week / Month calendar of events, in the viewer's
 * own zone.
 *
 *   <EventCalendar label="Meetings" events={events} span={span} onSpanChange={setSpan}
 *     anchor={anchor} onAnchorChange={setAnchor} onEventOpen={peek} onSlotSelect={create} />
 *
 *  - Day and Week are a time grid: an hour per row, overlapping events side by
 *    side (each lane at least 72 px; past that later lanes overlap earlier
 *    ones, Google Calendar's cascade), a now-line on today. It opens scrolled
 *    to an hour and a half before now on a span with today, else `scrollToHour`.
 *  - Month is six whole weeks; a cell shows `monthShown` events and "N more",
 *    which opens that day.
 *  - With `onSlotSelect`, a click on an empty part of a day picks that slot
 *    (rounded down to `slotStep`). One Tab stop stands for every empty slot:
 *    the arrows move it by a step or a day, Enter picks it.
 *  - Keys anywhere in the calendar (Google Calendar's): T today, D / W / M the
 *    span, J / K or ← / → the next and previous span.
 *
 * The data is the app's: pass `loading` while the range is read (the toolbar
 * says so and the grid stays put); an error is the app's `ErrorState` in place
 * of this. `onRangeChange` tells you the [from, to) to read.
 *
 * Plain CSS on the tokens (`schedule.css`, classes `s-evcal*`).
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type MouseEvent, type ReactNode } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '../Button';
import { SegmentedControl } from '../SegmentedControl';
import { formatTime } from '../dates';
import {
  gutterZone, instantMs, itemsOnDay, layoutDay, sameDay, shiftSpan, slotAt, spanRange, startOfDay,
  type CalendarSpan, type PlacedItem, type ScheduleInstant, type TimedItem, type WeekStart,
} from './schedule';

export type CalendarEventTone = 'accent' | 'info' | 'success' | 'warning' | 'danger' | 'neutral' | 'violet';

export interface CalendarEvent extends TimedItem {
  /** What the event is called; the button's first words. */
  title: string;
  /** `tentative` draws it hatched and says "maybe"; `declined` strikes it through, quiet, and says "declined". */
  status?: 'confirmed' | 'tentative' | 'declined';
  /** Its colour, from the kit's tones. Default `accent`. */
  tone?: CalendarEventTone;
  /** More words for a screen reader, after the time ("Room 4", "you organize"). */
  detail?: string;
}

export interface EventCalendarProps<T extends CalendarEvent = CalendarEvent> {
  /** The calendar's accessible name ("Meetings"). */
  label: string;
  events: readonly T[];
  /** Day, Week or Month. */
  span: CalendarSpan;
  /** The span control and D / W / M; absent, the span control is not shown. */
  onSpanChange?: (span: CalendarSpan) => void;
  /** A day inside the span shown. */
  anchor: ScheduleInstant;
  /** Today, ‹ ›, J / K and a month's day number. Absent, there is no navigation. */
  onAnchorChange?: (anchor: Date) => void;
  /** Called with the [from, to) the span shows whenever it changes: read those events. */
  onRangeChange?: (range: { from: Date; to: Date }) => void;
  /** An event was clicked (or Enter on it); `trigger` is its button, for a popover. */
  onEventOpen?: (event: T, trigger: HTMLElement) => void;
  /** An empty slot was picked: an event starting then. */
  onSlotSelect?: (start: Date) => void;
  /** The clock, for today and the now-line. Default the time of render. */
  now?: number;
  /** The range is being read. */
  loading?: boolean;
  /** Said in the toolbar when the span has no events. Default "No events this week" (day, month). */
  emptyText?: string;
  /** Events a month cell shows before "N more". Default 3. */
  monthShown?: number;
  /** Pixels per hour in Day and Week. Default 48. */
  hourHeight?: number;
  /** Minutes a picked slot rounds down to. Default 30. */
  slotStep?: number;
  /** The hour Day and Week open at when today is not in the span. Default 8. */
  scrollToHour?: number;
  /** First day of the week. Default Monday (1). */
  weekStartsOn?: WeekStart;
  /** Draw the toolbar (Today, ‹ ›, the title, the span). Default true. */
  toolbar?: boolean;
  /** Your own actions at the toolbar's end (Import, New). */
  toolbarEnd?: ReactNode;
  className?: string;
}

const MIN_LANE_PX = 72;
const SPAN_WORD: Record<CalendarSpan, string> = { day: 'day', week: 'week', month: 'month' };

const fmts = new Map<string, Intl.DateTimeFormat>();
function fmt(o: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  const key = JSON.stringify(o);
  let f = fmts.get(key);
  if (!f) { f = new Intl.DateTimeFormat(undefined, o); fmts.set(key, f); }
  return f;
}
const weekdayShort = (d: Date) => fmt({ weekday: 'short' }).format(d);
const dayLong = (d: Date) => fmt({ weekday: 'long', month: 'long', day: 'numeric' }).format(d);

/** The toolbar's heading: "Monday, December 1, 2026" / "Nov 30 – Dec 6, 2026" / "December 2026". */
export function spanTitle(span: CalendarSpan, anchor: ScheduleInstant, weekStartsOn: WeekStart = 1): string {
  const a = startOfDay(anchor);
  if (span === 'day') return fmt({ weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }).format(a);
  if (span === 'month') return fmt({ month: 'long', year: 'numeric' }).format(a);
  const { days } = spanRange('week', a, weekStartsOn);
  const f = fmt({ month: 'short', day: 'numeric', year: 'numeric' }) as Intl.DateTimeFormat & { formatRange?: (x: Date, y: Date) => string };
  const text = f.formatRange ? f.formatRange(days[0], days[6]) : `${f.format(days[0])} – ${f.format(days[6])}`;
  return text.replace(/[  ]/g, ' ');
}

/** An event's name: the words its box shows first (label in name, WCAG 2.5.3), then the day, the times and the status. */
function eventWords(e: CalendarEvent, shown: 'title' | 'title-time' | 'time-title' = 'title'): string {
  const s = instantMs(e.start);
  const start = formatTime(s);
  const range = `${start}–${formatTime(instantMs(e.end))}`;
  const day = fmt({ weekday: 'short', month: 'short', day: 'numeric' }).format(s);
  const lead = shown === 'title-time' ? `${e.title} ${range}` : shown === 'time-title' ? `${start} ${e.title}` : e.title;
  const status = e.status === 'declined' ? ', declined' : e.status === 'tentative' ? ', maybe' : '';
  return `${lead}, ${day}${shown === 'title-time' ? '' : `, ${range}`}${status}${e.detail ? `, ${e.detail}` : ''}`;
}

function EventBox<T extends CalendarEvent>({ e, onOpen, className, style, shown, children }: {
  e: T; onOpen?: (e: T, el: HTMLElement) => void; className: string; style?: CSSProperties; shown?: 'title' | 'title-time' | 'time-title'; children: ReactNode;
}) {
  const attrs = { className, style, 'data-tone': e.tone ?? 'accent', 'data-status': e.status && e.status !== 'confirmed' ? e.status : undefined, 'data-event': e.id };
  if (!onOpen) return <div {...attrs} aria-label={eventWords(e, shown)} role="note">{children}</div>;
  return (
    <button type="button" {...attrs} aria-label={eventWords(e, shown)} onClick={(ev) => { ev.stopPropagation(); onOpen(e, ev.currentTarget); }}>
      {children}
    </button>
  );
}

function laneStyle(p: PlacedItem, hour: number): CSSProperties {
  const top = (p.top / 60) * hour;
  const height = Math.max(18, (p.length / 60) * hour - 2);
  if (p.lanes <= 1) return { top, height, left: 2, width: 'calc(100% - 4px)' };
  const share = 100 / p.lanes;
  return {
    top, height,
    left: `min(calc(${p.lane * share}% + 2px), calc(100% - ${MIN_LANE_PX + 2}px))`,
    width: `max(calc(${share}% - 4px), ${MIN_LANE_PX}px)`,
  };
}

function TimeGrid<T extends CalendarEvent>({ days, events, now, hour, step, scrollToHour, onEventOpen, onSlotSelect, onDayOpen }: {
  days: Date[]; events: readonly T[]; now: number; hour: number; step: number; scrollToHour: number;
  onEventOpen?: (e: T, el: HTMLElement) => void; onSlotSelect?: (start: Date) => void; onDayOpen?: (d: Date) => void;
}) {
  const scroll = useRef<HTMLDivElement>(null);
  const first = days[0]?.getTime();
  useLayoutEffect(() => {
    const el = scroll.current;
    if (!el) return;
    const today = days.some((d) => sameDay(d, now));
    const n = new Date(now);
    const h = today ? Math.max(0, n.getHours() + n.getMinutes() / 60 - 1.5) : scrollToHour;
    el.scrollTop = Math.round(h * hour);
    // Only when the span changes, not on every clock tick.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [first, days.length]);
  const placed = useMemo(() => days.map((d) => layoutDay(events, d)), [days, events]);
  const nowMin = (now - startOfDay(now).getTime()) / 60_000;

  // The slot cursor: one Tab stop for every empty slot.
  const [cursor, setCursor] = useState<{ day: number; min: number }>(() => {
    const t = days.findIndex((d) => sameDay(d, now));
    return { day: Math.max(0, t), min: Math.round(scrollToHour * 60) };
  });
  useEffect(() => {
    setCursor((c) => ({ day: Math.min(c.day, days.length - 1), min: c.min }));
  }, [days.length]);
  // Moving to another day remounts the cursor in that column; keep focus on it.
  const slotEl = useRef<HTMLButtonElement | null>(null);
  const refocus = useRef(false);
  useEffect(() => {
    if (refocus.current) { refocus.current = false; slotEl.current?.focus(); }
  }, [cursor]);
  const moveCursor = (e: KeyboardEvent<HTMLButtonElement>) => {
    let { day, min } = cursor;
    if (e.key === 'ArrowUp') min -= step;
    else if (e.key === 'ArrowDown') min += step;
    else if (e.key === 'ArrowLeft') day -= 1;
    else if (e.key === 'ArrowRight') day += 1;
    else if (e.key === 'Home') min = 0;
    else if (e.key === 'End') min = 24 * 60 - step;
    else return;
    e.preventDefault();
    e.stopPropagation();
    day = Math.max(0, Math.min(days.length - 1, day));
    min = Math.max(0, Math.min(24 * 60 - step, min));
    refocus.current = true;
    setCursor({ day, min });
    const el = scroll.current;
    if (el) {
      const y = (min / 60) * hour;
      if (y < el.scrollTop) el.scrollTop = y;
      else if (y + hour > el.scrollTop + el.clientHeight) el.scrollTop = y + hour - el.clientHeight;
    }
  };
  const pick = (day: Date) => (e: MouseEvent<HTMLDivElement>) => {
    if (!onSlotSelect || e.target !== e.currentTarget) return;
    const y = e.clientY - e.currentTarget.getBoundingClientRect().top;
    onSlotSelect(slotAt(day, (y / hour) * 60, step));
  };
  const cursorStart = days[cursor.day] ? slotAt(days[cursor.day], cursor.min, step) : null;

  return (
    <div className="s-evcal-grid" data-span={days.length === 1 ? 'day' : 'week'} style={{ '--s-evcal-days': days.length, '--s-evcal-hour': `${hour}px` } as CSSProperties}>
      <div className="s-evcal-head">
        <div className="s-evcal-zone" title="Times are in your time zone">{gutterZone(now)}</div>
        {days.map((d) => {
          const today = sameDay(d, now);
          const inner = (
            <>
              <span className="s-evcal-weekday">{weekdayShort(d)}</span>
              <span className="s-evcal-date">{d.getDate()}</span>
            </>
          );
          return onDayOpen && days.length > 1 ? (
            <button type="button" key={d.getTime()} className="s-evcal-dayhead" data-today={today ? '' : undefined}
              aria-label={`${weekdayShort(d)} ${d.getDate()}, ${dayLong(d)}`} aria-current={today ? 'date' : undefined} onClick={() => onDayOpen(d)}>{inner}</button>
          ) : (
            <div key={d.getTime()} className="s-evcal-dayhead" data-today={today ? '' : undefined} aria-current={today ? 'date' : undefined}>{inner}</div>
          );
        })}
      </div>
      <div className="s-evcal-scroll" ref={scroll}>
        <div className="s-evcal-body" style={{ height: 24 * hour }}>
          <div className="s-evcal-gutter" aria-hidden>
            {Array.from({ length: 23 }, (_, i) => i + 1).map((h) => (
              <span key={h} className="s-evcal-hour" style={{ top: h * hour }}>{formatTime(new Date(2026, 0, 1, h))}</span>
            ))}
          </div>
          {days.map((d, i) => {
            const today = sameDay(d, now);
            return (
              <div key={d.getTime()} className="s-evcal-col" role="group" aria-label={dayLong(d)} data-today={today ? '' : undefined} data-col={i} onClick={pick(d)}>
                {placed[i].map((p) => {
                  const short = p.length < 40;
                  return (
                    <EventBox key={`${p.item.id}:${instantMs(p.item.start)}`} e={p.item} onOpen={onEventOpen}
                      className="s-evcal-event" style={laneStyle(p, hour)} shown={short ? 'title' : 'title-time'}>
                      <span className="s-evcal-event-title">{p.item.title}</span>
                      {!short && <span className="s-evcal-event-time">{formatTime(instantMs(p.item.start))}–{formatTime(instantMs(p.item.end))}</span>}
                    </EventBox>
                  );
                })}
                {onSlotSelect && cursor.day === i && cursorStart && (
                  <button
                    ref={slotEl}
                    type="button"
                    className="s-evcal-slot"
                    style={{ top: (cursor.min / 60) * hour, height: Math.max(12, (step / 60) * hour) }}
                    aria-label={`New event, ${dayLong(d)}, ${formatTime(cursorStart)}`}
                    aria-keyshortcuts="ArrowUp ArrowDown ArrowLeft ArrowRight"
                    onKeyDown={moveCursor}
                    onClick={(e) => { e.stopPropagation(); onSlotSelect(cursorStart); }}
                  >
                    <span aria-hidden>{formatTime(cursorStart)}</span>
                  </button>
                )}
                {today && <div className="s-evcal-now" style={{ top: (nowMin / 60) * hour }} aria-hidden data-now />}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function MonthGrid<T extends CalendarEvent>({ anchor, days, events, now, shown, onEventOpen, onSlotSelect, onDayOpen }: {
  anchor: Date; days: Date[]; events: readonly T[]; now: number; shown: number;
  onEventOpen?: (e: T, el: HTMLElement) => void; onSlotSelect?: (start: Date) => void; onDayOpen?: (d: Date) => void;
}) {
  return (
    <div className="s-evcal-month" data-span="month">
      <div className="s-evcal-month-head" aria-hidden>
        {days.slice(0, 7).map((d) => <span key={d.getTime()} className="s-evcal-month-weekday">{weekdayShort(d)}</span>)}
      </div>
      <div className="s-evcal-month-cells">
        {days.map((d) => {
          const list = itemsOnDay(events, d);
          const today = sameDay(d, now);
          const outside = d.getMonth() !== anchor.getMonth();
          const more = list.length - shown;
          return (
            <div key={d.getTime()} className="s-evcal-cell" role="group" aria-label={`${dayLong(d)}${list.length ? `, ${list.length} ${list.length === 1 ? 'event' : 'events'}` : ''}`}
              data-today={today ? '' : undefined} data-outside={outside ? '' : undefined}
              onClick={(e) => {
                if (!onSlotSelect || e.target !== e.currentTarget) return;
                const s = startOfDay(d);
                s.setHours(9);
                onSlotSelect(s);
              }}>
              {onDayOpen ? (
                <button type="button" className="s-evcal-cell-date" aria-label={`${d.getDate()}, open ${dayLong(d)}`} aria-current={today ? 'date' : undefined} onClick={() => onDayOpen(d)}>{d.getDate()}</button>
              ) : (
                <span className="s-evcal-cell-date" aria-current={today ? 'date' : undefined}>{d.getDate()}</span>
              )}
              {list.slice(0, shown).map((e) => (
                <EventBox key={`${e.id}:${instantMs(e.start)}`} e={e} onOpen={onEventOpen} className="s-evcal-event s-evcal-chip" shown="time-title">
                  <span className="s-evcal-event-time">{formatTime(instantMs(e.start))}</span>
                  <span className="s-evcal-event-title">{e.title}</span>
                </EventBox>
              ))}
              {more > 0 && (onDayOpen ? (
                <button type="button" className="s-evcal-more" aria-label={`${more} more on ${dayLong(d)}`} onClick={() => onDayOpen(d)}>{more} more</button>
              ) : (
                <span className="s-evcal-more">{more} more</span>
              ))}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function EventCalendar<T extends CalendarEvent = CalendarEvent>({
  label, events, span, onSpanChange, anchor, onAnchorChange, onRangeChange, onEventOpen, onSlotSelect, now: nowProp,
  loading = false, emptyText, monthShown = 3, hourHeight = 48, slotStep = 30, scrollToHour = 8, weekStartsOn = 1,
  toolbar = true, toolbarEnd, className = '',
}: EventCalendarProps<T>) {
  const now = nowProp ?? Date.now();
  const a = startOfDay(anchor);
  const anchorMs = a.getTime();
  const range = useMemo(() => spanRange(span, anchorMs, weekStartsOn), [span, anchorMs, weekStartsOn]);
  const rangeRef = useRef(onRangeChange);
  rangeRef.current = onRangeChange;
  useEffect(() => { rangeRef.current?.({ from: range.from, to: range.to }); }, [range.from.getTime(), range.to.getTime()]); // eslint-disable-line react-hooks/exhaustive-deps

  const inRange = useMemo(() => events.filter((e) => instantMs(e.start) < range.to.getTime() && instantMs(e.end) > range.from.getTime()), [events, range]);
  const openDay = onAnchorChange && onSpanChange ? (d: Date) => { onAnchorChange(startOfDay(d)); onSpanChange('day'); } : undefined;
  const move = (delta: number) => onAnchorChange?.(shiftSpan(span, a, delta));
  const today = () => onAnchorChange?.(startOfDay(nowProp ?? Date.now()));

  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const t = e.target as HTMLElement;
    if (e.metaKey || e.ctrlKey || e.altKey || t.closest('input, textarea, select, [contenteditable="true"], [role="radiogroup"]')) return;
    const k = e.key.toLowerCase();
    if (k === 't' && onAnchorChange) today();
    else if (k === 'd' && onSpanChange) onSpanChange('day');
    else if (k === 'w' && onSpanChange) onSpanChange('week');
    else if (k === 'm' && onSpanChange) onSpanChange('month');
    else if ((k === 'j' || e.key === 'ArrowRight') && onAnchorChange && !t.closest('.s-evcal-slot')) move(1);
    else if ((k === 'k' || e.key === 'ArrowLeft') && onAnchorChange && !t.closest('.s-evcal-slot')) move(-1);
    else return;
    e.preventDefault();
  };

  const word = SPAN_WORD[span];
  const status = loading ? 'Loading events' : inRange.length === 0 ? (emptyText ?? `No events this ${word}`) : '';
  return (
    <div className={`s-evcal ${className}`.trim()} role="region" aria-label={label} onKeyDown={onKey} aria-busy={loading || undefined} data-span={span}>
      {toolbar && (
        <div className="s-evcal-toolbar">
          {onAnchorChange && (
            <>
              <Button size="sm" variant="secondary" onClick={today}>Today</Button>
              <Button size="icon" variant="ghost" aria-label={`Previous ${word}`} icon={<ChevronLeft size={16} aria-hidden />} onClick={() => move(-1)} />
              <Button size="icon" variant="ghost" aria-label={`Next ${word}`} icon={<ChevronRight size={16} aria-hidden />} onClick={() => move(1)} />
            </>
          )}
          <p className="s-evcal-title" aria-live="polite">{spanTitle(span, a, weekStartsOn)}</p>
          <span className="s-evcal-status" role="status">{status}</span>
          {onSpanChange && (
            <SegmentedControl<CalendarSpan>
              label="Calendar span"
              value={span}
              onChange={onSpanChange}
              segments={[{ value: 'day', label: 'Day' }, { value: 'week', label: 'Week' }, { value: 'month', label: 'Month' }]}
              className="s-evcal-span"
            />
          )}
          {toolbarEnd}
        </div>
      )}
      {span === 'month' ? (
        <MonthGrid anchor={a} days={range.days} events={inRange} now={now} shown={monthShown} onEventOpen={onEventOpen} onSlotSelect={onSlotSelect} onDayOpen={openDay} />
      ) : (
        <TimeGrid days={range.days} events={inRange} now={now} hour={hourHeight} step={slotStep} scrollToHour={scrollToHour}
          onEventOpen={onEventOpen} onSlotSelect={onSlotSelect} onDayOpen={openDay} />
      )}
    </div>
  );
}
