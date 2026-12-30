import type { ComponentDoc } from './docs/types';

export const doc: ComponentDoc = {
  entry: 'Toolbar',
  components: ['Toolbar'],
  summary: 'A row of actions above a table or an editor, the first few as buttons and the rest in one ⋯ menu. Folds PageActions.',
  variants: [
    { name: 'overflow="menu"', use: 'The first `visible` actions (highest `priority` first) are buttons; the rest go into ⋯. The row also folds to its container: lowest `priority` first, the later one between equals; the primary never folds.' },
    { name: 'ToolbarAction.priority', use: 'How long an action stays a button when the row is short of room; higher stays longer.' },
    { name: 'overflow="wrap"', use: 'Every action is a button and the row wraps.' },
    { name: 'align', use: '`end` (default), `start`, or `between` with a filter on the left.' },
  ],
  states: ['all visible', 'with overflow', 'folded to a narrow container', 'disabled with reason', 'one primary'],
  do: [
    'Mark at most one action `primary`; it is drawn last, at the row\'s end, the same place as the primary in `FormActions` and in a dialog\'s footer.',
    'Order actions by how often they are used.',
  ],
  dont: [
    'Put the page\'s primary action here; it belongs on the `PageHeading`.',
  ],
  a11y: [
    '`role="toolbar"` named by `label`, one Tab stop (roving tabindex, as SummaryBars): Tab enters at the control used last, ← → Home End move between its controls. A field in `children` keeps its own Tab stop.',
    'The overflow is a menu button named "More actions: <label>".',
  ],
};
