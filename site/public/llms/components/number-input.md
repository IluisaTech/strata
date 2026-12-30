# NumberInput

> A number with its unit and limits, typed or stepped with the arrow keys.

Import: `import { NumberInput } from '@iluisa/strata/kit';` · Core component. · Category: Forms.

## When to use it
- A count, a size, a duration, a price or a share a person types.
- Give it the unit (duration, bytes, percent, or a word such as cores) so the value is stored in one unit and written in the one a person reads.
- Set min and max; a value outside them is brought inside on blur, or kept and explained with commit="validate".

## Use something else when
- For a number chosen by feel inside a range. → `Slider` ([card](slider.md))
- For text that happens to hold digits (an ID, a port list). → `Input` ([card](input.md))

## It replaces
- `<Input type="number">`: a native number field steps on the wheel and has no unit; NumberInput carries both.

## Variants
- `NumberInput min max step`: A count with bounds: replicas, retries, a port.
- `NumberInput unit="duration"`: The value is seconds, written "1h 30m"; "90m", "1.5h" and "2d 4h" are read.
- `NumberInput unit="bytes"`: The value is bytes, written "1.5 GiB"; "512Mi" (1024s) and "2 GB" (1000s) are read.
- `NumberInput unit="percent"`: The value is 0–100, written "50%".
- `NumberInput currency`: An amount of money in an ISO 4217 currency, written in the locale's notation.
- `NumberInput unit="cores"`: Any other word is drawn after the number and read with it ("8 cores").
- `NumberInput commit="validate"`: Keep an out-of-range value and say what is wrong, where snapping would hide a mistake (a budget).
- `NumberInput stepper={false}`: No − and +, for a value nobody steps (an amount of money).

## States
- Empty
- Typing (committed on Enter or blur)
- Not a number (kept, invalid, not committed)
- Out of range (snapped, or kept and invalid)
- At the minimum or maximum (− or + off)
- Disabled
- Read-only

## Do
- Store the canonical value (seconds, bytes) and let the control write it.
- Give `min` and `max` the server enforces.
- Put it in a `Field` for its label, help and error.

## Don't
- Use `Input type="number"`; it changes on the mouse wheel and reads the wrong separators.
- Clamp on every keystroke; clearing the box to type 12 must not become 1.
- Write the unit in the label and the box both.

## Accessibility
- It is `role="spinbutton"` with `aria-valuenow`, `aria-valuemin`, `aria-valuemax` and `aria-valuetext` in words ("1 hour 30 minutes", "1.5 gibibytes", "8 cores").
- The − and + buttons are named "Decrease" and "Increase" and are not Tab stops: the arrows do the same from the box.
- An invalid value sets `aria-invalid` and describes the box with the reason ("At most 7d").
- The mouse wheel never changes the value.

## Props

| Component | Prop | Type | Default | Notes |
|---|---|---|---|---|
| NumberInput | `value` (required) | `number \| null` |  | The value in its canonical unit (seconds for `duration`, bytes for `bytes`), or `null` when empty. |
| NumberInput | `onChange` (required) | `(value: number \| null) => void` |  | Called with the committed value: on a step, and on Enter or blur after typing. |
| NumberInput | `min` | `number` |  | The smallest value allowed. |
| NumberInput | `max` | `number` |  | The largest value allowed. |
| NumberInput | `step` | `number` | `1` | One step (↑ ↓, − +), in the canonical unit. Default 1. |
| NumberInput | `largeStep` | `number` |  | One large step (Page Up, Page Down). Default ten steps. |
| NumberInput | `unit` | `NumberUnit` |  | `duration`: seconds, written "1h 30m". `bytes`: bytes, written "1.5 GiB" (K M G T are powers of 1000, Ki Mi Gi Ti of 1024). `percent`: 0–100, written "50%". Any other word is drawn after the number ("cores") and read with it. |
| NumberInput | `currency` | `string` |  | An ISO 4217 currency ("USD"): the value is written and read as money. |
| NumberInput | `decimals` | `number` |  | Digits after the point. Default: as many as `step` has (none for a whole step). |
| NumberInput | `locale` | `string` |  | A BCP 47 locale for the digits and separators. Default: the reader's. |
| NumberInput | `commit` | `'snap' \| 'validate'` | `'snap'` | `snap` (default): bring a typed value inside the range and onto the step. `validate`: keep it and say what is wrong. |
| NumberInput | `stepper` | `boolean` | `true` | Show the − and + buttons. Default `true`. |
| NumberInput | `name` | `string` |  | Posts the canonical value under this name in a form. |
| NumberInput | `id` | `string` |  | The input's id; a surrounding Field supplies one. |
| NumberInput | `disabled` | `boolean` | `false` | Off: no typing or steps, and skipped by Tab. |
| NumberInput | `readOnly` | `boolean` | `false` | Shown and focusable, but not editable; the steppers are off. |
| NumberInput | `required` | `boolean` |  | A form can't submit it empty. |
| NumberInput | `placeholder` | `string` |  | A hint shown while empty; not a label. |
| NumberInput | `aria-label` | `string` |  | Its name when no visible label names it. |
| NumberInput | `aria-labelledby` | `string` |  | The id of the element that names it. |
| NumberInput | `aria-describedby` | `string` |  | The ids of the elements that describe it (hint, error). |
| NumberInput | `invalid` | `boolean` | `false` | Marks it invalid from outside (a server error). |
| NumberInput | `className` | `string` | `''` |  |

## Example

The code the site runs on its NumberInput page (`#/number-input`), which has 1 more.

```tsx
import { useState } from 'react';
import { Field, NumberInput } from '@iluisa/strata/kit';

export default function UnitsAndLimits() {
  const [ttl, setTtl] = useState<number | null>(604800);
  const [disk, setDisk] = useState<number | null>(20 * 1024 ** 3);
  const [cores, setCores] = useState<number | null>(4);
  return (
    <div className="page-content-read grid grid-cols-3 gap-4">
      <Field label="Cache lifetime">
        <NumberInput value={ttl} onChange={setTtl} unit="duration" min={0} max={604800} step={3600} />
      </Field>
      <Field label="Disk">
        <NumberInput value={disk} onChange={setDisk} unit="bytes" min={1024 ** 3} step={1024 ** 3} />
      </Field>
      <Field label="CPU">
        <NumberInput value={cores} onChange={setCores} unit="cores" min={1} max={64} />
      </Field>
    </div>
  );
}
```
