import type { ComponentDoc } from '../docs/types';

export const doc: ComponentDoc = {
  entry: 'CallTranscriptPanel',
  components: ['CallTranscriptPanel'],
  summary: 'The call\'s live transcript as a side panel: each speaker\'s run of lines under their name and the time, a line still being heard drawn lighter. It follows new lines while you are at the end and offers Jump to latest when you scroll up. It transcribes nothing; the app feeds the lines.',
  variants: [
    { name: 'state', use: '`on`, `starting`, `paused` (the lines so far, then Paused), `off` (with the reason and an optional start `action`), `unavailable` (with the reason).' },
    { name: 'note', use: 'One line at the foot: what the live lines leave out.' },
    { name: 'actions', use: 'Header buttons beside Close.' },
  ],
  states: ['On with lines', 'On, nobody spoken yet', 'Starting', 'Paused', 'Off', 'Unavailable', 'Scrolled up (Jump to latest)'],
  do: [
    'Mark a line `final` once the speech service settles it.',
    'Give `speakerId` so two people with one name stay apart.',
    'Say what the live lines leave out in `note`, once.',
  ],
  dont: [
    'Pull the reader back to the end while they read earlier lines.',
    'Present live lines as the record; the saved transcript is.',
    'Put the chat in the same panel.',
  ],
  a11y: [
    'A complementary landmark named "Transcript" with a named close button.',
    'Lines are a plain list; captions, not this panel, announce speech.',
    'Starting, off, unavailable and Paused are statuses.',
  ],
  guards: ['call/meeting.test.tsx', 'call/call.plainCss.test.ts'],
};
