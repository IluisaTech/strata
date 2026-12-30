import type { ComponentDoc } from '../docs/types';

export const doc: ComponentDoc = {
  entry: 'ReactionBar',
  components: ['ReactionBar', 'ReactionPicker'],
  summary: 'The emoji counts under a message, each a pressed toggle for your own, followed by a picker to add one. `toggleReaction` is the optimistic update for a click.',
  variants: [
    { name: 'ReactionBar', use: 'The counts under a message, in the order they were first added, with an add button at the end.' },
    { name: 'ReactionBar choices', use: 'An add menu at the end with these emoji; unset, no menu (the toolbar\'s `ReactionPicker` opens the full `EmojiPicker`).' },
    { name: 'ReactionPicker', use: 'The add-reaction button alone, for a message toolbar.' },
  ],
  states: ['None (nothing renders but the picker where you place it)', 'Counts (yours pressed)', 'Disabled (read-only or not a member)'],
  do: [
    'Apply `toggleReaction` on click and reconcile with the server\'s answer.',
    'Pass `who` so the count says whose reactions it holds.',
    'Put a `ReactionPicker` in the message tools as well, so a first reaction is one click.',
  ],
  dont: [
    'Show a count of zero.',
    'Colour your own reactions in the accent; the pressed state is the neutral fill.',
    'Let a reaction toggle with no keyboard path.',
  ],
  a11y: [
    'The bar is a `role="group"` named "Reactions"; each count is a button with `aria-pressed` and a name like "👍 3: Ada, Lin (you)".',
    'The picker is the `EmojiPicker` panel in a `Popover`, or with `choices` a `Menu` whose items are named by their emoji.',
  ],
  guards: ['chat/chat.test.tsx'],
};
