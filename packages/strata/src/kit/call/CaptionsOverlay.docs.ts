import type { ComponentDoc } from '../docs/types';

export const doc: ComponentDoc = {
  entry: 'CaptionsOverlay',
  components: ['CaptionsOverlay'],
  summary: 'Live captions over the stage: the last few lines with each speaker\'s name, a line still being heard drawn lighter until it settles. It transcribes nothing; the app feeds the lines from its speech service.',
  variants: [
    { name: 'state', use: '`on`, `starting`, `unavailable` (with the reason), `error` (with Try again).' },
    { name: 'max', use: 'How many lines show; 3 by default.' },
  ],
  states: ['On with lines', 'On, nobody speaking yet', 'Starting', 'Unavailable', 'Error'],
  do: [
    'Mark a line `final` once the speech service settles it.',
    'Place it over the stage\'s foot, clear of the name plates.',
    'Let each person turn captions on for themselves.',
  ],
  dont: [
    'Announce partial words to screen readers.',
    'Cover the controls or a shared screen\'s middle.',
    'Keep more than a few lines; the transcript belongs elsewhere.',
  ],
  a11y: [
    'Settled lines go to a polite log named "Captions", one at a time.',
    'The drawn lines are hidden from screen readers, so nothing is said twice.',
    'Starting and unavailable are statuses; an error is an alert.',
  ],
  guards: ['call/meeting.test.tsx', 'call/call.plainCss.test.ts'],
};
