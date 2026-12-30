import type { ComponentDoc } from './docs/types';

export const doc: ComponentDoc = {
  entry: 'CollapsiblePane',
  components: ['CollapsiblePane', 'PaneSheet'],
  summary: 'A side pane docked beside the content that becomes a button opening it in a drawer when its container is narrower than 720 px. The pane rule of "Collapsing".',
  variants: [
    { name: 'CollapsiblePane side="right"', use: 'Default: details, a preview or properties beside the work.' },
    { name: 'CollapsiblePane side="left"', use: 'An outline or a filter set before the work.' },
    { name: 'CollapsiblePane collapseBelow', use: 'A pane whose content needs more or less room than the 720 px default before it docks.' },
    { name: 'CollapsiblePane persistKey', use: 'Remembers whether the docked pane is shown, per person.' },
    { name: 'PaneSheet', use: 'The folded form on its own: a button that opens a pane in a drawer (what `SplitPane collapseBelow` draws).' },
  ],
  states: ['Docked', 'Docked and hidden (a button shows it)', 'Folded (a button opens a drawer)', 'Drawer open'],
  do: [
    'Let the container decide: a pane beside an open side panel folds even on a wide window.',
    'Name the pane as a noun ("Details", "Preview"); the name is the button, the drawer title and the region.',
    'Use `SplitPane collapseBelow` when the pane must also be resizable.',
  ],
  dont: [
    'Fold a pane on the viewport width (`usePhone`, a media query).',
    'Put the page\'s primary action only inside the pane.',
    'Nest a collapsible pane inside another one.',
  ],
  a11y: [
    'Docked, the pane is a region named by its label, with a "Hide <label>" button.',
    'Hiding moves focus to the button that shows it again; showing moves focus to the hide button.',
    'Folded, the button opens the kit Drawer: focus moves in, Tab is trapped, Escape closes and focus returns to the button.',
    'The switch between docked and folded has a 16 px dead band, so a width on the line cannot flicker.',
  ],
  guards: ['CollapsiblePane.test.tsx', 'fold.test.tsx', 'collapse.rail.test.ts'],
};

/** The keyboard map the contract test walks. */
export const keyboard = [
  { keys: 'tab', does: 'Reaches the content, then the pane\'s hide button and the pane, or the folded pane\'s button.' },
  { keys: 'enter', does: 'On the pane button, opens the drawer (folded) or shows the pane (hidden); on "Hide", hides it.' },
  { keys: 'esc', does: 'Closes the drawer and returns focus to the pane button.' },
];
