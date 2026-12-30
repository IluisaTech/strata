# Calendar

> One month of days to pick one from, drawn in the page; the value is an ISO date.

Import: `import { Calendar } from '@iluisa/strata/kit/datetime';` · Core component. · Category: Forms.

## When to use it
- A page or panel whose job is choosing a day: a schedule, a booking, an on-call rota.
- Import it from @iluisa/strata/kit/datetime; mark days that cannot be picked with isDateUnavailable.

## Use something else when
- For a date in a form; DateInput opens this calendar from its field. → `DateInput` ([card](date-input.md))
- For a period. → `DateRangeInput` ([card](date-range-input.md))

## It replaces
- a grid of buttons built by hand: it misses the arrow keys, the week start of the reader's locale and the reason a day is unavailable.

## Variants
- `value / defaultValue`: The picked day, controlled or not, as `'YYYY-MM-DD'`; `onChange` gets the same shape.
- `minValue / maxValue`: Days outside the range are disabled and the month buttons stop at the bounds.
- `isDateUnavailable`: Days inside the range that still cannot be picked (a holiday, a full day): struck through, reachable, never picked.
- `firstDayOfWeek / locale`: The first column and the month and weekday names; both default to the page locale.
- `readOnly / disabled`: Read only browses months without picking; disabled does neither.

## States
- default
- today (heavier weight, underlined, `aria-current="date"`)
- selected (the one accent fill)
- focus-visible (accent ring)
- disabled (outside min/max, faint)
- unavailable (struck through, read as "Unavailable")
- read only
- disabled calendar

## Do
- Pass dates as ISO strings and keep them as strings; the day has no time zone.
- Name it with `aria-label` or `aria-labelledby`; the month shown is added to the name.
- Use `isDateUnavailable` for single days and min/max for ranges.

## Don't
- Use it for a date the person mostly knows (a birth date); that is a `DateInput`.
- Convert values through `Date` and back; a midnight in one zone is the previous day in another.
- Colour a day to carry meaning; today, selected and unavailable each have a non-colour mark.

## Accessibility
- The WAI-ARIA APG date picker grid (https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/examples/datepicker-dialog/): a `grid` of `gridcell`s with one Tab stop (roving tabindex) on the focused day; previous and next month are buttons before it.
- Each day is named in full ("Wednesday, December 16, 2026"), with "selected" or "Today" added; a disabled day is `aria-disabled`, an unavailable one is also described as "Unavailable".
- The month shown is announced when it changes; the weekday letters are hidden from assistive tech (the day names carry the weekday).
- Grid: Right arrow. Moves to the next day.
- Grid: Left arrow. Moves to the previous day.
- Grid: Down arrow. Moves to the same day next week.
- Grid: Up arrow. Moves to the same day last week.
- Grid: Page down. Moves to the same day next month, and shows that month.
- Grid: Page up. Moves to the same day last month.
- Grid: Shift+Page down. Moves to the same day next year.
- Grid: Shift+Page up. Moves to the same day last year.
- Grid: Home. Moves to the first day of the week.
- Grid: End. Moves to the last day of the week.
- Grid: Enter. Picks the day that has focus.
- Grid: Space. Picks the day that has focus.
- Deviation: the wrapper is React Aria's `role="application"` region named "<label>, <month>", and the weekday header cells carry no `abbr`.

## Props

| Component | Prop | Type | Default | Notes |
|---|---|---|---|---|
| Calendar | `value` | `string` |  | The picked day as an ISO date (`'YYYY-MM-DD'`), `''` for none. Controlled; pass `defaultValue` instead for an uncontrolled calendar. |
| Calendar | `defaultValue` | `string` |  | The first picked day of an uncontrolled calendar, as an ISO date. |
| Calendar | `onChange` | `((iso: string) => void)` |  | Called with the picked day as an ISO date. |
| Calendar | `minValue` | `string` |  | The earliest day that can be picked, as an ISO date. Days before it are disabled and the previous-month button stops at its month. |
| Calendar | `maxValue` | `string` |  | The latest day that can be picked, as an ISO date. |
| Calendar | `isDateUnavailable` | `((iso: string) => boolean)` |  | Days inside the range that still cannot be picked (a holiday, a full day). Called with each day as an ISO date. |
| Calendar | `firstDayOfWeek` | `WeekDay` |  | The first column of the week. Defaults to the locale's (`mon` for `en-GB`, `sun` for `en-US`). |
| Calendar | `locale` | `string` |  | A BCP 47 locale for the month names, the weekday letters and the week start. Defaults to the page's (`KitProvider` or the browser). |
| Calendar | `aria-label` | `string` |  | The calendar's name, when no visible label names it. The month shown is added after it ("Due date, December 2026"). |
| Calendar | `aria-labelledby` | `string` |  | The id of a visible label that names the calendar. |
| Calendar | `autoFocus` | `boolean` |  | Moves focus into the grid (onto the picked day, else today) when the calendar mounts. |
| Calendar | `disabled` | `boolean` |  | Nothing can be picked and the month cannot change. |
| Calendar | `readOnly` | `boolean` |  | The month can change but no day can be picked. |
| Calendar | `timeZone` | `string` |  | The IANA zone whose "today" is marked. Defaults to the viewer's. |
| Calendar | `className` | `string` |  | Layout only, on the outer box. |

## Example

The code the site runs on its Calendar page (`#/calendar`).

```tsx
import { useState } from 'react';
import { Calendar } from '@iluisa/strata/kit/datetime';

const weekend = (iso: string) => [0, 6].includes(new Date(`${iso}T00:00:00Z`).getUTCDay());

export default function PickADay() {
  const [day, setDay] = useState('2026-06-17');
  return <Calendar value={day} onChange={setDay} minValue="2026-06-01" maxValue="2026-07-31" isDateUnavailable={weekend} firstDayOfWeek="mon" />;
}
```
