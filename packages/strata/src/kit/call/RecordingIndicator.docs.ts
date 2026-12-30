import type { ComponentDoc } from '../docs/types';

export const doc: ComponentDoc = {
  entry: 'RecordingIndicator',
  components: ['RecordingIndicator'],
  summary: 'The meeting is being recorded, where everyone sees it: a red dot, the state in words and how long it has run, with Stop recording for whoever may stop it.',
  variants: [
    { name: 'state', use: '`starting`, `recording`, `paused` (hollow dot), `stopping` (saving), `failed` (with the reason).' },
    { name: 'onStop', use: 'Adds Stop recording while it records or is paused.' },
  ],
  states: ['Starting', 'Recording with its clock', 'Paused', 'Saving', 'Failed'],
  do: [
    'Show it to everyone in the call, not only the person recording.',
    'Tell people as recording starts with `ConsentNotice`; this is what stays.',
    'Say why a recording failed.',
  ],
  dont: [
    'Draw the recording dot in any colour but red.',
    'Hide the indicator in a menu.',
    'Let anyone stop a recording without the right to.',
  ],
  a11y: [
    'The state is a polite status; a failure is an alert.',
    'The clock is a timer apart from the status, so it is not said every second.',
    'Stop recording is a named button.',
  ],
  guards: ['call/meeting.test.tsx', 'call/call.plainCss.test.ts'],
};
