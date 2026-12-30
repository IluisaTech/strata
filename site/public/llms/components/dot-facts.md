# DotFacts

> Two to five short facts in one line, split by dots.

Import: `import { DotFacts } from '@iluisa/strata/kit';` · Core component. · Category: Data display.

## When to use it
- The line under a name: a kind, a region, an age.
- Lead with a StatusTag when the state matters most; empty facts drop out, so pass them as they are.
- wrap lets the line break inside a narrow card.

## Use something else when
- For more facts, or facts that need labels. → `KeyValues` ([card](key-values.md))
- For a kind shown as a tag. → `TypeTag` ([card](type-tag.md))

## It replaces
- Facts joined with " · " by hand: separators, empty facts and wrapping are handled once in DotFacts.

## Variants
- `items`: Strings or nodes; empty ones are dropped with their separator. `{ fact, className, attrs }` puts classes (e.g. `sm:hidden`) or `data-*` hooks on one run.
- `wrap`: A card's facts line: a fact longer than the whole line wraps inside itself instead of overflowing the card.

## States
- one line (every "·" shown)
- wrapped (the run that starts each line hides its "·")
- a run hidden at this width (skipped; the next visible run keeps its "·")

## Do
- Use it for every user-visible facts line that can wrap at 390 px.
- Pass `wrap` when a single fact can be wider than its container.

## Don't
- Hand-join facts with " · " in a line that can wrap; the "·" ends or starts a line.
- Glue the "·" to the previous fact; every wrapped line then ends on one.
- Use it for titles, tooltips or aria labels; plain " · " text is right there.

## Accessibility
- The visible "·" is a decorative pseudo-element; each run after the first carries an `sr-only` "· " so the text reads and copies as "a · b".
- Line starts are measured from client rects and only toggle `visibility`, so they never move a line break.

## Props

| Component | Prop | Type | Default | Notes |
|---|---|---|---|---|
| DotFacts | `items` (required) | `(ReactNode \| DotFact)[]` |  | The facts, in order. Empty ones (`null`, `false`, `''`) are dropped with their "·". |
| DotFacts | `wrap` | `boolean` | `false` | Let a fact longer than the whole line wrap inside itself (a card's facts line). Off: every fact is one unbreakable run. |

## Example

The code the site runs on its DotFacts page (`#/dot-facts`), which has 2 more.

```tsx
import { DotFacts } from '@iluisa/strata/kit';

export default function FactsLine() {
  return (
    <DotFacts
      className="text-small text-ink-muted"
      items={['eu-west-1', '3 replicas', 'v1.4.2', 'deployed 4 min ago']}
    />
  );
}
```
