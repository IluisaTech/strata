import type { ComponentDoc } from '../docs/types';

export const doc: ComponentDoc = {
  entry: 'CallPill',
  components: ['CallPill'],
  summary: 'The call control in a channel\'s or meeting\'s header: a headphones button to start a huddle, or, while one is live, a pill with the live dot, the faces and Join (Open once you are in it).',
  variants: [
    { name: 'state="idle"', use: 'Nobody is in a call here: Start huddle.' },
    { name: 'state="live"', use: 'A call you are not in: Join.' },
    { name: 'state="joined"', use: 'You are in this call: Open, pressed.' },
    { name: 'state="unavailable"', use: 'Calls cannot start here; disabled with the reason.' },
  ],
  states: ['Idle', 'Live', 'Joined', 'Unavailable'],
  do: [
    'Keep the pill in the header, beside the scope\'s other actions.',
    'Join only on a press of the pill.',
  ],
  dont: [
    'Show a pill for a call that has ended.',
    'Count yourself in the faces when you are not in the call.',
  ],
  a11y: [
    'The pill\'s name says the action and who is there: "Join huddle with Ada Moss, Sam Okafor and 1 more".',
    'The tooltip adds how long the call has run.',
    'Unavailable keeps its reason reachable on focus.',
  ],
  guards: ['call/call.test.tsx'],
};
