import type { ComponentDoc } from './docs/types';

export const doc: ComponentDoc = {
  entry: 'Menu',
  components: ['Menu', 'ContextMenu'],
  summary: 'A list of actions on a trigger: a button, or a right-click on a region. Items as data or as MenuItem children.',
  variants: [
    { name: 'trigger="button"', use: 'A ⋯ or labelled button opens it.' },
    { name: 'trigger="context"', use: 'A right-click, Shift+F10 or the context-menu key on the children opens it at the pointer.' },
    { name: 'items', use: 'Actions as data, with `separator` between groups.' },
    { name: 'ContextMenu', use: 'The context panel opened in code at a point (`at`), for a surface that reads its own right-clicks: an editor, a canvas.' },
    { name: 'submenu', use: 'An action with `items` opens one level of submenu beside its row (Style ▸).' },
    { name: 'checked', use: 'An action that is on or off reads as a checkbox row with a check (the current style, Bold).' },
    { name: 'keepOpen', use: 'With `checked`: a pick toggles the row and the menu stays open, for picking several in one visit (a board\'s filters, a task\'s labels). Escape or a press outside closes it.' },
  ],
  states: ['closed', 'open', 'item disabled with reason', 'danger item', 'submenu open', 'item checked'],
  do: [
    'Put destructive items last, after a separator.',
    'Say why an item is off with `reason` rather than hiding it.',
  ],
  dont: [
    'Put a form or a picker in a menu; that is a `Popover`.',
    'Make the context menu the only way to an action.',
    'Nest submenus more than one level.',
  ],
  a11y: [
    'WAI-ARIA menu button: focus moves to the first item; arrows, Home and End move; Escape and a pick return focus.',
    'A context region is focusable and opens with Shift+F10 or the context-menu key (`aria-keyshortcuts`). It keeps no `aria-expanded` or popup role of its own; given a `label` it is a named `group`, and the menu it opens is named by the same label.',
    'A submenu row is a `menuitem` with `aria-haspopup="menu"` and `aria-expanded`: → , Enter or Space open it on its first row, ← and Escape close it back onto the row; the menu around it stays open. A `checked` action is a `menuitemcheckbox` with `aria-checked`.',
  ],
};
