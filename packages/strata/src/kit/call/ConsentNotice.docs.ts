import type { ComponentDoc } from '../docs/types';

export const doc: ComponentDoc = {
  entry: 'ConsentNotice',
  components: ['ConsentNotice'],
  summary: 'Tells everyone in a call that it is being recorded or that an AI agent is taking notes, and who turned it on. On joining a recorded call it asks you to continue or leave; for people already in the call it is a note on the stage.',
  variants: [
    { name: 'variant="dialog"', use: 'On joining a call that is already recorded or has notes on.' },
    { name: 'variant="inline"', use: 'For the people already in the call when it starts.' },
  ],
  states: ['Recording', 'Notes on', 'Both'],
  do: [
    'Show it to everyone in the call, every time recording or notes start.',
    'Name who turned it on.',
  ],
  dont: [
    'Record before the notice is shown.',
    'Treat closing the dialog as consent; Escape leaves.',
  ],
  a11y: [
    'The dialog is a confirm with Continue and Leave; Escape leaves.',
    'The inline note is a polite status, and recording uses the danger tone with words, not only a red dot.',
  ],
  guards: ['call/call.test.tsx'],
};
