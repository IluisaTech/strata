import type { ComponentDoc } from '../docs/types';

export const doc: ComponentDoc = {
  entry: 'ReactionsMenu',
  components: ['ReactionsMenu'],
  summary: 'Reactions and the raised hand behind one button: five reactions in a row, each named in words, and Raise hand under them. A reaction closes the menu; the hand leaves it open so you see it took.',
  variants: [
    { name: 'onHandChange', use: 'Adds Raise hand / Lower hand, pressed while your hand is up.' },
    { name: 'size="sm"', use: 'The docked bar.' },
    { name: 'disabledReason', use: 'Reactions off in this meeting: the button stays, disabled, with the reason.' },
  ],
  states: ['Closed', 'Open', 'Hand raised', 'Reactions off'],
  do: [
    'Send the emoji over the call\'s data channel in `onReact` and draw it on the sender\'s tile.',
    'Number raised hands in the order they went up.',
    'Let the shortcut raise and lower the hand too.',
  ],
  dont: [
    'Offer a full emoji picker; five quick reactions keep the call moving.',
    'Hide the raised hand from the host\'s People panel.',
    'Leave a reaction on screen for more than a few seconds.',
  ],
  a11y: [
    'A button named "Reactions" that opens a dialog-style popover; Escape closes it.',
    'Each reaction is a button named in words ("Like", "Applause"), not by the emoji.',
    'Raise hand is a toggle button with `aria-pressed`.',
  ],
  guards: ['call/meeting.test.tsx', 'call/call.plainCss.test.ts'],
};
