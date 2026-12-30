import type { ComponentDoc } from '../docs/types';

export const doc: ComponentDoc = {
  entry: 'LobbyCard',
  components: ['LobbyCard'],
  summary: 'A guest\'s waiting room: the meeting\'s name, the camera preview, and where the wait stands: give your name and ask to join, waiting for the host, declined, locked, or nobody answered.',
  variants: [
    { name: 'state="name"', use: 'A signed-out guest gives their name; Ask to join is disabled until they do.' },
    { name: 'state="waiting"', use: '"Waiting for the host to let you in" with Cancel.' },
    { name: 'state="denied" | "timeout"', use: 'Declined or unanswered, with Ask again.' },
    { name: 'state="locked"', use: 'The host locked the meeting; nobody new can join.' },
  ],
  states: ['Name', 'Asking (busy)', 'Waiting', 'Declined', 'Locked', 'Timed out', 'With and without a preview'],
  do: [
    'Show the host the lobby count at once, and announce new arrivals.',
    'Keep the preview live so the guest can fix their camera while they wait.',
    'Time a request out after a few minutes and offer Ask again.',
  ],
  dont: [
    'Say who declined a guest.',
    'Let a guest join a locked meeting from a stale link.',
    'Ask a signed-in person for their name.',
  ],
  a11y: [
    'The wait is a polite status, said once when it changes, never every second.',
    'The name field is labelled "Your name"; a disabled Ask to join says why.',
    'The meeting\'s name is the card\'s heading.',
  ],
  guards: ['call/meeting.test.tsx', 'call/call.plainCss.test.ts'],
};
