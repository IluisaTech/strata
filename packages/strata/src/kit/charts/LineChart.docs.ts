import type { ComponentDoc } from '../docs/types';

export const doc: ComponentDoc = {
  entry: 'LineChart / Scrubber',
  components: ['LineChart', 'Scrubber'],
  summary: '`LineChart` draws series over time, a number or a log axis, with step or smooth curves, stacked areas, confidence bands, event markers, target and minimum lines and an optional playhead. `Scrubber` moves that playhead, with an optional Play button.',
  variants: [
    { name: 'x kind', use: '`time` for clocks, `linear` for steps or tokens, `log` for checkpoints or sizes.' },
    { name: 'curve', use: '`step` for counts that change in jumps (nodes), `smooth` for sampled values, `linear` otherwise.' },
    { name: 'band', use: 'A shaded lower–upper range on a series, read as "v ± n" in the table.' },
    { name: 'pendingFrom', use: 'A series whose values from this index on are still running (an eval 41 of 89 tasks in): drawn dashed and fainter, never a chosen ring, and read as "(pending)" in the tooltip, the table and the summary.' },
    { name: 'markers', use: 'Events on the x axis ("node lost", "checkpoint"), toned by state.' },
    { name: 'playhead', use: 'Controlled; pair with `Scrubber` to replay a run.' },
  ],
  states: ['Capacity over time with markers and a target line', 'Eval curves with bands on a log axis', 'A run\'s last eval still running, dashed', 'A playhead driven by the scrubber', 'At 390 px end labels move into the legend'],
  do: [
    'Give a series a `tone` when it is a state (training, joining), not a palette hue.',
    'Label reference lines with their value ("target 20").',
    'Set `pendingFrom` on a run whose last value is partial, and say how far it is in a marker ("Running · 41 of 89 tasks").',
  ],
  dont: [
    'Animate the playhead on its own; it moves only when the user plays or drags.',
    'Use a band without saying what range it is in the description.',
  ],
  a11y: [
    'Every chart has a generated summary and, for screen readers only, a real table (± cells and an Events column) in the figure; nothing visible.',
    'Arrow keys move a cursor read out in a polite live region; Enter sets the playhead.',
    'The scrubber is a slider with a worded value; with reduced motion, Play jumps to the end.',
  ],
};
