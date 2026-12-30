# OutlineTree

> Reorder the layers of a page within and between regions.

Import: `import { OutlineTree } from '@iluisa/strata/kit';` · Specialist component: reach for the core set first. · Category: Navigation.

## When to use it
- Use it when people need to select, rename or move items in a hierarchy.

## Use something else when
- For a flat list of items. → `List` ([card](list.md))

## Variants
- `OutlineTree nodes selectedId onSelect onMove`: Default. Selection follows the focus; the caller applies `onMove(id, { parentId, index })`.
- `canMove`: The rules (a region that takes pictures only, a full region, a locked template block): return true or the reason, which is shown under the row and announced.
- `onRename onDelete`: F2 renames an item's outline label in place; Delete removes it. Locked items refuse with their `lockedReason`.
- `moveTargets rowActions`: A ⋯ menu on each item: "Move to <place>" (refused places disabled with the reason) and the caller's actions (Duplicate, Hide).
- `expanded onExpandedChange`: Hold which rows are open; absent, every row starts open.

## States
- default
- selected
- focus-visible
- collapsed group
- empty group
- hidden item
- locked item
- changed (edited edge)
- flagged
- renaming
- dragging with a drop line
- drop refused with its reason
- move refused (keyboard)

## Do
- Name the tree for what it lists ("Layers", "Sections").
- Give every refusal a reason a person can act on: "Aside takes pictures only".
- Keep a group's rows in the order they appear on the page.

## Don't
- Make groups movable; a region belongs to its page's template. Move what is inside it.
- Use it for a flat ordered list; that is `List reorderable`.

## Accessibility
- `role="tree"` named by `label`, one Tab stop; rows are `treeitem` with `aria-level`, `aria-posinset`, `aria-setsize`, `aria-expanded` and `aria-selected`.
- ↑ ↓ Home End move between rows, → opens or goes to the first child, ← closes or goes to the parent, Enter activates, F2 renames, Delete removes, Shift+F10 or the menu key opens the row menu.
- Alt+↑ / Alt+↓ move the focused item one place, and at a group's edge into the nearest group beyond that takes it; the focus stays on it. The move is announced: "Hero, moved to 2 of 4 in Main". A refusal is announced assertively.
- Hidden, locked, changed and flagged rows say so in the row's description, not by colour alone.

## Props

| Component | Prop | Type | Default | Notes |
|---|---|---|---|---|
| OutlineTree | `label` (required) | `string` |  | The tree's accessible name: "Layers". |
| OutlineTree | `nodes` (required) | `OutlineNode[]` |  |  |
| OutlineTree | `selectedId` (required) | `string \| null` |  |  |
| OutlineTree | `onSelect` (required) | `(id: string) => void` |  |  |
| OutlineTree | `onMove` (required) | `(id: string, to: OutlineTarget) => void` |  | An item moved: `index` counts the target group's items after the item left its old place. |
| OutlineTree | `onActivate` | `((id: string) => void)` |  | Enter on a row (open its properties, scroll the canvas to it). |
| OutlineTree | `expanded` | `ReadonlySet<string>` |  | Expanded groups and items, by id. Absent: every row starts expanded and the tree keeps its own. |
| OutlineTree | `onExpandedChange` | `((next: Set<string>) => void)` |  |  |
| OutlineTree | `canMove` | `((id: string, to: OutlineTarget) => string \| true)` |  | True, or why not ("Aside takes pictures only"). Default: any unlocked item anywhere. |
| OutlineTree | `onRename` | `((id: string, label: string) => void)` |  | F2 renames (an item's label in the outline, not its content). |
| OutlineTree | `onDelete` | `((id: string) => void)` |  | Delete removes. |
| OutlineTree | `moveTargets` | `((id: string) => (OutlineTarget & { label: string; })[])` |  | The row menu's "Move to" places. |
| OutlineTree | `rowActions` | `((node: OutlineNode) => OutlineRowAction[])` |  | More row menu actions. |
| OutlineTree | `className` | `string` | `''` |  |

## Example

The code the site runs on its OutlineTree page (`#/outline-tree`), which has 1 more.

```tsx
import { useState } from 'react';
import { OutlineTree, type OutlineNode } from '@iluisa/strata/kit';

const initial: OutlineNode[] = [
  { id: 'hero', label: 'Hero', kind: 'item', locked: true, lockedReason: 'Part of the template' },
  { id: 'story', label: 'Customer story', kind: 'item', hidden: true },
  { id: 'plans', label: 'Plans', kind: 'item', changed: true },
  { id: 'photo', label: 'Team photo', kind: 'item', flagged: 'Add a description' },
];

export default function PageLayers() {
  const [items, setItems] = useState(initial);
  const [selected, select] = useState<string | null>('plans');
  return <OutlineTree label="Page layers" selectedId={selected} onSelect={select}
    nodes={[{ id: 'main', kind: 'group', label: 'Main', children: items }]}
    onMove={(id, target) => setItems((current) => {
      const moved = current.find((item) => item.id === id);
      if (!moved) return current;
      const next = current.filter((item) => item !== moved);
      next.splice(target.index, 0, moved);
      return next;
    })}
    onRename={(id, label) => setItems((current) => current.map((item) => item.id === id ? { ...item, label } : item))}
    rowActions={(node) => [{ label: node.hidden ? 'Show on page' : 'Hide from page',
      onSelect: () => setItems((current) => current.map((item) => item.id === node.id ? { ...item, hidden: !item.hidden } : item)),
    }]} />;
}
```
