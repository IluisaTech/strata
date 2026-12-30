# LabelChip

> A label a person put on something: a coloured dot and its name on a quiet chip, in nine named colours.

Import: `import { LabelChip, LabelChips } from '@iluisa/strata/kit';` · Specialist component: reach for the core set first. · Category: Data display.

## When to use it
- For labels people make and colour themselves (a card's, a task's, a pull request's).
- LabelChips for a row of them, folding the rest into "+N".

## Use something else when
- For a state; that is StatusTag. → `StatusTag` ([card](status-tag.md))
- For a kind of thing; that is TypeTag. → `TypeTag` ([card](type-tag.md))

## It replaces
- a hand-coloured span: LabelChip keeps the colour on the kit's tokens in both themes and in forced colours.

## Variants
- `LabelChip name color`: One label. `color` is one of `LABEL_COLORS` (gray, red, orange, yellow, green, teal, blue, purple, pink); a stored value goes through `labelColor`.
- `LabelChips labels max`: A task's or a card's labels in a row, the rest folded into "+N" that names them.

## States
- Default
- Long name (cut with an ellipsis, the whole name on hover)
- Folded ("+N")
- Unknown colour (gray)

## Do
- Use it for labels people make and colour themselves.
- Keep the name short; the chip cuts a long one.
- Store the colour by its name, never a hex value.

## Don't
- Use it for a state: that is StatusTag.
- Use it for a kind of thing: that is TypeTag.
- Let the colour carry meaning the name does not.

## Accessibility
- The dot is hidden from assistive technology; the name is the label.
- "+N" is read as "2 more: Docs, Infra".
- In forced colours the chip keeps a border and the dot keeps its colour.

## Props

| Component | Prop | Type | Default | Notes |
|---|---|---|---|---|
| LabelChip | `name` (required) | `string` |  | The label's name, as the person wrote it. |
| LabelChip | `color` | `string` |  | One of the nine colours (`LABEL_COLORS`). A stored value is read with `labelColor`. Default `gray`. |
| LabelChip | `className` | `string` | `''` |  |
| LabelChips | `labels` (required) | `readonly { id?: string \| undefined; name: string; color?: string \| undefined; }[]` |  | The labels, in the order to draw them. `id` keys each one (its name when absent). |
| LabelChips | `max` | `number` | `3` | How many to draw before "+N". Default 3. |
| LabelChips | `className` | `string` | `''` |  |

## Example

The code the site runs on its LabelChip page (`#/label-chip`).

```tsx
import { LabelChip, LabelChips } from '@iluisa/strata/kit';

export default function Labels() {
  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap gap-2">
        <LabelChip name="Bug" color="red" />
        <LabelChip name="Design" color="purple" />
        <LabelChip name="Docs" color="blue" />
        <LabelChip name="Infra" color="teal" />
        <LabelChip name="Later" color="gray" />
      </div>
      <LabelChips max={2} labels={[{ name: 'Bug', color: 'red' }, { name: 'Release', color: 'orange' }, { name: 'Billing', color: 'yellow' }, { name: 'Q4', color: 'pink' }]} />
    </div>
  );
}
```
