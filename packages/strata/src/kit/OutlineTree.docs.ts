import type { ComponentDoc } from './docs/types';

export const doc: ComponentDoc = {
  entry: 'OutlineTree',
  components: ['OutlineTree'],
  summary: 'A tree a person rearranges: a page\'s layers (regions holding blocks), a document\'s sections, a menu. Groups stay put and hold items; items move by Alt+↑/↓, by drag, or by the row menu\'s "Move to", each move checked by `canMove` and said in words.',
  variants: [
    { name: 'OutlineTree nodes selectedId onSelect onMove', use: 'Default. Selection follows the focus; the caller applies `onMove(id, { parentId, index })`.' },
    { name: 'canMove', use: 'The rules (a region that takes pictures only, a full region, a locked template block): return true or the reason, which is shown under the row and announced.' },
    { name: 'onRename onDelete', use: 'F2 renames an item\'s outline label in place; Delete removes it. Locked items refuse with their `lockedReason`.' },
    { name: 'moveTargets rowActions', use: 'A ⋯ menu on each item: "Move to <place>" (refused places disabled with the reason) and the caller\'s actions (Duplicate, Hide).' },
    { name: 'expanded onExpandedChange', use: 'Hold which rows are open; absent, every row starts open.' },
  ],
  states: ['default', 'selected', 'focus-visible', 'collapsed group', 'empty group', 'hidden item', 'locked item', 'changed (edited edge)', 'flagged', 'renaming', 'dragging with a drop line', 'drop refused with its reason', 'move refused (keyboard)'],
  do: [
    'Name the tree for what it lists ("Layers", "Sections").',
    'Give every refusal a reason a person can act on: "Aside takes pictures only".',
    'Keep a group\'s rows in the order they appear on the page.',
  ],
  dont: [
    'Make groups movable; a region belongs to its page\'s template. Move what is inside it.',
    'Use it for a flat ordered list; that is `List reorderable`.',
  ],
  a11y: [
    '`role="tree"` named by `label`, one Tab stop; rows are `treeitem` with `aria-level`, `aria-posinset`, `aria-setsize`, `aria-expanded` and `aria-selected`.',
    '↑ ↓ Home End move between rows, → opens or goes to the first child, ← closes or goes to the parent, Enter activates, F2 renames, Delete removes, Shift+F10 or the menu key opens the row menu.',
    'Alt+↑ / Alt+↓ move the focused item one place, and at a group\'s edge into the nearest group beyond that takes it; the focus stays on it. The move is announced: "Hero, moved to 2 of 4 in Main". A refusal is announced assertively.',
    'Hidden, locked, changed and flagged rows say so in the row\'s description, not by colour alone.',
  ],
  guards: ['OutlineTree.test.tsx'],
};
