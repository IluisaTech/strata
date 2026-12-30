import type { ComponentDoc } from '../docs/types';

export const doc: ComponentDoc = {
  entry: 'MessageRow',
  components: ['MessageRow'],
  summary: 'One message in a conversation: an avatar gutter, the author, a badge and the time on one line, then the body, its reactions or replies, and a hover toolbar. Consecutive messages from one author fold into compact rows that show the time in the gutter on hover.',
  variants: [
    { name: 'MessageRow', use: 'The first message of a run: avatar, author line and body.' },
    { name: 'MessageRow compact', use: 'A follow-on message from the same author within a few minutes: no avatar or author line; the time shows in the gutter on hover and the author stays in the accessible text.' },
    { name: 'MessageRow badge', use: 'A short tag after the name ("AI agent", "Bot", "Guest").' },
    { name: 'MessageRow removed', use: 'A removed message keeps its place with the given sentence ("This message was removed.") instead of the body.' },
    { name: 'MessageRow footer', use: 'Under the body: a `ReactionBar`, a "3 replies" link, attachment chips.' },
    { name: 'MessageRow state', use: 'A message you just wrote: `sending` is dimmed and busy; `failed` is marked and shows `status` ("Not sent" with Retry and Delete) under it. Neither shows the hover toolbar.' },
    { name: 'MessageRow tools', use: 'The actions for one message (react, reply, edit, more), shown on hover, focus or while `active`.' },
  ],
  states: ['Default', 'Compact (follow-on)', 'Hover / focus-within (sunken background, tools shown)', 'Active (the thread open or a menu open on it)', 'Edited ("(edited)" runs on after the last line)', 'Removed', 'Sending', 'Failed (status with Retry)'],
  do: [
    'Fold consecutive messages from one author into compact rows.',
    'Render the body with `Markdown` and pass it as children.',
    'Keep the tools to three or four icon buttons with a "More" menu for the rest.',
  ],
  dont: [
    'Draw a bubble or a coloured background per author; rows are flat lines.',
    'Hide the author from a compact row for screen readers; the row carries it visually hidden.',
    'Put a primary action in the hover toolbar that has no keyboard path.',
  ],
  a11y: [
    'The tools are a `role="toolbar"` named "Message actions" and are reachable by Tab: they show while focus is inside the row.',
    'A compact row carries the author name as visually hidden text, so each message reads with its author.',
    'The time is a `Timestamp` with a machine-readable `<time datetime>` and the exact time as its title.',
  ],
  guards: ['chat/chat.test.tsx'],
};
