# Pager

> Previous, next and the page number, under a list too long to show at once.

Import: `import { Pager } from '@iluisa/strata/kit';` · Core component. · Category: Navigation.

## When to use it
- A list too long to load at once, with a known page count.
- Put it under the list, right-aligned, and keep the list's height steady between pages.

## Use something else when
- For steps of a flow. → `Stepper` ([card](stepper.md))

## Variants
- `Pager`: Renders nothing when there is one page or none.

## States
- Pager first page (Prev disabled)
- Pager last page (Next disabled)
- Pager hidden (one page)

## Do
- Say what will appear here: "No access keys yet."

## Don't
- Centre a glyph over two grey lines.
- Offer more than one action in an empty state, or offer the heading's primary again beside it.
- Fence it in a border, a dashed box or a card, or push its action to the far right; the action sits at the left with the sentence.

## Accessibility
- `Pager` uses two kit ghost buttons, "← Prev" and "Next →", disabled at the ends, with "n / m" between them; it has no landmark or `aria-current` of its own.

## Props

| Component | Prop | Type | Default | Notes |
|---|---|---|---|---|
| Pager | `page` (required) | `number` |  | The current page, counting from 1. |
| Pager | `totalPages` (required) | `number` |  | How many pages there are. With one page or fewer the pager renders nothing. |
| Pager | `onChange` (required) | `(p: number) => void` |  | Called with the page to show when Prev or Next is pressed. The caller updates `page`. |
| Pager | `className` | `string` | `'mt-3'` | Its spacing. `mt-3` by default; a caller whose footer row already sets the gap passes `''`, or the two margins add up. |

## Taste rules that name it
- T-16 Folded names are deprecated: The 30 names folded in 0.2.0 still render, but new code uses their replacement. `DEPRECATIONS` in `@iluisa/strata/kit` lists every one. Some examples (see TASTE.md).
- T-17 One component, all its states: Every data-bearing component takes `state`, one of `ready`, `loading`, `refreshing`, `stale`, `empty`, `error` or `denied`. It can also inherit the state from `AsyncRegion`. The component draws that state inside its own frame. A page never writes `loading ? <Skeleton/> : <X/>` beside it.

## Example

The code the site runs on its Pager page (`#/pager`), which has 1 more.

```tsx
import { useState } from 'react';
import { Pager } from '@iluisa/strata/kit';

export default function Default() {
  const [page, setPage] = useState(1);
  return <Pager page={page} totalPages={8} onChange={setPage} />;
}
```
