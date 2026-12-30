import type { ComponentDoc } from './docs/types';

export const doc: ComponentDoc = {
  entry: 'FormActions / Stepper',
  components: ['FormActions', 'Stepper'],
  summary: '`FormActions` is the one form footer: Cancel, then any secondary, then the primary, last and on the right. `Stepper` is the one step indicator: a numbered row or a rail with each step\'s answer at md and up, and "Step 2 of 5 · Location" below it.',
  variants: [
    { name: 'Stepper showSummary', use: '`segments`: each box shows its step\'s answer so far as a second line, for a long flow such as setting up a connection.' },
    { name: 'Stepper bar={false}', use: '`segments` with `phoneLine`: no progress bar under the phone line. The boxes never draw one; their top rules are the progress.' },
    { name: 'Stepper numbers={false}', use: '`segments`: no number badge; the number stays for screen readers.' },
    { name: 'Stepper phoneLine', use: '`segments`: below `sm` the strip becomes one line, "Step 2 of 5 · Location", for a flow whose page has its own Back.' },
    { name: 'Stepper variant="segments"', use: 'Numbered segments under top rules (the rules are the progress), four to a line on a phone; every step is a button with `onSelect`, and the arrow keys move between them.' },
    { name: 'FormActions sticky', use: 'Pins the footer to the bottom of a long scrolling page form.' },
    { name: 'FormActions note', use: 'One line on the left: why the primary is disabled, or what happens next.' },
    { name: 'FormActions secondary', use: 'Anything else (Test, Save draft), between Cancel and the primary.' },
    { name: 'Stepper variant="row"', use: 'A numbered line across the top of a short wizard.' },
    { name: 'Stepper variant="rail"', use: 'A column where each step shows the answer given to it (`summary`).' },
    { name: 'Stepper onSelect / canSelect', use: 'Makes reachable steps buttons; by default only completed steps are reachable.' },
  ],
  states: ['FormActions plain', 'FormActions sticky', 'step done (check)', 'step current (accent)', 'step ahead', 'step selectable (button)', 'compact (below md, one line)'],
  do: [
    'Pass the submit as a primary `Button` in `primary`, and Cancel in `cancel`.',
    'Use `FormActions` without `sticky` inside a `Drawer` footer.',
    'Give the stepper a name for the flow: "Setup progress".',
  ],
  dont: [
    'Put the primary left of Cancel.',
    'Draw your own step indicator.',
    'Let a person jump ahead past an unanswered step unless `canSelect` says it is safe.',
  ],
  a11y: [
    '`FormActions` renders its buttons in DOM order Cancel, secondary, primary, so Tab reaches the primary last.',
    '`Stepper` is a `<nav>` named by `label` ("Progress" by default) holding an `<ol>`; the current step\'s item has `aria-current="step"`.',
    'Step numbers and checks are `aria-hidden`; a selectable step is a native button with an accent focus ring.',
    'Below md the ordered list is hidden and the one-line "Step n of m" text is what is read.',
  ],
};
