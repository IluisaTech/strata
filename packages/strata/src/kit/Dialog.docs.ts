import type { ComponentDoc } from './docs/types';

export const doc: ComponentDoc = {
  entry: 'Dialog',
  components: ['Dialog', 'DialogHost', 'confirmDialog', 'noticeDialog'],
  summary: 'A modal form or a confirm. `kind="confirm"` asks one question with two buttons, `requireText` makes the reader type a name first, and `confirmDialog()` opens one from anywhere as a promise.',
  variants: [
    { name: 'kind="form"', use: 'A short form that blocks the page until it is done.' },
    { name: 'kind="confirm"', use: 'A question before an action ("Delete rack-07?").' },
    { name: 'tone="danger"', use: 'The action destroys or cannot be undone: the danger rule and fill.' },
    { name: 'requireText', use: 'The name to type before a destructive action is enabled.' },
    { name: 'confirmDialog() / noticeDialog()', use: 'From an event handler, without state; mount one `DialogHost`.' },
  ],
  states: ['form', 'confirm', 'danger', 'require text (disabled until it matches)', 'busy', 'error', 'notice (one button)'],
  do: [
    'Write the title as the question and the button as the verb.',
    'Say in the body what will happen and what cannot be undone.',
    'Use `requireText` for an action that destroys data.',
  ],
  dont: [
    'Use a dialog for a long form or a record; that is a `Drawer`.',
    'Close it while the action runs; it stays open while `busy`.',
  ],
  a11y: [
    '`role="dialog"`, `aria-modal`, named by its title and described by a confirm\'s body; focus moves in, Tab stays inside, Escape closes, focus returns.',
    'Focus opens on a Tab stop (a SegmentedControl\'s selected segment, a Toolbar\'s current item, a radio group\'s checked radio), and Tab steps over the stops a browser would use, so a roving widget or a radio group at either edge cannot let focus out. The page outside the dialog is `inert` while it is open, as `<dialog>.showModal()` makes it, live regions included; what they say meanwhile is said through the kit\'s announcer. A dialog opened from a Popover or a Menu item keeps Tab to itself, and the popover stays open under it. With nothing to focus, the panel holds focus and draws the focus ring.',
    'A `tone="danger"` confirm starts on Cancel, the least destructive action (the WAI-ARIA alert dialog pattern); any other confirm starts on the action. `focusCancel` sets either way.',
    'A `requireText` confirm starts in its field, and its action stays disabled until the name matches.',
  ],
};
