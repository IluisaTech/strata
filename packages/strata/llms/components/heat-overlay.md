# HeatOverlay

> Where people clicked inside an element, drawn over it in one hue, with a table of regions one press away.

Import: `import { HeatOverlay } from '@iluisa/strata/kit';` · Specialist component: reach for the core set first. · Category: Data display.

## When to use it
- Clicks inside a slot or a section, per variant, on an experiment or analytics page.

## Use something else when
- For a distribution over time. → `LineChart` ([card](line-chart.md))

## Variants
- `grid`: Counts per cell, rows top to bottom; a 3 × 3 grid names regions in words ("Top left").
- `defaultView="table"`: Open on the table, for a narrow panel or a report.

## States
- no clicks (says so; no overlay)
- overlay
- table

## Do
- Name what is counted and over what time in `label`.
- Draw it over the element itself or a screenshot of it, so position means something.

## Don't
- Colour a region as good or bad; intensity is opacity of `--chart-1`.
- Use it for counts over time; that is a `HeatmapChart`.

## Accessibility
- A `<figure>` named by its label, with a sentence giving the total and the busiest region.
- The overlay is hidden from assistive technology; the "Table" button (`aria-pressed`) shows every counted region with its count and share.

## Props

| Component | Prop | Type | Default | Notes |
|---|---|---|---|---|
| HeatOverlay | `label` (required) | `string` |  | What the counts are ("Clicks on the pricing hero, last 14 days"). The figure's name. |
| HeatOverlay | `grid` (required) | `number[][]` |  | Counts per cell, rows top to bottom, each row left to right. Rows may differ in length; missing cells count 0. |
| HeatOverlay | `children` (required) | `ReactNode` |  | The element the counts are drawn over. It sets the overlay's size. |
| HeatOverlay | `formatValue` | `ValueFormat` | `formatNumber` | The unit of a count, for the readout and the table. Defaults to plain numbers. |
| HeatOverlay | `defaultView` | `'overlay' \| 'table'` | `'overlay'` | Open on the table rather than the overlay. |
| HeatOverlay | `className` | `string` | `''` |  |

## Example

The code the site runs on its HeatOverlay page (`#/heat-overlay`).

```tsx
import { HeatOverlay } from '@iluisa/strata/kit';

const GRID = [
  [3, 1, 0, 0],
  [12, 6, 2, 1],
  [48, 21, 4, 0],
  [2, 1, 0, 0],
];

export default function ClicksOnAHero() {
  return (
    <div className="page-content-read">
      <HeatOverlay label="Clicks on the home hero, last 14 days" grid={GRID}>
        <div className="flex h-48 flex-col justify-center gap-3 bg-panel p-6">
          <p className="text-title text-ink">Ship it today</p>
          <p className="text-body text-ink-muted">Push the app; the rest comes with it.</p>
          <span className="w-fit rounded-md border border-edge px-3 py-1 text-small text-ink">Request access</span>
        </div>
      </HeatOverlay>
    </div>
  );
}
```
