import type { ComponentDoc } from '../docs/types';

export const doc: ComponentDoc = {
  entry: 'EmojiPicker',
  components: ['EmojiPicker'],
  summary: 'The emoji panel behind "Add reaction" and a message box\'s emoji button: a search field, your frequently used emoji, then every emoji by group. Typing narrows by shortcode (`thu` finds 👍); the foot names the emoji under the pointer or focus. `searchEmoji`, `emojiByName` and `rememberEmoji` are the same data for a `:shortcode:` autocomplete.',
  variants: [
    { name: 'EmojiPicker', use: 'The panel alone, inside your own `Popover`; `ReactionPicker` already wraps it as a toolbar button.' },
    { name: 'EmojiPicker frequent', use: 'The first row; this browser\'s recents padded with `QUICK_REACTIONS` by default.' },
  ],
  states: ['Browsing (frequently used, then every group)', 'Searching (results)', 'No match'],
  do: [
    'Call `rememberEmoji` on a pick so the frequent row follows the person.',
    'Close the popover on a pick.',
    'Use `searchEmoji` for a `:` autocomplete in the message box, so both paths find the same emoji.',
  ],
  dont: [
    'Store recents yourself; the panel reads this browser\'s.',
    'Ship a second emoji table beside this one.',
  ],
  a11y: [
    'The search field is named ("Search emoji"); Enter picks the first result and Down moves into the grid.',
    'Each cell is a button named by its shortcode; the arrow keys move through the grid.',
  ],
  guards: ['chat/chat.test.tsx'],
};
