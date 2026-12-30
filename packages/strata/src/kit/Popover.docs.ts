import type { ComponentDoc } from './docs/types';

export const doc: ComponentDoc = {
  entry: 'Popover / MenuButton',
  components: ['Popover', 'MenuButton', 'MenuItem', 'MenuSeparator'],
  summary: 'A menu, or a small control surface that belongs to the button that opened it. Anchored, no scrim, no focus trap, the page stays live; the trigger is a `Button` and the content is the caller\'s.',
  variants: [
    { name: 'MenuButton + MenuItem', use: 'A menu of actions: `aria-haspopup="menu"`, `role="menu"` and `menuitem` rows, and a chevron by default.' },
    { name: 'Popover', use: 'A small control surface (a filter, a picker); `haspopup` says what it is, `dialog` by default.' },
    { name: 'side="bottom" | "top" | "right"', use: 'Opens below, above (a trigger at the foot of the viewport) or beside the rail, fixed and clamped into the viewport.' },
    { name: 'align="start" | "end"', use: 'Which edge of the trigger the panel lines up with.' },
    { name: 'trigger', use: 'A surface\'s own row as the trigger (the rail\'s account row); it receives the ref, the ARIA wiring and the click.' },
    { name: 'MenuItem tone="danger"', use: 'A destructive item, in the danger ink at medium weight.' },
    { name: 'MenuItem disabled reason', use: 'A disabled item says why on a muted line under its label.' },
    { name: 'MenuSeparator', use: 'A rule between groups; one goes before the destructive items.' },
    { name: 'phone="sheet" sheetTitle returnFocus', use: 'On a phone (≤ 640 px) the surface opens as a bottom `Sheet` headed by `sheetTitle`, rows 44 px; desktop is unchanged. For a menu that would cover the work it acts on (a Kanban card ⋯). `returnFocus` names where focus lands after an action moved or removed the trigger.' },
  ],
  states: ['closed', 'open (raised plane, one shadow, 6px radius; the trigger takes a neutral fill)', 'chevron rotated while open', 'trigger disabled', 'menu item hover', 'menu item focused (the hover fill)', 'menu item disabled'],
  do: [
    'Call `close` from the render prop after an item does its work; `MenuItem.onSelect` does not close the menu itself.',
    'Use `Menu` for a list of actions and `Popover` for anything else.',
    'Give an icon-only trigger `size="icon"` and an `aria-label`.',
  ],
  dont: [
    'Put a form of several fields in it; three to six fields is a `Drawer`.',
    'Add a scrim or trap Tab inside it; that is a `Dialog`.',
    'Write your own outside-click and Escape listeners on a menu; this component owns them.',
  ],
  a11y: [
    'The trigger carries `aria-haspopup`, `aria-expanded`, and `aria-controls` pointing at the panel while it is open.',
    'Escape closes the panel and returns focus to the trigger; the `close` passed to children also returns focus (without the keyboard ring after a pointer pick). A press outside closes it without moving focus. Inside a modal, Escape closes the panel only; the modal stays. A Dialog opened from the panel keeps Tab to itself while the panel stays open under it.',
    'A `Popover` (`haspopup="dialog"`, the default) is a non-modal `role="dialog"`, named by `title` or else by its trigger. Opening it moves focus to its first control (or the panel); Tab from the trigger also goes into it, and Tab past its last control (or Shift+Tab before its first) closes it and puts focus back on the trigger, not further on in the page: the panel reads as part of its trigger, and the next Tab goes on from there.',
    'Tab is not trapped and the page behind is not inert (anchored). Focus that leaves the panel any other way (a screen reader\'s jump, a click on a control elsewhere) closes it and stays where it went. With `phone="sheet"` on a phone it is a modal `Sheet`: a dialog labelled by its title, Tab trapped, Close last.',
    'Menu items are native buttons with `role="menuitem"` inside `role="menu"`. Opening a `MenuButton` (pointer or Enter/Space) moves focus to the first enabled item, waiting for rows that render a moment later; ArrowDown/ArrowUp move between enabled items and wrap, Home/End jump to the ends; Escape or a pick returns focus to the trigger. Inside a phone `Sheet` the sheet\'s focus order applies.',
  ],
};
