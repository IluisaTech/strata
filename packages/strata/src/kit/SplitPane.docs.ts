import type { ComponentDoc } from './docs/types';

export const doc: ComponentDoc = {
  entry: 'SplitPane',
  components: ['SplitPane'],
  summary: 'Two panes side by side, with a separator that can be dragged or moved from the keyboard. Both panes are the page: no scrim, nothing inert, so it suits a preview beside a conversation.',
  variants: [
    { name: 'secondary', use: 'The resizable pane; `null` renders the primary alone with no separator.' },
    { name: 'storageKey', use: 'Remembers this viewer\'s width in localStorage, stored once when a drag ends; a blocked store falls back to `defaultWidth`, and switching keys reads the new key\'s width before paint.' },
    { name: 'min / max / defaultWidth', use: 'Pixel bounds for the secondary pane; the real ceiling also leaves the primary at least `min`.' },
    { name: 'stackBelow', use: 'Below this viewport width (900 by default, `STACK_BELOW`) the secondary pane stacks underneath, full width, with no separator.' },
    { name: 'collapseBelow + paneLabel', use: 'The collapse rule: below this container width (the kit default is 720, `PANE_COLLAPSE_BELOW`) the secondary pane is a button named `paneLabel` that opens it in a drawer, whatever the viewport. Replaces `stackBelow`.' },
    { name: 'minPrimary', use: 'Opt-in minimum for the primary pane: the secondary is clamped to leave it on every render and container resize, and the panes stack when both minimums do not fit. The stored width is the viewer\'s intent: pushing against that ceiling keeps the wider remembered width, and `aria-valuemax` reports the real ceiling. Widths are measured in the root\'s content box, so padding on `className` (a page gutter) is outside both minimums.' },
    { name: 'gap', use: 'Opt-in space between two boxed panes (ReadoutSplit\'s 16px): the separator fills it as a transparent drag target with a short grip centred at rest that runs full height in the accent on hover, focus and drag, and it counts in the `minPrimary` threshold (minPrimary + gap + min).' },
  ],
  states: ['side by side', 'dragging (accent separator, column-resize cursor)', 'focus-visible (accent separator)', 'stacked (narrow viewport, or with `minPrimary` a container too narrow for both minimums)', 'primary only (no secondary)', 'folded (a pane button and a drawer, with `collapseBelow`)'],
  do: [
    'Name the separator for what it changes, e.g. "Preview width".',
    'Pass a `storageKey` when a viewer would expect the width to stick.',
    'Read `STACK_BELOW` or `useNarrowerThan` in a pane that changes with the layout, instead of repeating 900.',
  ],
  dont: [
    'Use it for a decision or a form over the page; those are `Dialog` and `Drawer`.',
    'Hand-roll a drag handle on a div; it would be unreachable from the keyboard.',
  ],
  a11y: [
    'The separator is a focusable `role="separator"` with `aria-orientation="vertical"`, an `aria-label`, and `aria-valuenow`, `aria-valuemin` and `aria-valuemax` in pixels.',
    'Left widens and Right narrows the secondary pane by 24px; Home takes it to its widest and End to `min`.',
    'Stacked, there is no separator and nothing to operate.',
  ],
};
