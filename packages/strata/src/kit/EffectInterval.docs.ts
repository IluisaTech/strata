import type { ComponentDoc } from './docs/types';

export const doc: ComponentDoc = {
  entry: 'EffectInterval',
  components: ['EffectInterval'],
  summary: 'An experiment variant’s effect against the control: the estimate, its interval and where the interval sits against no change, in words and on a line through zero.',
  variants: [
    { name: 'domain', use: 'Share one range across rows so several variants line up.' },
    { name: 'format', use: 'A signed percentage by default; pass one for an absolute difference.' },
    { name: 'level', use: 'The interval’s confidence level, 0.95 by default.' },
  ],
  states: ['interval above no change', 'interval below no change', 'interval includes no change'],
  do: [
    'Name the variant, the control and the metric in `label` ("B vs A, start rate").',
    'Stack one per variant with a shared `domain`.',
  ],
  dont: [
    'Colour the interval by direction; the words say it.',
    'Show a result before the experiment’s checks pass; show the reason instead.',
  ],
  a11y: [
    'A `<figure>` named by its label and described by the sentence; the drawing is hidden from assistive technology.',
  ],
};
