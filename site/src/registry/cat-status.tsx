import type { ComponentEntry } from './types';

export const entries: ComponentEntry[] = [
  {
    slug: 'status-tag',
    name: 'StatusTag',
    category: 'Status',
    summary: 'What state a thing is in: a dot and a word, both from the one status map.',
    usage: {
      when: [
        'Show a state (running, failed, pending) anywhere: a row, a heading, a sentence.',
        'Pass a state from status.ts; the word and the tone come with it. A new word goes into status.ts, never into a screen.',
        'Use StatusDot alone only where the word is already beside it.',
      ],
      whenNot: [
        { text: 'For what a thing is (a kind, a protocol), not its state.', to: 'type-tag' },
        { text: 'For a set counted by state.', to: 'status-bar' },
        { text: 'For every unit of a set, each in its state.', to: 'unit-grid' },
        { text: 'For how much of a limit is used.', to: 'meter' },
      ],
      useInsteadOf: [
        { name: 'TONE_TEXT / TONE_DOT', note: 'tone by hand; read statusOf() and draw StatusTag.' },
        { name: 'Local *Badge / *Chip / *Pill functions', note: 'a state is StatusTag, a kind is TypeTag.' },
        { name: 'Local tone or dot maps', note: 'the one map is the kit\'s STATUS.' },
      ],
    },
    props: ['StatusTag', 'StatusDot'],
  },
  {
    slug: 'type-tag',
    name: 'TypeTag',
    category: 'Status',
    summary: 'What a thing is: a kind, a protocol, a scope, in a quiet neutral tag.',
    usage: {
      when: [
        'Name a kind beside a name: repository, SAML, oci.',
        'Make it removable (`onRemove`) in a list of chosen scopes or labels.',
      ],
      whenNot: [
        { text: 'For a state; a tone on a kind reads as a state.', to: 'status-tag' },
        { text: 'For a choice the person toggles.', to: 'toggle-chips' },
      ],
      useInsteadOf: [
        { name: 'A hand-styled kind badge', note: 'a `span` with a border and a background naming a kind ("Postgres", "Function"); `TypeTag` draws it in the kit\'s shape and tone.' },
      ],
    },
    props: ['TypeTag'],
  },
  {
    slug: 'brand-mark',
    name: 'BrandMark',
    category: 'Status',
    summary: 'Which outside system a row is about (a connector, an identity provider), as its mark, before any word is read.',
    usage: {
      when: [
        'Beside the name of a system that is not yours: a connection, an integration, a sign-in provider.',
        'Pass `brand` from the closed `BRANDS` set and `name` as well, so an unknown brand falls back to the right initial.',
        'Pass `src` only for a logo an operator uploaded, such as a customer\'s own identity provider.',
      ],
      whenNot: [
        { text: 'For what kind of thing a row is (a protocol, a scope).', to: 'type-tag' },
        { text: 'For a state.', to: 'status-tag' },
      ],
      useInsteadOf: [
        { name: 'A hand-placed vendor logo', note: 'an `img` per row, fetched at runtime; `BrandMark` draws the vendor\'s own artwork bundled with the kit, in the ink of the surface.' },
      ],
    },
    props: ['BrandMark'],
  },
  {
    slug: 'meter',
    name: 'Meter',
    category: 'Status',
    summary: 'How much of a limit is used, with the figure in words beside the bar.',
    usage: {
      when: [
        'A quota, a share or a spend limit: one value against one maximum.',
        'Mark a guarantee (guaranteed), lent capacity (lent) or alert thresholds (marks).',
      ],
      whenNot: [
        { text: 'For a set counted by state.', to: 'status-bar' },
        { text: 'For progress of a transfer.', to: 'progress' },
        { text: 'For a value over time.', to: 'line-chart' },
      ],
      useInsteadOf: [],
    },
    props: ['Meter'],
  },
  {
    slug: 'status-bar',
    name: 'StatusBar',
    category: 'Status',
    summary: 'A set counted by state in one bar, with a dot, word and count legend that can filter.',
    usage: {
      when: [
        'A rollout, a fleet or a queue, where the split by state is the point.',
        'Pass onSelect when choosing a state filters the list below it.',
      ],
      whenNot: [
        { text: 'For each unit by name and position.', to: 'unit-grid' },
        { text: 'For one value against a limit.', to: 'meter' },
      ],
      useInsteadOf: [],
    },
    props: ['StatusBar'],
  },
  {
    slug: 'unit-grid',
    name: 'UnitGrid',
    category: 'Status',
    summary: 'Every node, GPU or slot of a set, each in its state\'s tone, with a legend that counts them.',
    usage: {
      when: [
        'The units are few enough to show one by one (up to a few hundred) and which one matters.',
        'Use size="cell" with labels for a rack or switch group; the strip for a run\'s nodes.',
      ],
      whenNot: [
        { text: 'When only the counts matter.', to: 'status-bar' },
        { text: 'For a list of records with names and actions.', to: 'data-table' },
      ],
      useInsteadOf: [],
    },
    props: ['UnitGrid'],
  },
];
