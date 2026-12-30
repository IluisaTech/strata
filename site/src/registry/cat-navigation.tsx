import type { ComponentEntry } from './types';

export const entries: ComponentEntry[] = [
  {
    slug: 'tabs',
    name: 'Tabs',
    category: 'Navigation',
    summary: 'Peer sections of one object, one shown at a time; TabPanel holds each section.',
    usage: {
      when: [
        'An object has sections a person moves between (Code, Pull requests, Runs).',
        'Give a tab a count when the number tells the person whether to open it.',
        'Use size="sm" and rule inside a panel; md under a page heading.',
      ],
      whenNot: [
        { text: 'For two to four lenses on the same data.', to: 'segmented-control' },
        { text: 'For the sections of an app, with their own URLs.', to: 'section-band' },
        { text: 'For steps that happen in order.', to: 'stepper' },
      ],
      useInsteadOf: [
        { name: 'PillTabBar', note: 'a product\'s own app-bar tabs, not in the pack; pages use Tabs.' },
      ],
    },
    props: ['Tabs', 'TabPanel'],
  },
  {
    slug: 'segmented-control',
    name: 'SegmentedControl',
    category: 'Navigation',
    summary: 'Two to four lenses on the same data, all visible, one on.',
    usage: {
      when: [
        'Switching how the same thing is shown (List / Map, Day / Week / Month).',
        'Keep labels to a word or two; add a count when it helps the choice.',
        'Give a disabled segment its disabledReason.',
      ],
      whenNot: [
        { text: 'For sections with different content.', to: 'tabs' },
        { text: 'For a value saved with a form.', to: 'radio' },
        { text: 'For filters that can be combined.', to: 'toggle-chips' },
      ],
      useInsteadOf: [
        { name: 'OptionCards', note: 'for a choice whose facts matter (size, price per option); not in the index (0 uses).' },
      ],
    },
    props: ['SegmentedControl'],
  },
  {
    slug: 'section-band',
    name: 'SectionBand',
    category: 'Navigation',
    summary: 'The band of an app\'s sections under its header, each a link with its own URL.',
    usage: {
      when: [
        'An app has a few top-level sections that each own a route.',
        'Keep the band to the sections a person returns to; settings go last.',
      ],
      whenNot: [
        { text: 'For sections of one object on one page.', to: 'tabs' },
        { text: 'For the page title and its actions.', to: 'page-heading' },
      ],
      useInsteadOf: [],
    },
    props: ['SectionBand', 'NavItem'],
  },
  {
    slug: 'pager',
    name: 'Pager',
    category: 'Navigation',
    summary: 'Previous, next and the page number, under a list too long to show at once.',
    usage: {
      when: [
        'A list too long to load at once, with a known page count.',
        'Put it under the list, right-aligned, and keep the list\'s height steady between pages.',
      ],
      whenNot: [
        { text: 'For steps of a flow.', to: 'stepper' },
      ],
      useInsteadOf: [],
    },
    props: ['Pager'],
  },
  {
    slug: 'stepper',
    name: 'Stepper',
    category: 'Navigation',
    summary: 'The steps of a flow in order, where the person is, and what they answered so far.',
    usage: {
      when: [
        'A create flow of three to six steps that happen in order.',
        'Use rail beside the form when answers so far help the next step; row above it otherwise.',
        'Let canSelect allow jumping back to a finished step, never ahead.',
      ],
      whenNot: [
        { text: 'For sections a person moves between freely.', to: 'tabs' },
        { text: 'For progress of a running job.', to: 'progress' },
      ],
      useInsteadOf: [],
    },
    props: ['Stepper'],
  },
  {
    slug: 'breadcrumbs',
    name: 'Breadcrumbs',
    category: 'Navigation',
    summary: 'The way back from an object to its parents, the app first; a long trail folds its middle into a menu.',
    usage: {
      when: [
        'A page about one object that sits inside others (a run in a pipeline in a repo).',
        'List the parents outermost first and name this page in current.',
        'Keep the default overflow: past three parents, the first and the last two stay and the rest go into a menu.',
      ],
      whenNot: [
        { text: 'For peer sections of the same object.', to: 'tabs' },
        { text: 'For the page\'s own title; the heading names the page.', to: 'page-heading' },
      ],
      useInsteadOf: [
        { name: 'Links joined with "/"', note: 'a hand-made trail reads its separators aloud and has no landmark; Breadcrumbs is a named nav with the current page marked.' },
      ],
    },
    props: ['Breadcrumbs'],
  },
  {
    slug: 'outline-tree',
    name: 'OutlineTree',
    category: 'Navigation',
    summary: 'Reorder the layers of a page within and between regions.',
    usage: {
      when: ['Use it when people need to select, rename or move items in a hierarchy.'],
      whenNot: [{ text: 'For a flat list of items.', to: 'list' }],
      useInsteadOf: [],
    },
    props: ['OutlineTree'],
  },
];
