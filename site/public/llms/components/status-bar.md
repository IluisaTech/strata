# StatusBar

> A set counted by state in one bar, with a dot, word and count legend that can filter.

Import: `import { StatusBar } from '@iluisa/strata/kit';` · Core component. · Category: Status.

## When to use it
- A rollout, a fleet or a queue, where the split by state is the point.
- Pass onSelect when choosing a state filters the list below it.

## Use something else when
- For each unit by name and position. → `UnitGrid` ([card](unit-grid.md))
- For one value against a limit. → `Meter` ([card](meter.md))

## Variants

### StatusBar
- `StatusBar selected`: With `onSelect`: the chosen legend word is underlined in ink, as a chosen tab is; the other bar segments step back to 70% and keep their colour.
- `StatusBar phone="compact"`: Below `sm` the legend is one line of dots and counts for the states with members; the words move into each entry's name and tooltip.
- `StatusBarSegment short`: The phone legend's word after the count ("2 attention"); below `sm` the legend is count first and compact.
- `StatusBar onSelect + selected`: Choosing a segment filters what it counts; choosing it again passes `null`.
- `StatusBar legend={false}`: The bar alone, on a card; its segment names still say every count.
- `StatusBar showZero`: Lists zero-count states in the legend; they are never drawn in the bar.
- `StatusBar size="sm" | "md"`: `sm` on a card, `md` under a page heading.
- `StatusBarSegment tone`: The kit state whose tone a segment takes when the word's own mapping is wrong here.

### UptimeBar
- `UptimeSegment state`: up, degraded, down, or idle (no calls, drawn as the strong edge rather than a tone).

## States

### StatusBar
- StatusBar empty (total 0, a sunken bar named "none")
- StatusBar segment chosen (others dimmed)

### UptimeBar
- UptimeBar up / degraded / down / idle

## Do

### StatusBar
- Pass states or server words to `StatusBar`; `statusOf` maps them and the tone is the state's.
- Name what is counted in `label`: "Rollout of 16 products", "CPU", "Anthropic, last 3 days".

### UptimeBar
- Write each `UptimeSegment.label` as a full sentence fragment: "Oct 7: up, 99.9% answered".

## Don't
- Pass a colour; tones come from the state map.
- Draw a sliver for a zero; `StatusBar` leaves it out.
- Use a pie or a hand-drawn bar for a share of a whole.

## Accessibility

### StatusBar
- `StatusBar` is a list named by `label`; every segment has a name that starts with its words on screen, like "Blocked 2 of 16", and the legend list is named "<label>, by state".
- With `onSelect`, the legend entries are the keyboard targets (buttons with `aria-pressed`); the bar's segment buttons answer the pointer and are `tabIndex={-1}`.

### UptimeBar
- `UptimeBar` is one `role="img"` whose `aria-label` reads every segment in words; colour never carries the state alone.

## Props

| Component | Prop | Type | Default | Notes |
|---|---|---|---|---|
| StatusBar | `segments` (required) | `StatusBarSegment[]` |  | One entry per state with its count, in the order the bar and the legend draw them. A zero-count segment is left out of the bar. |
| StatusBar | `label` (required) | `string` |  | What is being counted, for assistive technology ("Rollout of 16 products"). |
| StatusBar | `total` | `number` |  | Defaults to the sum of the counts. |
| StatusBar | `legend` | `boolean` | `true` | `false`: the bar alone (a card). The bar's names still say every count. |
| StatusBar | `showZero` | `boolean` | `false` | Show zero-count states in the legend (never in the bar). |
| StatusBar | `size` | `'sm' \| 'md'` | `'md'` | `sm` for a card, `md` under a page heading. |
| StatusBar | `selected` | `string \| null` | `null` | The chosen segment's `state`, when the bar drives a filter. |
| StatusBar | `onSelect` | `((state: string \| null) => void)` |  | Choosing the chosen segment again passes `null` (show everything). |
| StatusBar | `legendExtra` | `ReactNode` |  | A control at the end of the legend's row, such as a related filter ("Alerts 2"). Putting it in the legend rather than beside the bar lets the bar span its card. |
| StatusBar | `phone` | `'compact'` |  | `compact`: below `sm` the legend is one line of dots and counts for the states that have members, and each word moves into the entry's accessible name and tooltip, so a long legend does not wrap. From `sm` up it is the full legend. |
| StatusBar | `className` | `string` | `''` |  |

## Example

The code the site runs on its StatusBar page (`#/status-bar`), which has 1 more.

```tsx
import { useState } from 'react';
import { StatusBar } from '@iluisa/strata/kit';

export default function RolloutThatFilters() {
  const [selected, setSelected] = useState<string | null>(null);
  return (
    <div className="page-content-read">
      <StatusBar
        label="Rollout of 16 products"
        total={16}
        selected={selected}
        onSelect={setSelected}
        segments={[
          { state: 'up_to_date', count: 12, label: 'Up to date' },
          { state: 'upgrading', count: 1, label: 'Upgrading' },
          { state: 'blocked', count: 2, label: 'Blocked' },
          { state: 'pinned', count: 1, label: 'Pinned' },
        ]}
      />
    </div>
  );
}
```
