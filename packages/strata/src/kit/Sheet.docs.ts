import type { ComponentDoc } from './docs/types';

export const doc: ComponentDoc = {
  entry: 'Sheet',
  components: ['Sheet'],
  summary: 'A modal bottom sheet for a phone: a scrim, the subject as its heading, full-width 44 px rows, one fit-to-content detent. Most callers reach it through `MenuButton phone="sheet"`; desktop never shows one.',
  variants: [
    { name: 'Sheet', use: 'The primitive: `open`, `title`, `onClose(how)`, optional `returnFocus`. Children are the rows.' },
    { name: 'MenuButton phone="sheet"', use: 'The common path: the same `MenuItem` children, rendered in a sheet below 641 px and anchored above it.' },
  ],
  states: ['closed', 'open (slides up on --dur-2)', 'dragging (follows the finger, scrim fades)', 'released short of dismissal (settles back)', 'dismissed by drag, scrim, Escape or Close'],
  do: [
    'Use it when an anchored phone menu would cover the work it acts on.',
    'Give it the subject as `title` (the task, the board), never a generic "Actions".',
    'Pass `returnFocus` when an action moves or removes the trigger.',
  ],
  dont: [
    'Use it on desktop or for a form of several fields (a `Drawer` is full width on a phone already).',
    'Add icons, colour or explainer text to the rows; a danger row keeps `tone="danger"`.',
    'Ask it for snap points; one detent fits a menu.',
  ],
  a11y: [
    '`role="dialog"`, `aria-modal`, labelled by its title, on `useDialogFocus`: focus moves to the first row, Tab cycles, Escape closes the innermost overlay, the page is scroll-locked and `inert`. While it slides out the sheet itself is `inert`, set on the element, so it holds under React 18 and 19.',
    'The grabber is a button named "Close" and the last Tab stop, so a screen-reader user can dismiss it.',
    'Under reduced motion nothing slides; a drag still follows the finger.',
  ],
};
