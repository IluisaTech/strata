# TimeInput

> A time of day typed by segment; the value is HH:mm, or HH:mm:ss with seconds.

Import: `import { TimeInput } from '@iluisa/strata/kit/datetime';` · Core component. · Category: Forms.

## When to use it
- A time of day with no date: a daily backup, office hours, a quiet period.
- Put it in a Field. Import it from @iluisa/strata/kit/datetime.
- Set hourCycle to match how your people read times; set minValue and maxValue for a window.

## Use something else when
- For a moment on a given day; use DateInput with granularity="minute". → `DateInput` ([card](date-input.md))
- For the zone the time is read in. → `TimeZoneSelect` ([card](time-zone-select.md))

## It replaces
- `<Input type="time">`: the browser's field differs in every browser and its hour cycle follows the device, not your app.

## Variants
- `value / defaultValue`: `'02:00'`, 24-hour, whatever the display; `onChange` gets the same, or `''`, never a partial time.
- `granularity`: `minute` (default), `second` (`HH:mm:ss`), or `hour`.
- `hourCycle`: 12 or 24; defaults to the locale's. In 12-hour locales an AM/PM segment follows.
- `minValue / maxValue`: Times outside are kept and marked ("Pick a time at or after 9:00 AM").

## States
- empty
- filled
- partial ("Enter a whole time" once focus leaves)
- invalid
- read only
- disabled

## Do
- Pair it with `TimeZoneSelect`, and say the next run in the viewer's zone with `nextOccurrence(time, zone)`.
- Keep the value a string end to end.

## Don't
- Use a native time input.
- Store a schedule time without its zone.

## Accessibility
- A `group` named by the `Field` label; hour, minute (second) and AM/PM are `spinbutton`s. No popover: typing is faster than a clock face.
- Field: Digits. Fill the hour and the minute; A or P sets the half of the day.
- Field: Up arrow. Steps the segment up.
- Field: Down arrow. Steps the segment down.
- Field: Right arrow. Moves to the next segment.
- Field: Left arrow. Moves to the previous segment.
- Field: Backspace. Clears the segment; the value is empty until the time is whole again.
- DST is the zone's: `nextOccurrence` places a 02:30 that a clock change skips at 03:30, and a repeated 02:30 at the first one.

## Props

| Component | Prop | Type | Default | Notes |
|---|---|---|---|---|
| TimeInput | `value` | `string` |  | The time as `HH:mm` (`'02:00'`), or `HH:mm:ss` with `granularity="second"`; `''` for none. Controlled; pass `defaultValue` for an uncontrolled field. |
| TimeInput | `defaultValue` | `string` |  | The first time of an uncontrolled field. Also what `form.reset()` puts back. |
| TimeInput | `onChange` | `((iso: string) => void)` |  | Called with the time once every segment is filled, and with `''` when it is cleared or stops being whole. Never a partial time. |
| TimeInput | `granularity` | `'hour' \| 'minute' \| 'second'` |  | `minute` (default) or `second`; `hour` shows the hour only and reports `HH:00`. |
| TimeInput | `hourCycle` | `12 \| 24` |  | 12 or 24 hours. Defaults to the locale's. |
| TimeInput | `minValue` | `string` |  | The earliest time allowed (`'09:00'`). An earlier typed time is kept and marked invalid. |
| TimeInput | `maxValue` | `string` |  | The latest time allowed (`'17:30'`). |
| TimeInput | `locale` | `string` |  | A BCP 47 locale for the segment order and the hour cycle. Defaults to the page's. |
| TimeInput | `name` | `string` |  | Submits the time under this name in a `<form>`. |
| TimeInput | `form` | `string` |  | The id of a `<form>` the field belongs to when it is not inside it. |
| TimeInput | `required` | `boolean` |  | The form refuses an empty field ("Enter a time"). Inside a `Field`, the field's `required` applies. |
| TimeInput | `disabled` | `boolean` |  | Nothing can be typed. |
| TimeInput | `readOnly` | `boolean` |  | The time is shown and focusable but cannot change. |
| TimeInput | `autoFocus` | `boolean` |  | Focuses the first segment on mount. |
| TimeInput | `aria-label` | `string` |  | The field's name when it is not inside a `Field`. |
| TimeInput | `aria-labelledby` | `string` |  | The id of a visible label, when it is not inside a `Field`. |
| TimeInput | `aria-describedby` | `string` |  | Ids of more text that describes the field (the next-occurrence line). |
| TimeInput | `onBlur` | `(() => void)` |  | Called when focus leaves the field. |
| TimeInput | `className` | `string` |  | Layout only, on the outer box. |

## Example

The code the site runs on its TimeInput page (`#/time-input`), which has 2 more.

```tsx
import { useState } from 'react';
import { Field } from '@iluisa/strata/kit';
import { TimeInput } from '@iluisa/strata/kit/datetime';

export default function TwelveHour() {
  const [at, setAt] = useState('14:30');
  return (
    <div className="page-content-read">
      <Field label="Daily backup at">
        <TimeInput value={at} onChange={setAt} hourCycle={12} />
      </Field>
    </div>
  );
}
```
