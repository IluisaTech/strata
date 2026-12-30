import type { ComponentDoc } from '../docs/types';

export const doc: ComponentDoc = {
  entry: 'MessageList',
  components: ['MessageList'],
  summary: 'The scrolling timeline of a conversation: a live log of your rows with a day divider wherever the day changes ("Today", "Yesterday", "Tuesday, March 3") and a "New" pill on the divider above the first unread message.',
  variants: [
    { name: 'MessageList', use: 'A channel or a direct message: items in time order, oldest first, each drawn by `renderItem`.' },
    { name: 'MessageList newFrom', use: 'The key of the first unread item: a divider with the "New" pill sits above it, joined with the day divider when both fall there.' },
    { name: 'MessageList head / foot', use: 'Above the first item ("Load older messages", the start of the channel) and below the last.' },
    { name: 'renderItem context', use: '`prev` (to fold compact rows), `newDay` and `isNew` for each item.' },
  ],
  states: ['Empty (head only: the start of the conversation)', 'Ready (dividers by day)', 'Unread (the "New" pill)', 'Loading (render `MessageSkeleton` instead)'],
  do: [
    'Give it a label naming the conversation ("Messages in #design").',
    'Fold compact rows with `prev` from the render context, not by comparing indices yourself.',
    'Move `newFrom` only when the person reads on, so the pill does not jump.',
  ],
  dont: [
    'Announce every row as it arrives with your own live region; the log is already polite.',
    'Colour the "New" divider in the accent; it is ink on the neutral line.',
    'Draw a divider for every message; one per day change.',
  ],
  a11y: [
    'The container is `role="log"` with `aria-live="polite"`, focusable, so it scrolls by keyboard and new messages are read without interrupting.',
    'Each divider is a `role="separator"` named with its day (and "New messages" with the pill), with a `<time>` inside.',
    '`dayLabel(value, now)` gives the same words outside the list.',
  ],
  guards: ['chat/chat.test.tsx'],
};
