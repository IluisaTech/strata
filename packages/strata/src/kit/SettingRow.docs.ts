import type { ComponentDoc } from './docs/types';

export const doc: ComponentDoc = {
  entry: 'SettingRow',
  components: ['SettingRow', 'SettingRows'],
  summary: 'One setting on a settings page: its name, a line of help and what is in force now on the left, its control on the right, stacked when narrow.',
  variants: [
    { name: 'SettingRows variant="boxed"', use: 'A settings group in a bordered box with the rows inset, as GitHub\'s settings pages draw every feature.' },
    { name: 'SettingRows variant="flush"', use: 'Default. Rows straight on the page, beside the kit\'s own Switch rows.' },
    { name: 'SettingRow now source', use: 'An inherited setting: "Now: 72 hours · from the organization".' },
    { name: 'SettingRow children as a function', use: 'One control: spread what it is given so the label names it and the help describes it.' },
  ],
  states: ['Default', 'Inherited (Now · source)', 'Disabled (words greyed; the control takes its own disabled)', 'Narrow (stacked)'],
  do: [
    'Say what is in force now, and where it comes from, for anything that inherits.',
    'Keep the help to a constraint or a consequence; the concept belongs in the docs.',
    'Spread the given ids on a single control.',
  ],
  dont: [
    'Build a settings row from your own flex row and labels.',
    'Use it for an on/off setting that takes effect at once: that is Switch.',
  ],
  a11y: [
    'The control is named by the label and described by the help and the "Now" line.',
    'A node child is a group with the same name and description.',
    'The row stacks by its own width, so it reads in order at any size.',
  ],
  guards: ['laneB.components.test.tsx'],
};
