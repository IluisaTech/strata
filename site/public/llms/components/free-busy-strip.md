# FreeBusyStrip

> When the people in a meeting are busy on one day, the chosen slot outlined and the times everyone is free to pick.

Import: `import { FreeBusyStrip } from '@iluisa/strata/kit/datetime';` · Specialist component: reach for the core set first. · Category: Data display.

## When to use it
- Under the time fields of a meeting form, so a pick fills them.
- Import it from @iluisa/strata/kit/datetime; freeSlots gives the suggestions, tentative counting as busy.

## Use something else when
- For one person's day with titles. → `EventCalendar` ([card](event-calendar.md))

## It replaces
- a list of everyone's events: it shares more than free/busy should and leaves the reader to find the gap.

## Variants
- `chosen`: The slot being planned, outlined; the head says "Everyone is free then" or "Someone is busy then".
- `suggestions + onPick`: Times from `freeSlots(people.map((p) => p.busy), day, 7, { length, notBefore: now })`, each a button; the picked one is pressed. A click on a track picks that time too.
- `hours / step`: The working hours shown (default 8–18) and what a click rounds down to (default 30 minutes).
- `state`: `loading` pulses the rows; `error` says so with Try again (`onRetry`).
- `headEnd`: Your own controls in the head: a day stepper or a date field.

## States
- ready
- chosen slot free
- chosen slot in conflict (danger outline and verdict)
- loading
- error with Try again
- no people ("No one to check yet.")
- no suggestions ("No time everyone is free in working hours")

## Do
- Count tentative blocks as busy, as the suggestions do.
- Put it under the time fields of a meeting form, so a pick fills them.
- Offer the next free times across several days, not only today.

## Don't
- Show event titles; free/busy shares only when, not what.
- Use it for one person's day; EventCalendar shows that.

## Accessibility
- The rows are a `table` named "Busy times on Wed, Dec 2"; each person is a `rowheader` and their track a `cell` read as words ("busy 09:00–10:00, busy 13:00–14:00 (maybe)" or "free").
- The verdict is a `status` line; the error is an `alert`.
- Suggestions are a `group` named "Suggested times" of buttons with `aria-pressed`; a track click is a pointer shortcut for the same choice.

## Props

| Component | Prop | Type | Default | Notes |
|---|---|---|---|---|
| FreeBusyStrip | `day` (required) | `ScheduleInstant` |  | The day shown. |
| FreeBusyStrip | `people` (required) | `readonly FreeBusyPerson[]` |  |  |
| FreeBusyStrip | `hours` | `readonly [number, number]` | `[8, 18]` | Working hours shown, [startHour, endHour). Default 8–18. |
| FreeBusyStrip | `chosen` | `{ start: ScheduleInstant; end: ScheduleInstant; } \| null` |  | The chosen slot, outlined. |
| FreeBusyStrip | `suggestions` | `readonly Date[]` |  | Times everyone is free (from `freeSlots`), offered as buttons. |
| FreeBusyStrip | `onPick` | `((start: Date) => void)` |  | A suggestion or a track was picked. Absent, the strip only shows. |
| FreeBusyStrip | `step` | `number` | `30` | Minutes a track click rounds down to. Default 30. |
| FreeBusyStrip | `state` | `'ready' \| 'loading' \| 'error'` | `'ready'` | `loading` keeps the rows and pulses the tracks; `error` says so with Try again. |
| FreeBusyStrip | `onRetry` | `(() => void)` |  |  |
| FreeBusyStrip | `noSuggestionsText` | `string` | `'No time everyone is free in working hours'` | Said when there are no suggestions. Default "No time everyone is free in working hours". |
| FreeBusyStrip | `headEnd` | `ReactNode` |  | Your own controls in the head row (day stepping, a date field). |
| FreeBusyStrip | `title` | `string` | `'Find a time'` | The strip's heading. Default "Find a time". |
| FreeBusyStrip | `className` | `string` | `''` |  |

## Example

The code the site runs on its FreeBusyStrip page (`#/free-busy-strip`).

```tsx
import { useState } from 'react';
import { FreeBusyStrip, freeSlots, type FreeBusyPerson } from '@iluisa/strata/kit/datetime';

const at = (d: number, h: number, m = 0) => new Date(2026, 11, d, h, m).toISOString();
const PEOPLE: FreeBusyPerson[] = [
  { id: 'me', name: 'You', busy: [{ start: at(2, 9), end: at(2, 10) }, { start: at(2, 13), end: at(2, 14) }] },
  { id: 'lee', name: 'Lee Wong', busy: [{ start: at(2, 10), end: at(2, 11, 30), tentative: true }] },
  { id: 'sam', name: 'Sam Ortiz', busy: [{ start: at(2, 15), end: at(2, 17) }] },
];
const DAY = new Date(2026, 11, 2);
const SUGGESTED = freeSlots(PEOPLE.map((p) => p.busy), DAY, 5, { length: 30, notBefore: new Date(2026, 11, 2, 8).getTime(), limit: 4 });

export default function FindATime() {
  const [start, setStart] = useState(new Date(2026, 11, 2, 11));
  return (
    <FreeBusyStrip day={DAY} people={PEOPLE} chosen={{ start, end: new Date(start.getTime() + 30 * 60_000) }}
      suggestions={SUGGESTED} onPick={setStart} />
  );
}
```
