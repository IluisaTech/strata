import type { ComponentDoc } from '../docs/types';

export const doc: ComponentDoc = {
  entry: 'DevicePicker',
  components: ['DevicePicker'],
  summary: 'Pick the microphone, speaker and camera, with a live level meter for the microphone and a test for the speaker. A blocked or missing device shows why, with Try again, in place of its list.',
  variants: [
    { name: 'show={[\'microphone\', \'speaker\']}', use: 'The microphone menu in `CallControls`.' },
    { name: 'show={[\'camera\']}', use: 'The camera menu.' },
    { name: 'All three', use: 'Call settings and the pre-join card.' },
  ],
  states: ['Devices listed', 'Unnamed devices before permission ("Microphone 1")', 'Blocked by the browser', 'No device found', 'Speaking into the microphone (the meter moves)'],
  do: [
    'Name a device the browser has not labelled yet by kind and number.',
    'Show the level meter while the menu is open so a person can check the right microphone.',
    'Keep the browser\'s steps to unblock in one short line.',
  ],
  dont: [
    'Hide a blocked device; say it is blocked and how to allow it.',
    'Switch devices without the person choosing one.',
  ],
  a11y: [
    'Each list is a labelled select.',
    'The level meter is a `meter` named "Microphone level".',
    'Blocked and missing are in text, not only in a glyph.',
  ],
  guards: ['call/call.test.tsx'],
};
