# DateRangeInput

> A from–to period, typed or picked on two months, with presets; the value is two ISO dates.

Import: `import { DateRangeInput } from '@iluisa/strata/kit/datetime';` · Core component. · Category: Forms.

## When to use it
- Any period a person enters: a report range, a billing period, a maintenance window.
- Put it in a Field. Import it from @iluisa/strata/kit/datetime.
- Use presets="past" for history and "future" for plans; set maxSpan when the period has a limit, and longer presets are disabled with the reason.
- Use allowOpenEnd for a period that may run until further notice.

## Use something else when
- For a single day. → `DateInput` ([card](date-input.md))
- For a period a person reads; that is two Timestamps. → `Timestamp` ([card](timestamp.md))

## It replaces
- two DateInputs side by side: nothing checks the end against the start or limits the span; DateRangeInput does both and says why.

## Variants
- `value / defaultValue`: `{ start: 'YYYY-MM-DD', end: 'YYYY-MM-DD' }`; a side not set is `''`. `onChange` gets the same shape, never a partial date.
- `presets`: `'past'` (Today, Yesterday, Last 7 days, Last 30 days, This month, Last month, This quarter, Year to date), `'future'` (Today, Tomorrow, Next 7 days, Next 30 days, End of month), or your own `{ label, range }` list.
- `maxSpan`: `{ days: 366 }`: longer presets are disabled with the reason, and while picking, days too far from the first pick cannot end the period.
- `allowOpenEnd`: An empty end is allowed (an open-ended period); the end is read as "end (optional)".
- `minValue / maxValue / isDateUnavailable`: As `DateInput`; a period that breaks one is kept and the field says why.
- `name`: Submits the period as an ISO 8601 interval: `YYYY-MM-DD/YYYY-MM-DD` (start/end), or `YYYY-MM-DD/..` when open.

## States
- empty
- start only
- whole period
- end before start ("End is before start")
- too long ("Pick at most N days")
- popover open (presets and two months; the pending span drawn, the committed one selected)
- read only
- disabled

## Do
- Use it wherever a form asks for a from and a to; it stops an end before the start and offers the common periods.
- Convert to instants with `toInterval(range, zone)` when you query: the end becomes the next day's midnight, across a clock change.
- Pick presets that match the screen: `past` for reports and logs, `future` for schedules.

## Don't
- Put two `DateInput`s side by side for a period.
- Swap or clamp what someone typed; the field says what is wrong.
- Use it for a time window of minutes or hours; that is `TimeRangePicker`.

## Accessibility
- One `group` named by the label holds two segment groups, "<label> start" and "<label> end"; Left and Right cross between them, and typing a whole start goes on into the end.
- The button is "Choose dates"; the popover is the kit's non-modal `Popover` (layer stack: Escape closes only it). Focus opens on the presets, a `listbox` with `aria-activedescendant`; the active preset is `aria-selected`, a preset that breaks a rule is `aria-disabled` and described by its reason.
- The grid is `Calendar`'s (APG date grid) over two months; only the committed period is `aria-selected`, the pending span is drawn but not announced as selected.
- Field: Digits. Fill the start; typing goes on into the end.
- Field: Right arrow at the end of the start. Crosses into the end.
- Field: Alt+Down arrow. Opens the presets and the calendar; focus starts on the presets.
- Presets: Down arrow. Moves to the next preset.
- Presets: Up arrow. Moves to the previous preset.
- Presets: End. Moves to the last preset.
- Presets: Home. Moves to the first preset.
- Presets: Enter. Picks the preset, closes the popover and puts focus back on the calendar button.
- Presets: Space. Picks the preset, like Enter.
- Presets: Tab. Moves on to the month buttons, then the grid.
- Grid: Enter (first). Sets the start and moves focus to the next day, so the span shows; the span follows focus until the end is picked. A one-day period is Enter, Left arrow, Enter.
- Grid: Enter (second). Sets the end, commits the period, closes the popover and puts focus back on the calendar button.
- Grid: Space. Picks, like Enter.
- Grid: Escape. Closes without changing the period, also mid-pick; focus goes back to the calendar button. Inside a dialog, the dialog stays open.
- Popover: Escape. Closes the calendar without picking; focus goes back to the calendar button. Inside a dialog, the dialog stays open.

## Props

| Component | Prop | Type | Default | Notes |
|---|---|---|---|---|
| DateRangeInput | `value` | `DateRange` |  | The period: `{ start, end }` ISO dates, end inclusive; `''` for a side not set. Controlled; pass `defaultValue` for an uncontrolled field. |
| DateRangeInput | `defaultValue` | `DateRange` |  | The first period of an uncontrolled field. |
| DateRangeInput | `onChange` | `((range: DateRange) => void)` |  | Called with the period whenever a side becomes whole or empty; each side is a whole ISO date or `''`, never partial. A period that breaks a rule is passed on and the field says why; the form refuses it. |
| DateRangeInput | `presets` | `'past' \| 'future' \| DatePreset[]` |  | Presets in the popover: `'past'` (Today … Year to date), `'future'` (Today … End of month), your own list, or none. |
| DateRangeInput | `maxSpan` | `{ days: number; }` |  | The longest period allowed, counting both ends (`{ days: 366 }`). Longer presets are disabled; while picking, days too far from the first pick cannot end it. |
| DateRangeInput | `allowOpenEnd` | `boolean` |  | An empty end is allowed: an open-ended period ("End date (optional)"). |
| DateRangeInput | `minValue` | `string` |  | The earliest day allowed, as an ISO date. |
| DateRangeInput | `maxValue` | `string` |  | The latest day allowed, as an ISO date. |
| DateRangeInput | `isDateUnavailable` | `((iso: string) => boolean)` |  | Days that cannot start or end the period, and that a picked period cannot cross. Called with each day as an ISO date. |
| DateRangeInput | `firstDayOfWeek` | `WeekDay` |  | The calendar's first column. Defaults to the locale's. |
| DateRangeInput | `locale` | `string` |  | A BCP 47 locale. Defaults to the page's. |
| DateRangeInput | `timeZone` | `string` |  | The IANA zone whose "today" the presets count from. Defaults to the viewer's. |
| DateRangeInput | `name` | `string` |  | Submits the period as an ISO 8601 interval under this name. |
| DateRangeInput | `form` | `string` |  | The id of a `<form>` the field belongs to when it is not inside it. |
| DateRangeInput | `required` | `boolean` |  | The form refuses an empty start ("Enter a start date"). Inside a `Field`, the field's `required` applies. |
| DateRangeInput | `disabled` | `boolean` |  | Greys out both ends and the calendar button; nothing can be typed or picked. |
| DateRangeInput | `readOnly` | `boolean` |  | Shows the value and keeps it focusable, but it cannot be changed. |
| DateRangeInput | `aria-label` | `string` |  | The field's name when it is not inside a `Field`. |
| DateRangeInput | `aria-describedby` | `string` |  | Ids of more text that describes the field. |
| DateRangeInput | `onBlur` | `(() => void)` |  | Called when focus leaves the field and its popover. |
| DateRangeInput | `className` | `string` |  | Layout only, on the outer box. |

## Example

The code the site runs on its DateRangeInput page (`#/date-range-input`), which has 2 more.

```tsx
import { useState } from 'react';
import { Field } from '@iluisa/strata/kit';
import { DateRangeInput, type DateRange } from '@iluisa/strata/kit/datetime';

export default function APastPeriod() {
  const [period, setPeriod] = useState<DateRange>({ start: '2026-06-01', end: '2026-06-15' });
  return (
    <div className="page-content-read">
      <Field label="Period" help="Up to 31 days.">
        <DateRangeInput value={period} onChange={setPeriod} presets="past" maxSpan={{ days: 31 }} />
      </Field>
    </div>
  );
}
```
