import type { ComponentDoc } from './docs/types';

export const doc: ComponentDoc = {
  entry: 'LinkRow',
  components: ['LinkRow'],
  summary: 'One linked item on one line: icon, title in ink, muted facts, status at the end, a remove button outside the link. For blockers, sub-tasks and a task\'s links.',
  variants: [
    { name: 'LinkRow href', use: 'The item has a page in the app: the row is the kit\'s router link.' },
    { name: 'LinkRow onOpen', use: 'The item opens in place (a panel in the same view): the row is a button.' },
    { name: 'LinkRow href onOpen', use: 'Opens in place on a plain click; a modified or middle click still follows the address to a new tab.' },
    { name: 'LinkRow onRemove', use: 'The item can be unlinked from here: a remove button after the row.' },
    { name: 'LinkRow muted', use: 'An item the viewer cannot see, or that has gone: the title steps back.' },
  ],
  states: ['Default', 'Hover (the row fills, the title underlines)', 'Focus-visible (ring inside the row)', 'Muted', 'Text only (no href, no onOpen)'],
  do: [
    'Give the status a word; the dot never says it alone.',
    'Keep facts to one or two short words each.',
  ],
  dont: [
    'Put a second action inside the row: it is one target.',
    'Colour the title with the accent: titles are ink.',
  ],
  a11y: [
    'The icon, title and facts are one link or button, named by its text.',
    'Remove is its own Tab stop, named "Remove {title}" unless `removeLabel` says otherwise.',
    'The status dot is decorative beside its word.',
  ],
  guards: ['LinkRow.test.tsx'],
};
