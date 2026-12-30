# Toolbar

> A row of actions above a table or an editor: the first few as buttons, the rest in one ⋯ menu.

Import: `import { Toolbar } from '@iluisa/strata/kit';` · Core component. · Category: Actions.

## When to use it
- Actions on a table or an editor, beside a filter or a search.
- Mark at most one action primary; order the rest by how often they are used.

## Use something else when
- For the page's own primary action; it belongs on the heading. → `PageHeading` ([card](page-heading.md))
- For a form footer. → `FormActions` ([card](form-actions.md))

## It replaces
- `PageActions`: folded in 0.2.0; primary + secondary[] become actions[] with one primary.
- A hand-laid flex row of buttons over a table: the overflow menu and arrow-key movement come with Toolbar.

## Variants
- `overflow="menu"`: The first `visible` actions (highest `priority` first) are buttons; the rest go into ⋯. The row also folds to its container: lowest `priority` first, the later one between equals; the primary never folds.
- `ToolbarAction.priority`: How long an action stays a button when the row is short of room; higher stays longer.
- `overflow="wrap"`: Every action is a button and the row wraps.
- `align`: `end` (default), `start`, or `between` with a filter on the left.

## States
- all visible
- with overflow
- folded to a narrow container
- disabled with reason
- one primary

## Do
- Mark at most one action `primary`; it is drawn last, at the row's end, the same place as the primary in `FormActions` and in a dialog's footer.
- Order actions by how often they are used.

## Don't
- Put the page's primary action here; it belongs on the `PageHeading`.

## Accessibility
- `role="toolbar"` named by `label`, one Tab stop (roving tabindex, as SummaryBars): Tab enters at the control used last, ← → Home End move between its controls. A field in `children` keeps its own Tab stop.
- The overflow is a menu button named "More actions: <label>".

## Props

| Component | Prop | Type | Default | Notes |
|---|---|---|---|---|
| Toolbar | `label` (required) | `string` |  | Names the toolbar for assistive technology: "Table actions". |
| Toolbar | `actions` (required) | `ToolbarAction[]` |  | The actions, in order. The first `visible` are buttons (one may be `primary`, which counts toward `visible` and is drawn last); with `overflow="menu"` the rest go into a ⋯ menu. |
| Toolbar | `overflow` | `'menu' \| 'wrap'` | `'menu'` | `menu` (default): the rest go into one ⋯ menu, and the row folds to fit its container. `wrap`: every action is a button, wrapping. |
| Toolbar | `visible` | `number` | `3` | At most how many actions are buttons before the ⋯ menu (the highest `priority` first); fewer when the container is narrow. |
| Toolbar | `align` | `'start' \| 'end' \| 'between'` | `'end'` | `start`, `end` (default) or `between` (the children on the left, the actions on the right). |
| Toolbar | `size` | `'sm' \| 'md'` | `'sm'` | The buttons' size: `sm` (default) or `md`. |
| Toolbar | `children` | `ReactNode` |  | Content before the actions (a search field, a filter); with `align="between"` it takes the left. |
| Toolbar | `className` | `string` | `''` |  |
| Toolbar | `id` | `string` |  | The toolbar's id, for an element that points at it. |
| Toolbar | `aria-controls` | `string` |  | The region the toolbar acts on: an editor's text. |

## Taste rules that name it
- T-16 Folded names are deprecated: The 30 names folded in 0.2.0 still render, but new code uses their replacement. `DEPRECATIONS` in `@iluisa/strata/kit` lists every one. Some examples (see TASTE.md).
- T-34 Buttons name the action; one primary per page: A button label is the verb and the object ("Create bucket", "Delete 3 files"). A page has one primary action, in its `PageHeading`. Every other action is secondary. A dialog's confirm comes from `Dialog`. In a row of buttons the primary is last, at the trailing end: `FormActions`, a dialog's footer and `Toolbar` all draw it there.

## Example

The code the site runs on its Toolbar page (`#/toolbar`), which has 1 more.

```tsx
import { Plus } from 'lucide-react';
import { Toolbar } from '@iluisa/strata/kit';

export default function AboveATable() {
  return (
    <Toolbar
      label="Bucket actions"
      align="end"
      actions={[
        { label: 'Import', onSelect: () => {} },
        { label: 'Export', onSelect: () => {} },
        { label: 'Lifecycle rules', onSelect: () => {} },
        {
          label: 'Delete selected',
          onSelect: () => {},
          tone: 'danger',
          disabled: true,
          disabledReason: 'Select a bucket first',
        },
        {
          label: 'New bucket',
          onSelect: () => {},
          primary: true,
          icon: <Plus aria-hidden className="h-4 w-4" />,
        },
      ]}
    />
  );
}
```
