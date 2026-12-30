# EventCalendar

> Events on a day or week time grid, overlaps side by side and a line at now, or a month grid with "N more".

Import: `import { EventCalendar } from '@iluisa/strata/kit/datetime';` · Specialist component: reach for the core set first. · Category: Data display.

## When to use it
- When the question is when things happen: meetings, on-call shifts, bookings, scheduled runs.
- Import it from @iluisa/strata/kit/datetime; you own the span, the day and the events, and fetch by onRangeChange.
- Pass onEventOpen to open an event and onSlotSelect to start one from an empty slot.

## Use something else when
- To pick one date in a form. → `DateInput` ([card](date-input.md))
- For when several people are busy, without titles. → `FreeBusyStrip` ([card](free-busy-strip.md))
- For work spread over weeks. → `TimelineRows` ([card](timeline-rows.md))

## It replaces
- a calendar library with its own theme: it brings its own colours and focus rules and reads empty slots as hundreds of buttons; EventCalendar uses the tokens and gives empty slots one Tab stop.

## Variants
- `span="day" | "week" | "month"`: The view; controlled with `onSpanChange`. Keys D, W and M switch it; T goes to today, J/K or ←/→ step a span.
- `onEventOpen`: Each event is a button; absent, events are read-only notes.
- `onSlotSelect`: A click on empty grid, or the slot cursor (one Tab stop, moved with the arrows), gives the start of a new event, rounded to `slotStep`.
- `status / tone`: `tentative` is hatched and read as "maybe"; `declined` is struck through and quiet. `tone` maps to the kit's tone tokens.
- `onRangeChange`: The days shown, to fetch exactly those events.
- `toolbar={false} / toolbarEnd`: Draw your own toolbar, or add a control (a "New event" button) to the end of this one.

## States
- week (default)
- day
- month with "N more"
- loading (status line, `aria-busy`)
- empty ("No events this week")
- many overlapping events (side-by-side lanes, each at least 72px wide)
- an event crossing midnight (drawn on both days, cut at the edge)
- today (accent date, tinted column, now-line)

## Do
- Fetch by `onRangeChange` so the grid shows exactly the days loaded.
- Open an event in a panel or dialog and return focus to the event button it gives you.
- Pass `now` from a clock you tick once a minute if the page stays open.

## Don't
- Draw meetings as cards in a list when the question is when they happen.
- Put titles of other people's private events on it; use FreeBusyStrip for busy times.
- Use it to pick one date in a form; DateInput does that.

## Accessibility
- The calendar is a `region` named by `label`; each day is a `group` named by its date, and today carries `aria-current="date"`.
- Each event is a button named by its title, day, times and status ("Design review, Wed, Dec 2, 11:00–12:00, maybe").
- Empty slots are one Tab stop: a button named "New event, Wednesday, December 2, 09:00"; ↑/↓ move by the slot step, ←/→ by day, Home/End to the ends of the day, Enter picks.
- The span title is a polite live region; loading and empty are a `status` line.
- The now-line and hour labels are hidden; times are in each event's name.

## Props

| Component | Prop | Type | Default | Notes |
|---|---|---|---|---|
| EventCalendar | `label` (required) | `string` |  | The calendar's accessible name ("Meetings"). |
| EventCalendar | `events` (required) | `readonly T[]` |  |  |
| EventCalendar | `span` (required) | `'day' \| 'week' \| 'month'` |  | Day, Week or Month. |
| EventCalendar | `anchor` (required) | `ScheduleInstant` |  | A day inside the span shown. |
| EventCalendar | `onSpanChange` | `((span: CalendarSpan) => void)` |  | The span control and D / W / M; absent, the span control is not shown. |
| EventCalendar | `onAnchorChange` | `((anchor: Date) => void)` |  | Today, ‹ ›, J / K and a month's day number. Absent, there is no navigation. |
| EventCalendar | `onRangeChange` | `((range: { from: Date; to: Date; }) => void)` |  | Called with the [from, to) the span shows whenever it changes: read those events. |
| EventCalendar | `onEventOpen` | `((event: T, trigger: HTMLElement) => void)` |  | An event was clicked (or Enter on it); `trigger` is its button, for a popover. |
| EventCalendar | `onSlotSelect` | `((start: Date) => void)` |  | An empty slot was picked: an event starting then. |
| EventCalendar | `now` | `number` |  | The clock, for today and the now-line. Default the time of render. |
| EventCalendar | `loading` | `boolean` | `false` | The range is being read. |
| EventCalendar | `emptyText` | `string` |  | Said in the toolbar when the span has no events. Default "No events this week" (day, month). |
| EventCalendar | `monthShown` | `number` | `3` | Events a month cell shows before "N more". Default 3. |
| EventCalendar | `hourHeight` | `number` | `48` | Pixels per hour in Day and Week. Default 48. |
| EventCalendar | `slotStep` | `number` | `30` | Minutes a picked slot rounds down to. Default 30. |
| EventCalendar | `scrollToHour` | `number` | `8` | The hour Day and Week open at when today is not in the span. Default 8. |
| EventCalendar | `weekStartsOn` | `WeekStart` | `1` | First day of the week. Default Monday (1). |
| EventCalendar | `toolbar` | `boolean` | `true` | Draw the toolbar (Today, ‹ ›, the title, the span). Default true. |
| EventCalendar | `toolbarEnd` | `ReactNode` |  | Your own actions at the toolbar's end (Import, New). |
| EventCalendar | `className` | `string` | `''` |  |

## Example

The code the site runs on its EventCalendar page (`#/event-calendar`).

```tsx
import { useState, type ReactNode } from 'react';
import { EventCalendar, type CalendarEvent, type CalendarSpan } from '@iluisa/strata/kit/datetime';
import { Timestamp } from '@iluisa/strata/kit';

const at = (d: number, h: number, m = 0) => new Date(2026, 11, d, h, m).toISOString();
const EVENTS: CalendarEvent[] = [
  { id: 'a', title: 'Standup', start: at(1, 9), end: at(1, 9, 15) },
  { id: 'b', title: 'Standup', start: at(2, 9), end: at(2, 9, 15) },
  { id: 'c', title: 'Design review', start: at(2, 11), end: at(2, 12), status: 'tentative' },
  { id: 'd', title: 'Hiring sync', start: at(2, 11, 30), end: at(2, 12, 30), tone: 'violet' },
  { id: 'e', title: 'Customer call', start: at(3, 14), end: at(3, 15), tone: 'success' },
  { id: 'f', title: 'Planning', start: at(4, 10), end: at(4, 11, 30), status: 'declined' },
];

export default function AWeek() {
  const [span, setSpan] = useState<CalendarSpan>('week');
  const [anchor, setAnchor] = useState(new Date(2026, 11, 2));
  const [said, setSaid] = useState<ReactNode>(null);
  return (
    <div className="space-y-2">
      <EventCalendar label="Meetings" events={EVENTS} span={span} onSpanChange={setSpan} anchor={anchor} onAnchorChange={setAnchor}
        now={new Date(2026, 11, 2, 10, 20).getTime()} onEventOpen={(e) => setSaid(`Opened ${e.title}`)}
        onSlotSelect={(start) => setSaid(<>New event at <Timestamp value={start} format="datetime" /></>)} />
      <p className="text-sm text-ink-muted" aria-live="polite">{said}</p>
    </div>
  );
}
```
