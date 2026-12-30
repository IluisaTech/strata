import type { ComponentEntry } from './types';

export const entries: ComponentEntry[] = [
  {
    slug: 'button',
    name: 'Button',
    category: 'Actions',
    summary: 'Anything a person presses to make something happen; LinkButton is the same shape when the press navigates.',
    usage: {
      when: [
        'Label it with the verb and the object: "Create bucket", "Delete 3 files".',
        'One primary per page, in its PageHeading; every other action is a secondary.',
        'Give Revoke, Delete and Detach variant="danger" at the weight of the secondaries beside them.',
        'Use busy while the action runs, and disabledReason when it cannot run yet.',
      ],
      whenNot: [
        { text: 'For a press that changes the URL, use LinkButton (on this page).' },
        { text: 'For several actions behind one trigger.', to: 'menu' },
        { text: 'For choosing one view or lens out of a few.', to: 'segmented-control' },
        { text: 'For a form footer, wrap the buttons in FormActions.', to: 'form-actions' },
      ],
      useInsteadOf: [
        { name: '<button className="…">', note: 'a hand-spelled button recipe; the rails flag it (T-14).' },
        { name: 'buttonClasses()', note: 'the recipe as a class string, for the rare element that cannot be a Button; reach for Button or LinkButton first.' },
      ],
    },
    props: ['Button', 'LinkButton'],
  },
  {
    slug: 'menu',
    name: 'Menu',
    category: 'Actions',
    summary: 'A list of actions on a trigger: a button, or a right-click on a region. Items as data or as MenuItem children.',
    usage: {
      when: [
        'A row or a page has more actions than fit as buttons.',
        'Say why an item is off with reason rather than hiding it.',
        'Put the destructive item last, after a separator.',
        'Use trigger="context" for a right-click menu on a canvas or a row; it also opens with Shift+F10.',
      ],
      whenNot: [
        { text: 'For a row of actions above a table.', to: 'toolbar' },
        { text: 'For a small control surface that is not a list of actions.', to: 'popover' },
        { text: 'For picking a value in a form.', to: 'select' },
      ],
      useInsteadOf: [
        { name: 'MenuButton', note: 'folded in 0.2.0; Menu takes the same children, or items as data.' },
        { name: 'ActionMenu / ActionMenuTrigger / ActionMenuButton', note: 'not exported; a custom trigger is Menu\'s trigger prop.' },
        { name: 'Local onContextMenu menus', note: 'trigger="context" brings positioning, Escape and focus return.' },
      ],
    },
    props: ['Menu'],
  },
  {
    slug: 'toolbar',
    name: 'Toolbar',
    category: 'Actions',
    summary: 'A row of actions above a table or an editor: the first few as buttons, the rest in one ⋯ menu.',
    usage: {
      when: [
        'Actions on a table or an editor, beside a filter or a search.',
        'Mark at most one action primary; order the rest by how often they are used.',
      ],
      whenNot: [
        { text: 'For the page\'s own primary action; it belongs on the heading.', to: 'page-heading' },
        { text: 'For a form footer.', to: 'form-actions' },
      ],
      useInsteadOf: [
        { name: 'PageActions', note: 'folded in 0.2.0; primary + secondary[] become actions[] with one primary.' },
        { name: 'A hand-laid flex row of buttons over a table', note: 'the overflow menu and arrow-key movement come with Toolbar.' },
      ],
    },
    props: ['Toolbar'],
  },
  {
    slug: 'copy-button',
    name: 'CopyButton',
    category: 'Actions',
    summary: 'Copies a value to the clipboard and says so; a glyph beside a value, or "Copy" on a control row.',
    usage: {
      when: [
        'Beside an id, a URL or a token the reader will paste elsewhere.',
        'Say what is copied with what ("the cluster id").',
      ],
      whenNot: [
        { text: 'For an id with its own truncation and mono.', to: 'id-meta' },
        { text: 'For a shell command.', to: 'command-block' },
      ],
      useInsteadOf: [
        { name: 'CopyCommandButton', note: 'folded in 0.2.0; text → value.' },
        { name: 'Local copy buttons', note: 'the clipboard fallback and the "Copied" status are done once here.' },
      ],
    },
    props: ['CopyButton'],
  },
  {
    slug: 'menu-button',
    deprecated: { use: 'Menu', to: 'menu' },
    name: 'MenuButton',
    category: 'Actions',
    summary: 'A button that opens a menu of actions; MenuItem and MenuSeparator fill it.',
    usage: {
      when: [
        'A row or a page has more actions than fit as buttons.',
        'Give a disabled item its reason (MenuItem reason) instead of hiding it.',
        'Put the destructive item last, after a separator, in the danger tone.',
      ],
      whenNot: [
        { text: 'For a page heading\'s actions, use PageHeading\'s secondary actions; they fold into a menu by themselves.', to: 'page-heading' },
        { text: 'For a small control surface that is not a list of actions.', to: 'popover' },
        { text: 'For picking a value in a form.', to: 'select' },
      ],
      useInsteadOf: [
        { name: 'ActionMenu / ActionMenuTrigger / ActionMenuButton', note: 'not exported; a custom trigger is Menu\'s trigger prop.' },
      ],
    },
    props: ['MenuButton', 'MenuItem', 'MenuSeparator'],
  },
  {
    slug: 'form-actions',
    name: 'FormActions',
    category: 'Actions',
    summary: 'The one footer of a form or dialog: a destructive action on the left, Cancel then the primary on the right.',
    usage: {
      when: [
        'At the end of every form, dialog and side panel that saves something.',
        'Repeat a disabled primary\'s reason in note.',
      ],
      whenNot: [
        { text: 'For a page\'s own actions, put them in the heading.', to: 'page-heading' },
        { text: 'For a yes/no confirm with no fields.', to: 'dialog' },
      ],
      useInsteadOf: [
        { name: 'A hand-laid flex row of buttons', note: 'the order (Cancel, then the primary, last) and the sticky footer come with FormActions.' },
      ],
    },
    props: ['FormActions'],
  },
];
