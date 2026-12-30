import type { ComponentDoc } from './docs/types';

export const doc: ComponentDoc = {
  entry: 'NumberInput',
  components: ['NumberInput'],
  summary: 'A number typed or stepped, in the reader\'s notation: a count, a duration, a size, a percentage or an amount of money. It reads what is typed in the reader\'s locale and keeps the value in one canonical unit.',
  variants: [
    { name: 'NumberInput min max step', use: 'A count with bounds: replicas, retries, a port.' },
    { name: 'NumberInput unit="duration"', use: 'The value is seconds, written "1h 30m"; "90m", "1.5h" and "2d 4h" are read.' },
    { name: 'NumberInput unit="bytes"', use: 'The value is bytes, written "1.5 GiB"; "512Mi" (1024s) and "2 GB" (1000s) are read.' },
    { name: 'NumberInput unit="percent"', use: 'The value is 0–100, written "50%".' },
    { name: 'NumberInput currency', use: 'An amount of money in an ISO 4217 currency, written in the locale\'s notation.' },
    { name: 'NumberInput unit="cores"', use: 'Any other word is drawn after the number and read with it ("8 cores").' },
    { name: 'NumberInput commit="validate"', use: 'Keep an out-of-range value and say what is wrong, where snapping would hide a mistake (a budget).' },
    { name: 'NumberInput stepper={false}', use: 'No − and +, for a value nobody steps (an amount of money).' },
  ],
  states: ['Empty', 'Typing (committed on Enter or blur)', 'Not a number (kept, invalid, not committed)', 'Out of range (snapped, or kept and invalid)', 'At the minimum or maximum (− or + off)', 'Disabled', 'Read-only'],
  do: [
    'Store the canonical value (seconds, bytes) and let the control write it.',
    'Give `min` and `max` the server enforces.',
    'Put it in a `Field` for its label, help and error.',
  ],
  dont: [
    'Use `Input type="number"`; it changes on the mouse wheel and reads the wrong separators.',
    'Clamp on every keystroke; clearing the box to type 12 must not become 1.',
    'Write the unit in the label and the box both.',
  ],
  a11y: [
    'It is `role="spinbutton"` with `aria-valuenow`, `aria-valuemin`, `aria-valuemax` and `aria-valuetext` in words ("1 hour 30 minutes", "1.5 gibibytes", "8 cores").',
    'The − and + buttons are named "Decrease" and "Increase" and are not Tab stops: the arrows do the same from the box.',
    'An invalid value sets `aria-invalid` and describes the box with the reason ("At most 7d").',
    'The mouse wheel never changes the value.',
  ],
  guards: ['NumberInput.test.tsx'],
};

/** The keyboard map the contract test walks (WAI-ARIA spinbutton). */
export const keyboard = [
  { keys: 'up', does: 'Adds one step.' },
  { keys: 'down', does: 'Takes away one step.' },
  { keys: 'pageup', does: 'Adds a large step (ten steps unless `largeStep`).' },
  { keys: 'pagedown', does: 'Takes away a large step.' },
  { keys: 'home', does: 'Goes to the minimum (when there is one).' },
  { keys: 'end', does: 'Goes to the maximum (when there is one).' },
  { keys: 'enter', does: 'Commits what is typed.' },
];
