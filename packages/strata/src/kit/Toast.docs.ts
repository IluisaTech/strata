import type { ComponentDoc } from './docs/types';

export const doc: ComponentDoc = {
  entry: 'Toast',
  components: ['Toast', 'ToastList', 'ToastRegion', 'useNotice', 'pushToast'],
  summary: 'A passing acknowledgement ("Saved"): bottom end on a desktop by default, or any of six places (`ToastRegion placement`, `KitConfig.toastPlacement`); the newest in front, at most three, the older ones tucked behind until a pointer or focus spreads them. Raised with `pushToast` or `useNotice`; one `ToastRegion` at the app root draws them.',
  variants: [
    { name: 'kind="success" | "info" | "neutral"', use: 'Leaves after six seconds; a neutral toast replaces the last one.' },
    { name: 'kind="failure"', use: 'Stays until dismissed, with the evidence behind Details; said assertively.' },
    { name: 'kind="loading" (useNotice().promise, promiseToast)', use: 'One toast for one piece of work: a spinner while it runs, then its success or failure in the same place.' },
    { name: 'placement="top-start" … "bottom-end"', use: 'Top or bottom, at the start, centre or end; logical, so a right-to-left page mirrors it. `bottom-right` and `top-right` are the old names. A phone keeps the top.' },
    { name: 'action / also / undo', use: 'One link out, a second link, or a reversal.' },
    { name: 'detail', use: 'A quieter second line.' },
  ],
  states: ['one line', 'card (detail, facts or two actions)', 'tucked', 'spread (hover or focus)', 'swiping', 'leaving', 'reduced motion'],
  do: [
    'Use it for something that already happened, or for work the person started and can leave running (`promise`).',
    'Raise a failure with `useNotice().failure(error)` so its sentence is the error contract\'s.',
    'Pick one placement for the app (`KitConfig.toastPlacement`); a top placement only where the band under the heading is empty.',
    'Mark fixed bottom UI (a chat composer, a sticky action bar) with `data-toast-avoid-bottom`: a bottom stack rises above it instead of covering it.',
  ],
  dont: [
    'Put a question or a form in a toast.',
    'Repeat a failure that the page already shows inline.',
    'Give one page its own placement: the stack moving around the app is harder to notice.',
  ],
  a11y: [
    'Two hidden live lines say the newest toast once: polite (`role="status"`) for most kinds, assertive (`role="alert"`) for a failure. The stack itself is not live.',
    'Escape on a toast dismisses it; Dismiss is a named button. Swiping is a shortcut, never the only way.',
    'Timers stop while a pointer or focus is on the stack or the window is hidden, and start again in full (WCAG 2.2.1).',
    'While a modal is open the toast region is inert like the rest of the page: a toast raised then is said through the kit\'s announcer, and its Dismiss is reachable once the modal closes.',
  ],
};
