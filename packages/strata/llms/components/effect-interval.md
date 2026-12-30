# EffectInterval

> A variant’s effect against the control: the estimate, its interval and where it sits against no change, in words and on a line through zero.

Import: `import { EffectInterval } from '@iluisa/strata/kit';` · Specialist component: reach for the core set first. · Category: Data display.

## When to use it
- An experiment result per variant, stacked on a shared range.

## Use something else when
- For one current value. → `StatTile` ([card](stat-tile.md))

## Variants
- `domain`: Share one range across rows so several variants line up.
- `format`: A signed percentage by default; pass one for an absolute difference.
- `level`: The interval’s confidence level, 0.95 by default.

## States
- interval above no change
- interval below no change
- interval includes no change

## Do
- Name the variant, the control and the metric in `label` ("B vs A, start rate").
- Stack one per variant with a shared `domain`.

## Don't
- Colour the interval by direction; the words say it.
- Show a result before the experiment’s checks pass; show the reason instead.

## Accessibility
- A `<figure>` named by its label and described by the sentence; the drawing is hidden from assistive technology.

## Props

| Component | Prop | Type | Default | Notes |
|---|---|---|---|---|
| EffectInterval | `label` (required) | `string` |  | The variant and metric ("B vs A, start rate"). |
| EffectInterval | `estimate` (required) | `number` |  | The estimated effect: a difference, or a relative lift as a fraction (0.032 for +3.2%). |
| EffectInterval | `low` (required) | `number` |  |  |
| EffectInterval | `high` (required) | `number` |  |  |
| EffectInterval | `level` | `number` | `0.95` | The interval's confidence level, as a fraction. 0.95 by default. |
| EffectInterval | `domain` | `[number, number]` |  | The drawn range. Defaults to the interval and zero, padded, symmetric about zero. Share it across rows so they line up. |
| EffectInterval | `format` | `((n: number) => string)` | `signedPercent` | How a value is written. Defaults to a signed percentage. |
| EffectInterval | `className` | `string` | `''` |  |

## Example

The code the site runs on its EffectInterval page (`#/effect-interval`).

```tsx
import { EffectInterval } from '@iluisa/strata/kit';

const DOMAIN: [number, number] = [-0.1, 0.1];

/** Two variants against A on one shared range: one clear of no change, one not. */
export default function VariantsAgainstControl() {
  return (
    <div className="page-content-read space-y-4">
      <EffectInterval label="B vs A, start rate" estimate={0.032} low={-0.005} high={0.069} domain={DOMAIN} />
      <EffectInterval label="C vs A, start rate" estimate={0.058} low={0.021} high={0.095} domain={DOMAIN} />
    </div>
  );
}
```
