import type { ComponentDoc } from './docs/types';

export const doc: ComponentDoc = {
  entry: 'ReleaseCell',
  components: ['ReleaseCell', 'ReleaseChips', 'ReleaseLegend'],
  summary: 'Where a release is, per stage: a pip that says running, some, waiting, promoting, before or not here, for the "All releases" matrix; `ReleaseChips` are an environment card\'s version chips, up to a few and then "+N"; `ReleaseLegend` is the line under a matrix.',
  variants: [
    { name: 'state="running" | "some"', use: 'Every environment on the stage runs it (the ok tint), or some do (the amber tint).' },
    { name: 'state="waiting" | "promoting"', use: 'It waits for an approval, a window or a pin (the violet tint); it is moving onto the stage now (a violet outline).' },
    { name: 'state="before" | "none"', use: 'The stage ran it before (a hatch), or never did (a dash).' },
    { name: 'size="sm"', use: 'A legend swatch.' },
    { name: 'ReleaseChips max', use: 'Chips past it are counted as "+N", with the rest in its title.' },
  ],
  states: ['Running', 'Some', 'Waiting', 'Promoting', 'Before', 'Not here', 'Glyphs instead of words at 390 px', 'Chips with +N'],
  do: [
    'Pass `stage` so each cell is said as "prod: waiting".',
    'Put the legend under the matrix once.',
    'Use it inside a selectable row; the row is the target, not the cell.',
  ],
  dont: [
    'Colour a pip from the chart palette.',
    'Recolour a state per screen; the pip colours are fixed: some amber, waiting violet.',
    'Draw promoting as a tint; it is an outline, so it never reads as waiting.',
  ],
  a11y: [
    'Every cell has its word as text (visible from `sm`, screen-reader only on a phone, where a glyph stands in), so colour is never the only sign.',
    'With `stage`, the cell is read as "prod: waiting".',
    'The chips\' "+N" is read as "+N more" and names the rest in its title.',
  ],
};
