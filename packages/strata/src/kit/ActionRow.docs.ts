import type { ComponentDoc } from './docs/types';

export const doc: ComponentDoc = {
  entry: 'ActionRow',
  components: ['ActionRow'],
  summary: 'A list row that opens something, with its own small actions beside it (Open and Unpin, Remove from saved), never inside the target.',
  variants: [
    { name: 'ActionRow href', use: 'The row opens a page in the app, through the kit\'s router link.' },
    { name: 'ActionRow onOpen', use: 'The row opens something in place: a panel, a jump in the list.' },
    { name: 'ActionRow actions (with icon)', use: 'A quiet icon button named by its label, as in a dock of pinned or saved items.' },
    { name: 'ActionRow actions (no icon)', use: 'A small text button, when the verb needs to be read ("Restore").' },
    { name: 'ActionRow selected', use: 'The row is the one open now.' },
  ],
  states: ['Default', 'Hover (the row fill)', 'Focus (a ring inside the target, or on the action)', 'Selected', 'Action disabled'],
  do: [
    'Keep the actions to one or two; more belong in a row menu.',
    'Name each action with a verb.',
    'Give `openLabel` when the content does not say what opening does.',
  ],
  dont: [
    'Put a button inside the row\'s content: it would sit inside the target.',
    'Show the actions only on hover; touch and keyboard users would never find them.',
  ],
  a11y: [
    'The target and each action are separate Tab stops; a click on an action never opens the row.',
    'An icon action is named by its label and shows it as a tooltip.',
    'A selected row sets `aria-current` on its target.',
  ],
  guards: ['laneB.components.test.tsx'],
};
