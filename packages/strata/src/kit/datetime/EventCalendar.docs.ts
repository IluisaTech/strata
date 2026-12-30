import type { ComponentDoc } from '../docs/types';

export const doc: ComponentDoc = {
  entry: 'EventCalendar',
  components: ['EventCalendar'],
  summary: 'Events on a day or week time grid (overlaps side by side, a line at now) or a month grid (a few per day, then "N more"), with a toolbar for Today, previous, next and the span. From `@iluisa/strata/kit/datetime`; the caller owns the span, the anchor day and the events, and gets an event open or an empty slot picked back.',
  variants: [
    { name: 'span="day" | "week" | "month"', use: 'The view; controlled with `onSpanChange`. Keys D, W and M switch it; T goes to today, J/K or ←/→ step a span.' },
    { name: 'onEventOpen', use: 'Each event is a button; absent, events are read-only notes.' },
    { name: 'onSlotSelect', use: 'A click on empty grid, or the slot cursor (one Tab stop, moved with the arrows), gives the start of a new event, rounded to `slotStep`.' },
    { name: 'status / tone', use: '`tentative` is hatched and read as "maybe"; `declined` is struck through and quiet. `tone` maps to the kit\'s tone tokens.' },
    { name: 'onRangeChange', use: 'The days shown, to fetch exactly those events.' },
    { name: 'toolbar={false} / toolbarEnd', use: 'Draw your own toolbar, or add a control (a "New event" button) to the end of this one.' },
  ],
  states: ['week (default)', 'day', 'month with "N more"', 'loading (status line, `aria-busy`)', 'empty ("No events this week")', 'many overlapping events (side-by-side lanes, each at least 72px wide)', 'an event crossing midnight (drawn on both days, cut at the edge)', 'today (accent date, tinted column, now-line)'],
  do: [
    'Fetch by `onRangeChange` so the grid shows exactly the days loaded.',
    'Open an event in a panel or dialog and return focus to the event button it gives you.',
    'Pass `now` from a clock you tick once a minute if the page stays open.',
  ],
  dont: [
    'Draw meetings as cards in a list when the question is when they happen.',
    'Put titles of other people\'s private events on it; use FreeBusyStrip for busy times.',
    'Use it to pick one date in a form; DateInput does that.',
  ],
  a11y: [
    'The calendar is a `region` named by `label`; each day is a `group` named by its date, and today carries `aria-current="date"`.',
    'Each event is a button named by its title, day, times and status ("Design review, Wed, Dec 2, 11:00–12:00, maybe").',
    'Empty slots are one Tab stop: a button named "New event, Wednesday, December 2, 09:00"; ↑/↓ move by the slot step, ←/→ by day, Home/End to the ends of the day, Enter picks.',
    'The span title is a polite live region; loading and empty are a `status` line.',
    'The now-line and hour labels are hidden; times are in each event\'s name.',
  ],
  guards: ['schedule.test.ts', 'schedule.components.test.tsx'],
};
