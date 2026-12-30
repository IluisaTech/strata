# DateInput

> A date typed by segment or picked from a calendar; the value is an ISO date.

Import: `import { DateInput } from '@iluisa/strata/kit/datetime';` · Core component. · Category: Forms.

## When to use it
- Any date a person enters: an expiry, a start, a cut-off.
- Put it in a Field. Import it from @iluisa/strata/kit/datetime, which loads only where it is used.
- Set minValue and maxValue; a date outside them is kept and explained, never moved.

## Use something else when
- For a date a person reads; that is a Timestamp. → `Timestamp` ([card](timestamp.md))
- For a from–to period. → `DateRangeInput` ([card](date-range-input.md))
- For a page or panel whose job is choosing a day (a schedule, a booking); draw the grid in the page. → `Calendar` ([card](calendar.md))

## It replaces
- `<Input type="date">`: the browser's field differs in every browser and cannot mark unavailable days; DateInput is the same everywhere.

## Variants
- `value / defaultValue`: The date, controlled or not, as `'YYYY-MM-DD'`; `onChange` gets the whole date or `''`, never a partial one.
- `minValue / maxValue`: A date outside the range is kept, marked invalid and named in the message ("Pick a date on or after Jan 1, 2026").
- `isDateUnavailable`: Single days that cannot be chosen; typed, they are refused with "<date> is not available; pick another date".
- `granularity="minute"`: The date-time picker (also `hour`, `second`): hour and minute segments follow the date, the zone is named after them, and the value is zoned (`'2026-11-02T14:05:00+01:00[Europe/Madrid]'`). No separate DateTimeInput.
- `timeZone / disambiguation`: The zone the time is in (defaults to the viewer's, always named). A time in a spring-forward gap moves forward and the field says so; one in a fall-back overlap is the first, and the field offers the second. `reject` refuses both.
- `hourCycle`: 12 or 24 hours; defaults to the locale's.
- `calendar={false}`: A bare typed field, for a date the person knows by heart.
- `name / form / required`: Submits the ISO date in a form; a refused submit says "Enter a date" or "Enter a whole date".
- `locale / firstDayOfWeek`: Segment order and month names (`en-GB` is day, month, year) and the calendar's first column.

## States
- empty (placeholder segments)
- filled
- focus-within (accent border and halo; the segment being typed is inverted)
- partial (shown as "Enter a whole date" once focus leaves)
- invalid (danger border, the message under the field)
- calendar open (the button takes the open fill)
- narrower than its value (the segments never shrink or overlap; the value scrolls, as in a native input, and the segment being typed scrolls into view)
- read only
- disabled

## Do
- Put it in a `Field` so the label, help and error are wired for you.
- Keep the value an ISO string end to end; the day has no time zone.
- Let the field say what is wrong; pass `Field error` only for a reason the field cannot know.

## Don't
- Clamp or rewrite what someone typed; the field keeps it and says why it is wrong.
- Add a placeholder like "mm/dd/yyyy"; the empty segments already show the order.
- Squeeze a date-time field below its value in a form row (about 17rem in en-US with the zone and the calendar button); give it the wider column.
- Use a native date input next to it; one date control per surface.

## Accessibility
- The field is a `group` named by the `Field` label; each part is a `spinbutton` with its own name ("month, Expires"), and the literals between them are hidden. A press on the label focuses the first part.
- The calendar button is "Choose date" with `aria-haspopup="dialog"`; the popover is the kit's non-modal `Popover` (layer stack: Escape closes only it, also inside a `Dialog`), titled "Choose date", and focus opens on the picked day (else today).
- Validity: the parts carry `aria-invalid` and `aria-describedby` points at the message (`role="alert"`); the hidden input carries the same sentence as its custom validity, so a form submit is refused with it.
- Field: Digits. Fill the segment and move on to the next one when it is full.
- Field: Up arrow. Steps the segment up (an empty segment starts at today's).
- Field: Down arrow. Steps the segment down.
- Field: Right arrow. Moves to the next segment.
- Field: Left arrow. Moves to the previous segment.
- Field: Backspace. Clears the last digit of the segment, then the segment; the value is empty until the date is whole again.
- Field: Alt+Down arrow. Opens the calendar on the picked day (else today).
- Date and time: Digits. Fill the date, then the hour and minute; A or P sets the half of the day. The value is zoned.
- Date and time: Right arrow. Moves on through the date into the time.
- Date and time: Backspace. Clears the last segment; the value is empty until the date and time are whole again.
- Calendar popover: Escape. Closes the calendar without picking; focus goes back to the calendar button. Inside a dialog, the dialog stays open.
- Calendar popover: Enter. Picks the day, closes the calendar and puts focus back on the calendar button.
- With a time, picking a day keeps the time; when the time is empty, focus goes to the hour so it is typed next. The zone after the segments is read with the field ("Time zone Europe/Madrid, GMT+1"), and a clock-change note is a `status` line tied to the field.
- Deviation from the APG date picker dialog: the popover is non-modal and has no OK or Cancel; a pick commits and closes, Escape cancels (the kit's Popover contract).

## Props

| Component | Prop | Type | Default | Notes |
|---|---|---|---|---|
| DateInput | `value` | `string` |  | The value. At `granularity="day"` an ISO date (`'YYYY-MM-DD'`); otherwise a zoned ISO date-time (`'2026-11-02T14:05:00+01:00[Europe/Madrid]'`; an instant such as `'2026-11-02T13:05:00Z'` is read too and placed in `timeZone`). `''` for none. Controlled; pass `defaultValue` instead for an uncontrolled field. |
| DateInput | `defaultValue` | `string` |  | The first value of an uncontrolled field, in the same shape. Also what `form.reset()` puts back. |
| DateInput | `onChange` | `((iso: string) => void)` |  | Called with the value once every segment is filled (and the year has four digits), and with `''` when the field is cleared or stops being whole. Never called with a partial value. A value outside `minValue`/`maxValue`, or unavailable, is passed on and the field says why it is wrong; the form refuses it. With a time, the value is always zoned, with seconds. |
| DateInput | `minValue` | `string` |  | The earliest value allowed: an ISO date, or (with a time) a zoned ISO date-time. An earlier typed value is kept and marked invalid, never clamped. |
| DateInput | `maxValue` | `string` |  | The latest value allowed: an ISO date (that whole day counts), or (with a time) a zoned ISO date-time. |
| DateInput | `isDateUnavailable` | `((iso: string) => boolean)` |  | Dates inside the range that still cannot be chosen. Called with each date as an ISO date. |
| DateInput | `granularity` | `'day' \| 'hour' \| 'minute' \| 'second'` |  | `day` (the default) for a date; `hour`, `minute` or `second` for a date and a time (the date-time picker). |
| DateInput | `timeZone` | `string` |  | With a time: the IANA zone the time is in (`'Europe/Madrid'`). Defaults to the viewer's; it is named after the segments either way. |
| DateInput | `disambiguation` | `'compatible' \| 'earlier' \| 'later' \| 'reject'` |  | With a time: how a wall time inside a clock change becomes an instant. `compatible` (default) moves a time in the spring-forward gap forward by the gap and says so, and takes the first of two in a fall-back overlap (the field offers the second); `reject` refuses both with a message. |
| DateInput | `hourCycle` | `12 \| 24` |  | With a time: 12 or 24 hours. Defaults to the locale's. |
| DateInput | `firstDayOfWeek` | `WeekDay` |  | The calendar's first column. Defaults to the locale's. |
| DateInput | `locale` | `string` |  | A BCP 47 locale for the segment order, the month names and the week start. Defaults to the page's. |
| DateInput | `calendar` | `boolean` | `true` | Shows the calendar button and its popover; `false` is a bare typed field. |
| DateInput | `name` | `string` |  | Submits the ISO value under this name in a `<form>`. |
| DateInput | `form` | `string` |  | The id of a `<form>` the field belongs to when it is not inside it. |
| DateInput | `required` | `boolean` |  | The form refuses an empty field ("Enter a date"). Inside a `Field`, the field's `required` applies. |
| DateInput | `disabled` | `boolean` |  | Nothing can be typed or picked. |
| DateInput | `readOnly` | `boolean` |  | The value is shown and focusable but cannot change. |
| DateInput | `autoFocus` | `boolean` |  | Focuses the first segment on mount. |
| DateInput | `aria-label` | `string` |  | The field's name when it is not inside a `Field` and no visible label names it. |
| DateInput | `aria-labelledby` | `string` |  | The id of a visible label, when it is not inside a `Field`. |
| DateInput | `aria-describedby` | `string` |  | Ids of more text that describes the field. |
| DateInput | `onBlur` | `(() => void)` |  | Called when focus leaves the field and its popover. |
| DateInput | `className` | `string` |  | Layout only, on the outer box. |

## Example

The code the site runs on its DateInput page (`#/date-input`), which has 1 more.

```tsx
import { useState } from 'react';
import { Field } from '@iluisa/strata/kit';
import { DateInput } from '@iluisa/strata/kit/datetime';

export default function InAField() {
  const [expires, setExpires] = useState('2026-12-31');
  return (
    <div className="page-content-read grid grid-cols-2 gap-4">
      <Field label="Expires" help="Tokens stop working at the end of this day.">
        <DateInput value={expires} onChange={setExpires} minValue="2026-06-15" maxValue="2027-06-15" />
      </Field>
      <Field label="Start">
        <DateInput defaultValue="" calendar={false} />
      </Field>
    </div>
  );
}
```
