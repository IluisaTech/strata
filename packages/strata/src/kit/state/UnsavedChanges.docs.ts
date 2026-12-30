import type { ComponentDoc } from '../docs/types';

export const doc: ComponentDoc = {
  entry: 'useUnsavedChanges',
  components: ['useUnsavedChanges'],
  summary: 'Changes not applied are never lost without a question. While `dirty`, closing or reloading the tab asks through the browser, a navigation in the app asks through the kit\'s confirm dialog ("Discard 3 changes?", Discard and leave or Stay), and `confirmLeave()` asks the same for a Close the page draws. Pairs with `PendingChangesBar`. From `@iluisa/strata/kit/state`.',
  variants: [
    { name: 'count / noun', use: 'Name what is lost, as `PendingChangesBar` counts it.' },
    { name: 'confirmLeave()', use: 'Ask before a Close or Cancel the page draws itself.' },
    { name: 'release()', use: 'Let the next navigation through without asking, after a save that navigates.' },
  ],
  states: ['clean (no hold)', 'dirty (held)', 'asking', 'released'],
  do: [
    'Pass the `KitProvider` `router` adapter with a `useBlocker` (React Router has one), so every in-app navigation is held, Back included. The default History router holds link clicks only: Back within the page leaves without asking.',
    'Show `PendingChangesBar` while dirty, so the question is never the first sign of unsaved work.',
  ],
  dont: [
    'Hold a page whose edits save as they are made: there is nothing to lose.',
    'Write your own leave question: the kit\'s names the count and puts focus on Stay.',
  ],
  a11y: [
    'The question is a modal dialog with focus on Stay; Escape stays.',
    'The browser\'s own prompt covers closing the tab; its words are the browser\'s.',
  ],
};
