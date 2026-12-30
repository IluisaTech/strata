import type { ComponentDoc } from '../docs/types';

export const doc: ComponentDoc = {
  entry: 'CallChatPanel',
  components: ['CallChatPanel'],
  summary: 'The call\'s chat as a side panel: a header with close, the message list and the composer at the foot. A shell: the app mounts its own thread and composer, so the chat is the meeting\'s channel and outlives the call.',
  variants: [
    { name: 'state', use: '`ready`, `loading` (placeholder rows), `empty` ("No messages yet"), `error` (Try again, no composer).' },
    { name: 'title', use: 'A different heading than Chat.' },
  ],
  states: ['Messages', 'Loading', 'Empty', 'Error'],
  do: [
    'Mount the kit\'s chat thread and composer in the slots.',
    'Keep the chat after the call ends, in the meeting\'s channel.',
    'Show unread counts on the Chat control while the panel is closed.',
  ],
  dont: [
    'Build a second chat just for calls.',
    'Show the composer when the chat failed to open.',
    'Scroll the panel away from new messages the person is reading.',
  ],
  a11y: [
    'A complementary landmark named "Chat" with a named close button.',
    'Loading is a status ("Opening the chat"); a failure is an alert with Try again.',
    'The list is busy while it loads.',
  ],
  guards: ['call/meeting.test.tsx', 'call/call.plainCss.test.ts'],
};
