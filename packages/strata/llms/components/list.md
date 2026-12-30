# List

> Records as rows with one action each. Presets fill the lead for attention, checks, diffs and feeds; it groups, reorders and draws its own states.

Import: `import { List } from '@iluisa/strata/kit';` · Core component. · Category: Data display.

## When to use it
- Scanning down one column and acting on one row: what needs you, checks, a plan, activity.
- Pick the preset for the lead; give every row at most one action.
- Pass state for loading, empty, error and denied; it draws them in its own frame.

## Use something else when
- For comparing records across fields. → `DataTable` ([card](data-table.md))
- For one record's facts. → `KeyValues` ([card](key-values.md))

## It replaces
- `AttentionList`: folded in 0.2.0: preset="attention".
- `CheckList`: folded in 0.2.0: preset="checks" (state → check, detail → meta).
- `DiffRows`: folded in 0.2.0: preset="diff".
- `ReorderList`: folded in 0.2.0: reorderable onReorder.
- `OfferList`: folded in 0.2.0: facts in meta, the pick in action.
- Local inbox and feed rows: preset="feed" and grouped.

## Variants
- `preset="attention"`: What needs the reader, worst first: a tone dot.
- `preset="checks"`: Steps that pass, fail, are waived or under way.
- `preset="diff"`: What a change does: + ~ − with the title in mono.
- `preset="feed"`: Who did what, when: an initial and the time.
- `grouped`: Rows under their `group` heading, in first-seen order.
- `reorderable`: Up and down buttons; `onReorder` gets the new order.
- `state`: Placeholder rows, and the empty, error and denied messages in the frame.

## States
- ready
- loading (lead dot, title and meta bars)
- refreshing
- stale
- empty
- error
- denied
- grouped
- reorderable

## Do
- Give every row at most one action.
- Name the list with `label`; it is the list's accessible name.
- Use `href` for a row that opens something.

## Don't
- Use it to compare records across fields; that is a `DataTable`.
- Build a local inbox or feed row; pick the preset.

## Accessibility
- A `ul` named by `label`; each preset's mark is read as a word ("Failed:") before the title.
- Reorder buttons are named "Move <title> up/down" and disabled at the ends.
- Owning its state, it sets `aria-busy` and renders one visually hidden status; placeholder rows are inert.

## Props

| Component | Prop | Type | Default | Notes |
|---|---|---|---|---|
| List | `items` (required) | `ListItem[]` |  | The rows, in display order. Each `id` must be unique. |
| List | `label` (required) | `string` |  | Names the list for assistive technology: "Needs you", "Checks". |
| List | `preset` | `'feed' \| 'attention' \| 'checks' \| 'diff'` |  | How each row's lead is filled from its item: `attention` (a tone dot from `tone`), `checks` (a mark from `check`), `diff` (+ ~ − from `change`, the title in mono) or `feed` (an initial from `actor`, the time `at` at the right). Without a preset the lead is `lead` as given, or a tone dot when the item has `tone`. |
| List | `grouped` | `boolean` | `false` | Group rows under their `group` heading, in first-seen order. |
| List | `reorderable` | `boolean` | `false` | Up and down buttons on each row; `onReorder` gets the new order of ids. |
| List | `onReorder` | `((ids: string[]) => void)` |  | Called with every row's id in the new order after an up or down press. The list does not reorder `items` itself. |
| List | `dense` | `boolean` | `false` | Tighter rows, for a list inside a box beside other content. |
| List | `state` | `KitState` |  | The list's state; inside an `AsyncRegion` the region's is used when unset. |
| List | `error` | `unknown` |  | The read failed: the list shows the failure, with Retry when `onRetry` is set, in place of its rows. |
| List | `onRetry` | `(() => void)` |  | Called by the Retry button shown with a failed read. |
| List | `empty` | `ReactNode` |  | What to say when there are no rows. A bare string is fine. |
| List | `placeholderRows` | `number` | `4` | How many placeholder rows `state="loading"` draws. |
| List | `className` | `string` | `''` |  |

## Taste rules that name it
- T-16 Folded names are deprecated: The 30 names folded in 0.2.0 still render, but new code uses their replacement. `DEPRECATIONS` in `@iluisa/strata/kit` lists every one. Some examples (see TASTE.md).
- T-25 The plane rule: most content sits on the canvas: Five things may draw a bordered plane (see TASTE.md).
- T-26 A top-level table is boxed: A table at the top level of a page is boxed: border, 8px radius and surface fill, scrolling inside the box. Inside a `Surface`, a split, a dialog, a drawer, a popover or a menu, it runs to that container's edges. `DataTable` and `List` do this for you.
- T-27 Settings groups follow their content: On a settings page (see TASTE.md).

## Example

The code the site runs on its List page (`#/list`), which has 2 more.

```tsx
import { Button, List } from '@iluisa/strata/kit';

export default function Presets() {
  return (
    <div className="grid grid-cols-2 gap-x-10 gap-y-8">
      <List
        label="Needs you"
        preset="attention"
        items={[
          {
            id: '1',
            title: 'Approve deploy to prod',
            meta: 'payments · requested by Ada',
            tone: 'warning',
            href: '#/',
            action: <Button size="sm">Review</Button>,
          },
          {
            id: '2',
            title: 'Credentials expire in 6 days',
            meta: 'registry-pull',
            tone: 'danger',
            href: '#/',
          },
          {
            id: '3',
            title: 'New member waiting',
            meta: 'lee@example.com',
            tone: 'info',
            href: '#/',
          },
        ]}
      />
      <List
        label="Checks"
        preset="checks"
        items={[
          { id: '1', title: 'Build', meta: '1 min 12 s', check: 'passed' },
          { id: '2', title: 'Secret scan', meta: '1 finding in config/prod.yaml', check: 'failed' },
          { id: '3', title: 'Licence review', meta: 'waived by Grace', check: 'waived' },
          { id: '4', title: 'Integration tests', check: 'checking' },
        ]}
      />
      <List
        label="Plan"
        preset="diff"
        items={[
          { id: '1', title: 'service/payments', meta: '3 replicas', change: 'added' },
          { id: '2', title: 'config/invoices', meta: 'memory 2Gi → 4Gi', change: 'changed' },
          { id: '3', title: 'job/nightly-export', change: 'removed' },
        ]}
      />
      <List
        label="Activity"
        preset="feed"
        items={[
          {
            id: '1',
            title: 'Pushed 3 commits to main',
            meta: 'payments',
            actor: 'Ada Lovelace',
            at: '4 min ago',
          },
          {
            id: '2',
            title: 'Opened a pull request',
            meta: 'invoices #142',
            actor: 'Grace Hopper',
            at: '1 h ago',
          },
          { id: '3', title: 'Rotated the deploy token', actor: 'Lee Wong', at: 'yesterday' },
        ]}
      />
    </div>
  );
}
```
