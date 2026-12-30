import type { ComponentDoc } from './docs/types';

export const doc: ComponentDoc = {
  entry: 'Modal / SidePanel',
  components: ['Modal', 'SidePanel'],
  summary: 'The two modal containers, chosen by what the content is. A `Modal` is one decision that interrupts nothing (a confirm, a one-field rename, a secret shown once, a two-field create); a `SidePanel` is a viewport-height drawer for three to six fields or a picker that wants the list behind it.',
  variants: [
    { name: 'SidePanel width="xl"', use: 'A form with a side column, such as a setup form\'s controls beside their summary.' },
    { name: 'SidePanel pinFooter', use: 'The footer sits on the panel\'s bottom edge whatever the body holds, so Cancel and Start do not jump when a mode switch changes the body\'s height.' },
    { name: 'SidePanel focusTitle', use: 'Focus lands on the title on open, for a form whose first control is a choice already made (a pressed segment would show a ring before anyone touched the keyboard).' },
    { name: 'Modal size="md"', use: 'The default, for a confirm or a short form.' },
    { name: 'Modal size="lg" | "xl" | "full"', use: 'A described catalogue, two columns side by side, or a side-by-side record comparison.' },
    { name: 'SidePanel width="md" | "lg"', use: 'A form or picker; `lg` when the fields need the width.' },
    { name: 'SidePanel footer', use: 'Pinned under the body, so a submit is never below a fold; pass `FormActions` here.' },
    { name: 'SidePanel lockScroll', use: 'Freezes the page behind; off by default so the list behind stays scrollable.' },
  ],
  states: ['closed (renders nothing)', 'open', 'body scrolling inside a panel no taller than the window', 'stacked (a confirm raised from a drawer sits above it)'],
  do: [
    'Choose the container by the dialog policy: one decision is a `Modal`, three to six fields a `SidePanel`, steps or a catalogue a page.',
    'Open on the first field; mark another target with `data-autofocus` only when it is the task.',
    'Pass the thrown value to `InlineError` inside the panel; a toast still shows above it.',
  ],
  dont: [
    'Hand-roll a `fixed inset-0` overlay or use the native dialog element.',
    'Put more than six controls in a `SidePanel`.',
    'Gate the component with `if (!open) return null` before your own hooks; pass `open` instead.',
  ],
  a11y: [
    'Both render `role="dialog"` with `aria-modal="true"`, labelled by their title (an `h2`); a `SidePanel` description is its `aria-describedby`.',
    'Focus moves in on open (a `[data-autofocus]` element, else the first Tab stop in the body, never Close), Tab and Shift+Tab cycle inside over the stops a browser would use, the page outside is `inert` while it is open (live regions included, and what is added behind it later), and focus returns to the trigger on close, or to the modal still open under it, else to `main`, never to `<body>`.',
    'An element the page makes `inert` itself, before the modal opens or while it is open (a sidebar collapsed behind it), is still inert after it closes, whatever value it writes (`""`, `"inert"`, `el.inert = true`): the kit tracks its own writes by element, not by value. One the page takes the kit\'s `inert` off is made inert again while the modal is open, and is live after it closes. The one write the kit cannot see is `toggleAttribute(\'inert\', true)` on an element it has already made inert (nothing in the DOM changes); the close frees that element. An inline `onClose={() => setOpen(false)}` is fine: re-rendering a modal does not move it above a popup or a modal opened over it.',
    'Modals stack to any depth (a confirm over a dialog over a drawer, rendered inline or portalled): a layer opened over a modal is never made inert by it, wherever it is rendered, so when the top one closes the one under it is live again, with focus back in it. A modal whose panel cannot take focus is passed over for the one under it, then `main`.',
    'Escape closes only the innermost open overlay, so a confirm raised from a drawer closes and leaves the drawer, and Escape in a Listbox, SearchSelect, Menu or Popover inside a modal closes that popup and leaves the modal.',
    'While a modal is open, what a live region behind it says (a toast, a route change, a log line, an error) is said through the kit\'s announcer, a text-only region under `<body>` that is never inert. Only its text is said, not the labels of the controls in it. A toast already on screen cannot be dismissed until the modal closes; it stays until then.',
    'A click on the backdrop or scrim closes it. The `SidePanel` Close button ("Close panel") is last in the DOM, so a typed space cannot dismiss the panel.',
  ],
};
