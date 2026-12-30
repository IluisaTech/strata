import type { ComponentDoc } from './docs/types';

export const doc: ComponentDoc = {
  entry: 'ToggleChips',
  components: ['ToggleChips'],
  summary: 'A multi-select filter as pills with a check box: "show any of these". One choice of view is a `SegmentedControl`; removing a tag stays on `TypeTag`.',
  variants: [
    { name: 'single', use: 'One chip on at a time, or none (a filter with an "any" state); no check box is drawn.' },
    { name: 'overflow="menu"', use: 'One line: the chips that do not fit the container go into an "N more" menu of check rows, lowest `priority` first; a chip that is on and the add chip never fold, and take a second line only when they alone are wider than the container.' },
    { name: 'onAdd + addLabel', use: 'A dashed chip at the end that adds an option ("Add suite").' },
  ],
  states: ['On (ink check box, strong edge)', 'Off (muted, canvas)', 'Hover', 'Wrapped onto two lines at 390 px', 'Folded (some chips in "N more", with `overflow="menu"`)'],
  do: [
    'Use it when more than one option can be on at once.',
    'Keep the labels short; the chips wrap.',
  ],
  dont: [
    'Use it for one choice of view; that is a segmented control.',
    'Let every chip be turned off when the view needs one; refuse the last.',
  ],
  a11y: [
    'A group named by `label`; each chip is a button with `aria-pressed`.',
    'The check box is drawn, hidden from assistive technology; the pressed state is the signal.',
  ],
};
