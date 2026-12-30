import type { ComponentDoc } from './docs/types';

export const doc: ComponentDoc = {
  entry: 'Flyout',
  components: ['Flyout'],
  summary: 'A glance at something beside your work (a notifications panel, an app switcher), anchored to its trigger and floating over the page: no reflow, no backdrop, no focus trap, not a dialog. On a phone it is a sheet above the bottom bar.',
  variants: [
    { name: 'sheet', use: 'A phone (`usePhone`): full width less 8px each side, above the bottom bar, at most 70% of the viewport tall.' },
    { name: 'width', use: 'The panel width beside the rail; 360 by default.' },
    { name: 'onPointerEnter / onPointerLeave', use: 'Hover-intent hooks, fired by the panel and by the invisible bridge between trigger and panel.' },
    { name: 'initialFocusRef', use: 'A field to focus once the panel has been placed and is visible (the launcher\'s search).' },
  ],
  states: ['closed (renders nothing)', 'measuring (hidden for one frame)', 'open beside the trigger, clamped into the viewport', 'open as a sheet'],
  do: [
    'Render it immediately after its trigger, so Tab moves from the trigger into it and on out.',
    'Own opening, hover intent and pinning in the caller; set `aria-expanded` and `aria-controls` on the trigger yourself.',
    'Give the panel a heading and pass its id as `labelledBy`.',
  ],
  dont: [
    'Use it for a decision or a form; that is a `Dialog` or a `Drawer`.',
    'Dock it so the page reflows; it is fixed and takes no layout.',
    'Put the trigger inside an ancestor with `transform`, `filter` or `contain`; the fixed panel would be clipped to it.',
  ],
  a11y: [
    'A `<section role="region">` labelled by its own heading; it has no `role="dialog"`, no `aria-modal` and no focus trap.',
    'Escape calls `onDismiss("escape")` and returns focus to the trigger when focus was inside; it listens in the bubble phase so a confirm raised from inside handles its own Escape first.',
    'A press outside calls `onDismiss("outside")`; presses on the trigger, the bridge, a dialog or a toast do not count as outside.',
    'The bridge is `aria-hidden`; motion uses `motion-safe`, so it does not animate under reduced motion.',
  ],
};
