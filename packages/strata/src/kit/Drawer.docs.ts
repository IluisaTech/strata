import type { ComponentDoc } from './docs/types';

export const doc: ComponentDoc = {
  entry: 'Drawer',
  components: ['Drawer'],
  summary: 'A side panel over a readable page, for a form or a record beside the list it came from. Folds SidePanel (the right side, unchanged) and Flyout\'s sheet mode.',
  variants: [
    { name: 'side="right"', use: 'The default: a create or edit form, a record.' },
    { name: 'side="left"', use: 'Navigation or a filter set that belongs to the left edge.' },
    { name: 'size', use: '`md` for a form, `lg` for a record, `xl` for a form with a side column.' },
    { name: 'footer / pinFooter', use: 'The buttons, on the bottom edge when the body scrolls.' },
  ],
  states: ['open', 'closed', 'scrolling body with pinned footer'],
  do: [
    'Keep the page behind it readable; that is why it is a drawer and not a dialog.',
    'Put the submit in the footer.',
  ],
  dont: [
    'Open a drawer from a drawer.',
    'Use it for a yes/no question; that is `Dialog kind="confirm"`.',
  ],
  a11y: [
    'The dialog focus contract: focus in, Tab inside, Escape and the scrim close, focus back to the opener.',
    'Close is the last control in the tab order.',
  ],
};
