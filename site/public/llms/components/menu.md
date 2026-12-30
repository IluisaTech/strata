# Menu

> A list of actions on a trigger: a button, or a right-click on a region. Items as data or as MenuItem children.

Import: `import { Menu } from '@iluisa/strata/kit';` · Core component. · Category: Actions.

## When to use it
- A row or a page has more actions than fit as buttons.
- Say why an item is off with reason rather than hiding it.
- Put the destructive item last, after a separator.
- Use trigger="context" for a right-click menu on a canvas or a row; it also opens with Shift+F10.

## Use something else when
- For a row of actions above a table. → `Toolbar` ([card](toolbar.md))
- For a small control surface that is not a list of actions. → `Popover` ([card](popover.md))
- For picking a value in a form. → `Select` ([card](select.md))

## It replaces
- `MenuButton`: folded in 0.2.0; Menu takes the same children, or items as data.
- ActionMenu / ActionMenuTrigger / ActionMenuButton: not exported; a custom trigger is Menu's trigger prop.
- Local onContextMenu menus: trigger="context" brings positioning, Escape and focus return.

## Variants

### Menu
- `trigger="button"`: A ⋯ or labelled button opens it.
- `trigger="context"`: A right-click, Shift+F10 or the context-menu key on the children opens it at the pointer.
- `items`: Actions as data, with `separator` between groups.
- `submenu`: An action with `items` opens one level of submenu beside its row (Style ▸).
- `checked`: An action that is on or off reads as a checkbox row with a check (the current style, Bold).
- `keepOpen`: With `checked`: a pick toggles the row and the menu stays open, for picking several in one visit (a board's filters, a task's labels). Escape or a press outside closes it.

### ContextMenu
- `ContextMenu`: The context panel opened in code at a point (`at`), for a surface that reads its own right-clicks: an editor, a canvas.

## States
- closed
- open
- item disabled with reason
- danger item
- submenu open
- item checked

## Do
- Put destructive items last, after a separator.
- Say why an item is off with `reason` rather than hiding it.

## Don't
- Put a form or a picker in a menu; that is a `Popover`.
- Make the context menu the only way to an action.
- Nest submenus more than one level.

## Accessibility
- WAI-ARIA menu button: focus moves to the first item; arrows, Home and End move; Escape and a pick return focus.
- A context region is focusable and opens with Shift+F10 or the context-menu key (`aria-keyshortcuts`). It keeps no `aria-expanded` or popup role of its own; given a `label` it is a named `group`, and the menu it opens is named by the same label.
- A submenu row is a `menuitem` with `aria-haspopup="menu"` and `aria-expanded`: → , Enter or Space open it on its first row, ← and Escape close it back onto the row; the menu around it stays open. A `checked` action is a `menuitemcheckbox` with `aria-checked`.

## Props

| Component | Prop | Type | Default | Notes |
|---|---|---|---|---|
| Menu | `trigger` | `'button' \| 'context'` | `'button'` | `button` (default): a button opens the menu. `context`: a right-click, Shift+F10 or the context-menu key on `children` opens it at the pointer; items must then come as `items`. |
| Menu | `items` | `MenuEntry[]` |  | The actions, as data. |
| Menu | `children` | `ReactNode` |  | `trigger="button"`: the items, as `MenuItem` and `MenuSeparator` elements. `trigger="context"`: the region a right-click opens it on. |
| Menu | `label` | `ReactNode` |  | `trigger="button"`: the trigger's label. Omit with `size="icon"` and an `aria-label`. |
| Menu | `icon` | `ReactNode` |  | `trigger="button"`: the trigger's glyph. Decorative; the trigger still needs `label` or `aria-label`. |
| Menu | `variant` | `ButtonVariant` | `'secondary'` | `trigger="button"`: the trigger's `Button` variant. Defaults to `secondary`. |
| Menu | `size` | `'icon' \| 'sm' \| 'md' \| 'icon-sm'` | `'md'` | `trigger="button"`: the trigger's `Button` size. Defaults to `md`. The icon sizes drop the chevron and need an `aria-label`. |
| Menu | `disabled` | `boolean` |  | `trigger="button"`: disables the trigger, so the menu cannot open. |
| Menu | `align` | `'start' \| 'end'` | `'start'` | Which edge of the trigger the panel lines up with: `start` (default) or `end`. |
| Menu | `side` | `'bottom' \| 'top' \| 'right'` | `'bottom'` | Which way the panel opens from the trigger. Defaults to `bottom`. |
| Menu | `aria-label` | `string` |  | The trigger's name (an icon trigger), or the context menu's. |
| Menu | `panelClassName` | `string` | `'w-56'` | The panel's minimum width. |

## Taste rules that name it
- T-14 Use the kit component when one covers the job: Never hand-roll markup the kit already covers. Pick from the 58-component core first (`llms.txt`); a specialist only when the core has nothing. These raw elements have kit components (see TASTE.md).
- T-16 Folded names are deprecated: The 30 names folded in 0.2.0 still render, but new code uses their replacement. `DEPRECATIONS` in `@iluisa/strata/kit` lists every one. Some examples (see TASTE.md).

## Example

The code the site runs on its Menu page (`#/menu`), which has 2 more.

```tsx
import { MoreHorizontal } from 'lucide-react';
import { Menu } from '@iluisa/strata/kit';

export default function ActionsAsData() {
  return (
    <div className="flex items-center gap-3">
      <Menu
        label="Deploy"
        items={[
          { label: 'Deploy to staging', onSelect: () => {} },
          {
            label: 'Deploy to prod',
            onSelect: () => {},
            disabled: true,
            reason: 'Needs an approval',
          },
        ]}
      />
      <Menu
        size="icon"
        variant="ghost"
        aria-label="More actions"
        icon={<MoreHorizontal aria-hidden className="h-4 w-4" />}
        align="end"
        items={[
          { label: 'Rename', onSelect: () => {} },
          { label: 'Duplicate', onSelect: () => {}, shortcut: 'D' },
          'separator',
          { label: 'Delete', onSelect: () => {}, tone: 'danger' },
        ]}
      />
    </div>
  );
}
```
