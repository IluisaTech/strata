# Meter

> How much of a limit is used, with the figure in words beside the bar.

Import: `import { Meter } from '@iluisa/strata/kit';` · Core component. · Category: Status.

## When to use it
- A quota, a share or a spend limit: one value against one maximum.
- Mark a guarantee (guaranteed), lent capacity (lent) or alert thresholds (marks).

## Use something else when
- For a set counted by state. → `StatusBar` ([card](status-bar.md))
- For progress of a transfer. → `Progress` ([card](progress.md))
- For a value over time. → `LineChart` ([card](line-chart.md))

## Variants
- `Meter warnAt`: The fraction from which the bar turns warning (0.8 by default); it is danger at the limit.
- `Meter guaranteed`: A share: an ink mark at the guarantee, and use past it as the borrowed stretch, hatched warning; being past the mark is never danger.
- `Meter lent`: Unused share that others use now, a dashed outline after the use.
- `Meter marks (MeterMark)`: Alert ticks at 50 / 75 / 100% and a `kind: "limit"` line, each labelled under the bar.

## States
- Meter neutral
- Meter warning (from warnAt)
- Meter danger (at the limit)
- Meter borrowed past the guarantee
- Meter lent
- Meter with alert marks and a limit line

## Do
- Name what is counted in `label`: "Rollout of 16 products", "CPU", "Anthropic, last 3 days".
- Write `Meter.valueText` with the unit: "6.5 of 8 cores".
- Give a share `Meter` `formatValue` so its description has the unit.

## Don't
- Pass a colour; tones come from the state map.
- Use a pie or a hand-drawn bar for a share of a whole.

## Accessibility
- With `onSelect`, the legend entries are the keyboard targets (buttons with `aria-pressed`); the bar's segment buttons answer the pointer and are `tabIndex={-1}`.
- `Meter` is `role="meter"` with `aria-valuemin`, `aria-valuemax`, `aria-valuenow` and `aria-valuetext`; it is named by `label` only when `label` is a string.
- With `guaranteed`, `lent` or `marks`, the `Meter` is described in words ("Guaranteed 64 GPUs. 8 GPUs borrowed. mark 75% at $375"); the hatch and the dashes differ by pattern, not colour alone.

## Props

| Component | Prop | Type | Default | Notes |
|---|---|---|---|---|
| Meter | `label` (required) | `ReactNode` |  | The meter's name, shown above the bar. When it is plain text it is also the bar's accessible name; otherwise pass `ariaLabel`. |
| Meter | `value` (required) | `number` |  | The amount used, in the same units as `max`. The bar is clamped to the track; at or past `max` it turns to danger. |
| Meter | `max` (required) | `number` |  | The full amount the bar stands for. A `max` of 0 draws an empty bar. |
| Meter | `valueText` (required) | `string` |  | The words beside the label and for assistive technology ("6.5 of 8 cores"). |
| Meter | `ariaLabel` | `string` |  | The meter's name when `label` is not plain text (a visually hidden label, say). |
| Meter | `warnAt` | `number` | `0.8` | The fraction from which the bar reads as a warning. |
| Meter | `guaranteed` | `number` |  | The guaranteed share: a mark, and use past it drawn as the borrowed stretch. |
| Meter | `lent` | `number` |  | Unused share lent to others now: a dashed stretch after the use. |
| Meter | `marks` | `MeterMark[]` |  | Alert ticks and a limit line, labelled under the bar. |
| Meter | `formatValue` | `((v: number) => string)` | `String` | Writes amounts in the description ("64 GPUs"). |
| Meter | `className` | `string` | `''` |  |

## Example

The code the site runs on its Meter page (`#/meter`), which has 2 more.

```tsx
import { Meter } from '@iluisa/strata/kit';

export default function Quota() {
  return (
    <div className="page-content-read space-y-3">
      <Meter label="CPU" value={2.5} max={8} valueText="2.5 of 8 cores" />
      <Meter label="Memory" value={14} max={16} valueText="14Gi of 16Gi" />
    </div>
  );
}
```
