# SettingRow

> One setting on a settings page: name, help and "Now: value · source" on the left, the control on the right, flush or boxed.

Import: `import { SettingRow, SettingRows } from '@iluisa/strata/kit';` · Specialist component: reach for the core set first. · Category: Forms.

## When to use it
- A settings page where a value can be inherited; say what is in force now and where it comes from.
- SettingRows variant="boxed" for a group in a bordered box; flush beside Switch rows.
- Pass a function child and spread the given ids on the control.

## Use something else when
- For an on/off setting that applies at once. → `Switch` ([card](switch.md))

## It replaces
- a hand-built flex row of label and control: SettingRow names and describes the control, and stacks by its own width.

## Variants
- `SettingRows variant="boxed"`: A settings group in a bordered box with the rows inset, as GitHub's settings pages draw every feature.
- `SettingRows variant="flush"`: Default. Rows straight on the page, beside the kit's own Switch rows.
- `SettingRow now source`: An inherited setting: "Now: 72 hours · from the organization".
- `SettingRow children as a function`: One control: spread what it is given so the label names it and the help describes it.

## States
- Default
- Inherited (Now · source)
- Disabled (words greyed; the control takes its own disabled)
- Narrow (stacked)

## Do
- Say what is in force now, and where it comes from, for anything that inherits.
- Keep the help to a constraint or a consequence; the concept belongs in the docs.
- Spread the given ids on a single control.

## Don't
- Build a settings row from your own flex row and labels.
- Use it for an on/off setting that takes effect at once: that is Switch.

## Accessibility
- The control is named by the label and described by the help and the "Now" line.
- A node child is a group with the same name and description.
- The row stacks by its own width, so it reads in order at any size.

## Props

| Component | Prop | Type | Default | Notes |
|---|---|---|---|---|
| SettingRow | `label` (required) | `ReactNode` |  | The setting's name. |
| SettingRow | `children` (required) | `ReactNode \| ((a11y: SettingControlA11y) => ReactNode)` |  | The control: a function given the ids to spread on it, or a node (a group of controls). |
| SettingRow | `help` | `ReactNode` |  | One line of guidance: a constraint or a consequence, not the concept. |
| SettingRow | `now` | `ReactNode` |  | The value in force now, drawn "Now: {now}". |
| SettingRow | `source` | `ReactNode` |  | Where `now` comes from ("from the organization", "default"), drawn after it. |
| SettingRow | `variant` | `'flush' \| 'boxed'` |  | `flush` (no inset) or `boxed` (inset, for a bordered list). Default: the `SettingRows` around it, else `flush`. |
| SettingRow | `disabled` | `boolean` | `false` | Greys the words; the control takes its own `disabled`. |
| SettingRow | `className` | `string` | `''` |  |
| SettingRows | `children` (required) | `ReactNode` |  |  |
| SettingRows | `variant` | `'flush' \| 'boxed'` | `'boxed'` | `boxed`: a bordered box with the rows inset. `flush` (default): on the page, no inset. |
| SettingRows | `className` | `string` | `''` |  |

## Example

The code the site runs on its SettingRow page (`#/setting-row`).

```tsx
import { useState } from 'react';
import { Select, SettingRow, SettingRows } from '@iluisa/strata/kit';

export default function Boxed() {
  const [wait, setWait] = useState('inherit');
  const [group, setGroup] = useState('inherit');
  return (
    <SettingRows variant="boxed">
      <SettingRow label="Release-age wait" help="Updates wait this long after a release." now="72 hours" source="from the organization">
        {(a11y) => (
          <Select {...a11y} value={wait} onChange={(e) => setWait(e.target.value)}>
            <option value="inherit">Use the organization's</option>
            <option value="24">24 hours</option>
            <option value="168">7 days</option>
          </Select>
        )}
      </SettingRow>
      <SettingRow label="Group updates" now="One pull request per package" source="default">
        {(a11y) => (
          <Select {...a11y} value={group} onChange={(e) => setGroup(e.target.value)}>
            <option value="inherit">Default</option>
            <option value="ecosystem">One per ecosystem</option>
          </Select>
        )}
      </SettingRow>
    </SettingRows>
  );
}
```
