import { Button } from '@iluisa/strata/kit';
import type { ComponentEntry } from './types';

export const entries: ComponentEntry[] = [
  {
    slug: 'dialog',
    name: 'Dialog',
    category: 'Overlays',
    summary: 'A modal form, or a confirm that asks one question and can make the reader type the name first. Open one from code with confirmDialog.',
    usage: {
      when: [
        'A short task that must finish before the page goes on, or a question before an action.',
        'Write the title as the question and the button as the verb.',
        'Use requireText for an action that destroys data.',
      ],
      whenNot: [
        { text: 'For a long form or a record beside its list.', to: 'drawer' },
        { text: 'For a small control surface on a button.', to: 'popover' },
        { text: 'For something that already happened.', to: 'toast' },
      ],
      useInsteadOf: [
        { name: 'Modal', note: 'folded in 0.2.0: kind="form".' },
        { name: 'TypedConfirm', note: 'folded in 0.2.0: kind="confirm" requireText.' },
        { name: 'A local confirm dialog', note: 'the kit has it: mount one DialogHost.' },
        { name: 'window.confirm', note: 'ESLint routes it here.' },
      ],
    },
    props: ['Dialog', 'confirmDialog', 'noticeDialog', 'DialogHost'],
    preview: () => <Button variant="danger">Delete cluster…</Button>,
  },
  {
    slug: 'drawer',
    name: 'Drawer',
    category: 'Overlays',
    summary: 'A side panel over a readable page, for a form or a record beside the list it came from.',
    usage: {
      when: [
        'Editing a thing without leaving its list; a record too long for a ReadoutSplit.',
        'Put the submit in footer; pinFooter when the body scrolls.',
        'side="left" for a filter set or navigation.',
      ],
      whenNot: [
        { text: 'For a short confirm or a two-field form.', to: 'dialog' },
        { text: 'For a row\'s facts beside its list.', to: 'readout-split' },
      ],
      useInsteadOf: [
        { name: 'SidePanel', note: 'folded in 0.2.0: width → size.' },
        { name: 'Flyout as a sheet', note: 'a `Flyout` turns into a sheet on a phone by itself; a sheet you open on purpose is a `Drawer`.' },
      ],
    },
    props: ['Drawer'],
    preview: () => <Button>Edit connection</Button>,
  },
  {
    slug: 'modal',
    deprecated: { use: 'Dialog', to: 'dialog' },
    name: 'Modal',
    category: 'Overlays',
    summary: 'A dialog that holds the person until they finish or cancel: a short form, or a confirm.',
    usage: {
      when: [
        'A short task that must finish before the page goes on: a name, a confirm.',
        'End it with FormActions; a destructive confirm fills its action in the danger tone.',
      ],
      whenNot: [
        { text: 'For a long form or a readout beside the page.', to: 'drawer' },
        { text: 'For a row\'s details, keep the list in view.', to: 'readout-split' },
        { text: 'For a small control surface on a button.', to: 'popover' },
      ],
      useInsteadOf: [
        { name: 'TypedConfirm', note: 'folded in 0.2.0: `Dialog kind="confirm" requireText`.' },
        { name: 'window.confirm', note: 'the rails route it to `confirmDialog()`.' },
      ],
    },
    props: ['Modal'],
    preview: () => <Button variant="primary">New bucket</Button>,
    note: '`Dialog` replaces `Modal`: `kind="form"` for a short task, `kind="confirm"` (or `confirmDialog()`) for a confirm.',
  },
  {
    slug: 'side-panel',
    deprecated: { use: 'Drawer', to: 'drawer' },
    name: 'SidePanel',
    category: 'Overlays',
    summary: 'A drawer from the right edge for a longer form or a readout, with a pinned footer.',
    usage: {
      when: [
        'Editing a thing without leaving the list it belongs to.',
        'A readout too long for a ReadoutSplit.',
        'Put FormActions in footer.',
      ],
      whenNot: [
        { text: 'For a short confirm or a two-field form.', to: 'dialog' },
        { text: 'For a row\'s facts beside its list.', to: 'readout-split' },
        { text: 'For a menu or a small surface; Sheet and Flyout are internal to those.', to: 'popover' },
      ],
      useInsteadOf: [],
    },
    props: ['SidePanel'],
    preview: () => <Button>Edit connection</Button>,
  },
  {
    slug: 'popover',
    name: 'Popover',
    category: 'Overlays',
    summary: 'A small floating surface that belongs to the button that opened it.',
    usage: {
      when: [
        'A few controls tied to one trigger: a time range, a filter.',
        'Use trigger for a custom opener; it gets the ARIA wiring.',
      ],
      whenNot: [
        { text: 'For a list of actions.', to: 'menu' },
        { text: 'For a short hint on hover and focus.', to: 'tooltip' },
        { text: 'For a task that must finish.', to: 'dialog' },
      ],
      useInsteadOf: [],
    },
    props: ['Popover'],
    preview: () => <Button>Last 24h</Button>,
  },
  {
    slug: 'tooltip',
    name: 'Tooltip',
    category: 'Overlays',
    summary: 'A short text on hover and keyboard focus, for a glyph button or a truncated value.',
    usage: {
      when: [
        'Name what a glyph button does, beyond its aria-label.',
        'Show the whole of a truncated value (whenTruncated).',
        'Show the control\'s keyboard shortcut after its text (`shortcut="mod+b"`): drawn as keys for the platform, announced as `aria-keyshortcuts`.',
      ],
      whenNot: [
        { text: 'For anything a person must read to finish the task; put it on the page.', to: 'callout' },
        { text: 'For why a button is disabled, use Button disabledReason.', to: 'button' },
        { text: 'For content with controls.', to: 'popover' },
      ],
      useInsteadOf: [
        { name: 'title="…"', note: 'not keyboard reachable; Tooltip is.' },
      ],
    },
    props: ['Tooltip'],
  },
  {
    slug: 'command-palette',
    name: 'CommandPalette',
    category: 'Overlays',
    summary: 'Find and run anything from one box; each source fills its own group.',
    usage: {
      when: [
        'An app with more places and actions than its navigation shows.',
        'Give it sources (pages, recent items, a search); each returns rows for the text typed and honours its abort signal.',
        'The kit binds no key: call useCommandPaletteShortcut(\'mod+k\', open) where the app starts.',
      ],
      whenNot: [
        { text: 'For picking one value in a form.', to: 'search-select' },
        { text: 'For actions on one object.', to: 'menu' },
      ],
      useInsteadOf: [
        { name: 'A modal with a filtered list', note: 'a hand-made palette loses the active row for screen readers; CommandPalette is a combobox over grouped options.' },
      ],
    },
    props: ['CommandPalette', 'filterItems'],
  },
  {
    slug: 'quick-pick',
    name: 'QuickPick',
    category: 'Overlays',
    summary: 'Pick one value from one typed list in a modal box, with the current value marked; the command palette\'s engine with one source.',
    usage: {
      when: [
        'A keyboard pick of one property: a card\'s assignee, a task\'s board, a branch.',
        'Pass value so the current one is marked "Current" and active when the box opens.',
      ],
      whenNot: [
        { text: 'For going anywhere or running anything.', to: 'command-palette' },
        { text: 'For a field in a form.', to: 'search-select' },
      ],
      useInsteadOf: [
        { name: 'CommandPalette with one source', note: 'reads like global search: a group heading, no current value, Mod+Enter opens a tab.' },
      ],
    },
    props: ['QuickPick'],
  },
];
