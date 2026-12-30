import type { ComponentDoc } from './docs/types';

export const doc: ComponentDoc = {
  entry: 'StatusBar / Meter / UptimeBar',
  components: ['StatusBar', 'Meter', 'UptimeBar'],
  summary: '`StatusBar` counts a set by state in one bar of proportional segments with a dot, word and count legend. `Meter` is how much of a limit is used, in words and a thin bar. `UptimeBar` is a few periods of health beside an uptime figure, each toned by state and named in words.',
  variants: [
    { name: 'StatusBar selected', use: 'With `onSelect`: the chosen legend word is underlined in ink, as a chosen tab is; the other bar segments step back to 70% and keep their colour.' },
    { name: 'StatusBar phone="compact"', use: 'Below `sm` the legend is one line of dots and counts for the states with members; the words move into each entry\'s name and tooltip.' },
    { name: 'StatusBarSegment short', use: 'The phone legend\'s word after the count ("2 attention"); below `sm` the legend is count first and compact.' },
    { name: 'StatusBar onSelect + selected', use: 'Choosing a segment filters what it counts; choosing it again passes `null`.' },
    { name: 'StatusBar legend={false}', use: 'The bar alone, on a card; its segment names still say every count.' },
    { name: 'StatusBar showZero', use: 'Lists zero-count states in the legend; they are never drawn in the bar.' },
    { name: 'StatusBar size="sm" | "md"', use: '`sm` on a card, `md` under a page heading.' },
    { name: 'StatusBarSegment tone', use: 'The kit state whose tone a segment takes when the word\'s own mapping is wrong here.' },
    { name: 'Meter warnAt', use: 'The fraction from which the bar turns warning (0.8 by default); it is danger at the limit.' },
    { name: 'Meter guaranteed', use: 'A share: an ink mark at the guarantee, and use past it as the borrowed stretch, hatched warning; being past the mark is never danger.' },
    { name: 'Meter lent', use: 'Unused share that others use now, a dashed outline after the use.' },
    { name: 'Meter marks (MeterMark)', use: 'Alert ticks at 50 / 75 / 100% and a `kind: "limit"` line, each labelled under the bar.' },
    { name: 'UptimeSegment state', use: 'up, degraded, down, or idle (no calls, drawn as the strong edge rather than a tone).' },
  ],
  states: ['StatusBar empty (total 0, a sunken bar named "none")', 'StatusBar segment chosen (others dimmed)', 'Meter neutral', 'Meter warning (from warnAt)', 'Meter danger (at the limit)', 'Meter borrowed past the guarantee', 'Meter lent', 'Meter with alert marks and a limit line', 'UptimeBar up / degraded / down / idle'],
  do: [
    'Pass states or server words to `StatusBar`; `statusOf` maps them and the tone is the state\'s.',
    'Name what is counted in `label`: "Rollout of 16 products", "CPU", "Anthropic, last 3 days".',
    'Write `Meter.valueText` with the unit: "6.5 of 8 cores".',
    'Give a share `Meter` `formatValue` so its description has the unit.',
    'Write each `UptimeSegment.label` as a full sentence fragment: "Oct 7: up, 99.9% answered".',
  ],
  dont: [
    'Pass a colour; tones come from the state map.',
    'Draw a sliver for a zero; `StatusBar` leaves it out.',
    'Use a pie or a hand-drawn bar for a share of a whole.',
  ],
  a11y: [
    '`StatusBar` is a list named by `label`; every segment has a name that starts with its words on screen, like "Blocked 2 of 16", and the legend list is named "<label>, by state".',
    'With `onSelect`, the legend entries are the keyboard targets (buttons with `aria-pressed`); the bar\'s segment buttons answer the pointer and are `tabIndex={-1}`.',
    '`Meter` is `role="meter"` with `aria-valuemin`, `aria-valuemax`, `aria-valuenow` and `aria-valuetext`; it is named by `label` only when `label` is a string.',
    'With `guaranteed`, `lent` or `marks`, the `Meter` is described in words ("Guaranteed 64 GPUs. 8 GPUs borrowed. mark 75% at $375"); the hatch and the dashes differ by pattern, not colour alone.',
    '`UptimeBar` is one `role="img"` whose `aria-label` reads every segment in words; colour never carries the state alone.',
  ],
};
