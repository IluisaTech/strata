import type { ComponentDoc } from '../docs/types';

export const doc: ComponentDoc = {
  entry: 'ChartFrame',
  components: ['ChartFrame'],
  summary: 'The figure every kit chart sits in: the title as its name, a sentence generated from the data as its description, a legend, the same numbers as a table for screen readers only, and the kit\'s loading, empty and failed states. It draws no border; the card or panel around it has one.',
  variants: [
    { name: 'compact + lead', use: 'A small chart (a sparkline): no facts line, the number it is the trend of at its head, and the `actions` menu (if any) at the top right.' },
    { name: 'hideTitle', use: 'The title stays for assistive technology only; an `actions` menu moves to the legend\'s row.' },
    { name: 'actions', use: 'The app\'s own actions ("Download CSV", "Open in Explore"): a ⋯ menu named "<title>: more". Without them there is no menu; the kit adds no items of its own.' },
    { name: 'toggleHost', use: 'Portals the `actions` menu into a panel\'s own header.' },
    { name: 'fill', use: 'Fills the parent\'s height, for a dashboard panel.' },
    { name: 'showFacts', use: 'The generated facts under the title; off where the description already states them.' },
  ],
  states: ['loading (placeholder rows)', 'failed (ErrorState with Retry)', 'empty (`emptyMessage`)', 'plot'],
  do: [
    'Build a new chart type inside the kit on this frame, so it gets the name, sentence, table and states.',
    'Generate `summary` from the data with the model helpers; never write it by hand.',
    'Give the table function a real table with every number in it.',
  ],
  dont: [
    'Wrap it in another border; the frame sits inside a card or panel that has one.',
    'Use it outside the kit; screens use the chart components.',
  ],
  a11y: [
    'A `<figure>` with `aria-labelledby` on its title heading (`h3` by default) and, once drawn, `aria-describedby` on a visually hidden summary sentence.',
    'The same numbers are a real table inside the figure, visually hidden (`sr-only`): read by screen readers in the figure, with no focus stop and no visible toggle. Nothing on screen offers a table.',
    'Keyboard: Tab reaches the plot; its cursor (arrows, Home, End) steps through every point and the live region says each one. With `actions`, Tab then reaches the ⋯ button (Enter, Space or Down opens it; Escape returns focus to it).',
    'The visible facts line is `aria-hidden`, because the summary sentence already says it.',
    'The chart passes its live region in `live`, so cursor announcements belong to the figure.',
  ],
};
