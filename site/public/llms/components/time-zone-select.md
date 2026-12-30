# TimeZoneSelect

> An IANA time zone, found by city or by offset.

Import: `import { TimeZoneSelect } from '@iluisa/strata/kit/datetime';` · Core component. · Category: Forms.

## When to use it
- Any zone a person picks: a schedule's clock, a person's home zone, a report's day boundary.
- Put it in a Field. Import it from @iluisa/strata/kit/datetime.
- Store what onChange gives you: the current IANA id. An old stored name is shown as its current one.

## Use something else when
- For a time of day. → `TimeInput` ([card](time-input.md))

## It replaces
- a Select with a hand-made zone list: the list goes stale, misses offsets and old names; TimeZoneSelect reads the runtime's own list.

## Variants
- `value`: An IANA id (`'Europe/Madrid'`). A legacy alias (`'Asia/Calcutta'`) shows as its current id; an unknown one shows as stored and is marked invalid.

## States
- empty
- chosen ("Madrid (GMT+1)", without the id or "your zone", so it fits a form column)
- open (the viewer's zone and UTC first, then by offset)
- no match
- unknown stored zone
- disabled

## Do
- Use it for every zone field, beside `TimeInput` or `DateInput granularity="minute"`.
- Store the id it returns; offsets change with the season.

## Don't
- Ask for a zone as free text.
- Store an offset ("GMT+1") as a zone.

## Accessibility
- `SearchSelect`'s contract (the APG combobox): Enter or Down opens, typing filters, Up and Down move, Enter picks, Escape closes.
- Each option reads "Madrid (GMT+1)" with the id; the viewer's zone says ", your zone". Offsets are today's, and the control is described as such.
- Search matches the city, the id, or the offset ("+1", "GMT+5:30", "UTC-3").

## Props

| Component | Prop | Type | Default | Notes |
|---|---|---|---|---|
| TimeZoneSelect | `value` (required) | `string` |  | The zone as an IANA id (`'Europe/Madrid'`), `''` for none. A legacy alias (`'Asia/Calcutta'`) is shown as its current id; an unknown id is shown as typed and marked invalid. |
| TimeZoneSelect | `onChange` (required) | `(zone: string) => void` |  | Called with the picked zone's current IANA id, or `''` when cleared. |
| TimeZoneSelect | `aria-label` | `string` |  | The control's name, when no `Field` label names it. |
| TimeZoneSelect | `disabled` | `boolean` |  | Stops the list from opening. |
| TimeZoneSelect | `placeholder` | `string` | `'Choose a time zone'` | The closed control's text while nothing is chosen. Defaults to "Choose a time zone". |

## Example

The code the site runs on its TimeZoneSelect page (`#/time-zone-select`), which has 2 more.

```tsx
import { useState } from 'react';
import { Field } from '@iluisa/strata/kit';
import { TimeZoneSelect } from '@iluisa/strata/kit/datetime';

export default function InAField() {
  const [zone, setZone] = useState('Europe/Madrid');
  return (
    <div className="page-content-read">
      <Field label="Time zone" help="Schedules run on this zone's clock.">
        <TimeZoneSelect value={zone} onChange={setZone} />
      </Field>
    </div>
  );
}
```
