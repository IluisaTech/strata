import type { ComponentDoc } from './docs/types';

export const doc: ComponentDoc = {
  entry: 'SourceTile',
  components: ['SourceTile', 'SourceTileGrid'],
  summary: 'One place data can come from, in the Add data picker\'s grid: a glyph, the name and the source\'s state for this person, which says what a pick does next.',
  variants: [
    { name: 'SourceTile state="ready"', use: 'Always available (Upload files, Paste): no state line.' },
    { name: 'SourceTile state="connected"', use: 'The person can pick from it now; statusLabel may name the account.' },
    { name: 'SourceTile state="connect" | "sign-in"', use: 'A pick leads to connecting the source, or to signing in to the org\'s connection.' },
    { name: 'SourceTile state="ask-admin" | "set-up"', use: 'The org has not trusted the provider: a request to the admin, or the admin\'s own set-up.' },
    { name: 'SourceTile state="coming-soon"', use: 'Not built yet: keeps its place, says so, does nothing. Never a fake flow.' },
    { name: 'SourceTile selected', use: 'A picker where the tile is chosen before a Next button.' },
    { name: 'SourceTileGrid', use: 'The named group the tiles sit in, as many columns as fit.' },
  ],
  states: ['Ready', 'Connected', 'Connect / Sign in / Ask your admin / Set up (action word with an arrow)', 'Coming soon (aria-disabled, dashed)', 'Checking (spinner, aria-busy)', 'Error (a pick retries)', 'Selected', 'Hover', 'Focus-visible'],
  do: [
    'Say the state in words; the connected dot never says it alone.',
    'Show coming soon for a source that is not built yet, rather than a flow that does nothing.',
  ],
  dont: [
    'Explain the source on the tile: one short fact at most, and the docs carry the rest.',
    'Colour a picked tile with the accent or green: it takes the ink border.',
  ],
  a11y: [
    'Each tile is one button named by its name and its state; the glyph is decorative.',
    'A coming-soon or checking tile is aria-disabled but still focusable, and its reason is its description.',
    'A selectable tile carries aria-pressed; the grid is a group named by its question.',
  ],
  guards: ['SourceTile.test.tsx'],
};
