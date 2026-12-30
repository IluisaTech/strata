import type { ComponentDoc } from './docs/types';

export const doc: ComponentDoc = {
  entry: 'SegmentedControl',
  components: ['SegmentedControl'],
  summary: 'Two to four ways of looking at the same list, in one bordered control. Each segment is a radio; the active one is filled with ink, the primary\'s colour, on the group\'s canvas well.',
  variants: [
    { name: 'Segment.disabled + disabledReason', use: 'An option that exists but cannot be chosen now (8 GPUs per node when no node has 8 free): visible, focusable, `aria-disabled`, drawn faded, the reason in one line under the control.' },
    { name: 'Segment.count', use: 'A tabular count beside a segment\'s label (open, closed).' },
    { name: 'label / labelledBy', use: 'The group\'s name, as text or by pointing at a visible heading.' },
  ],
  states: ['active (ink fill, medium weight)', 'inactive (muted ink)', 'hover'],
  do: [
    'Keep it to two to four segments over one list.',
    'Name the group with `label` or `labelledBy`.',
    'Use sentence case labels: "Open", "Closed", "All".',
  ],
  dont: [
    'Use it as navigation between sections; that is `SectionBand` or `Tabs`.',
    'Draw a ring and a border on the same control; it has one border.',
    'Use it for a choice inside a form; that is `Radio` or `Select`.',
  ],
  a11y: [
    'The container is `role="radiogroup"` with `aria-label` or `aria-labelledby`; neither is required by the type, so pass one.',
    'Each segment is a native button with `role="radio"` and `aria-checked`, so the selection reaches assistive technology.',
    'The APG radio group keyboard: one Tab stop, on the selected segment; ← → (and ↑ ↓) move and choose, Home and End jump to the first and last that can be chosen. The arrows skip a disabled segment, as the APG radio group skips a disabled radio; its reason is in one line under the control.',
  ],
};
