import type { ComponentDoc } from './docs/types';

export const doc: ComponentDoc = {
  entry: 'IdMeta / Disclosure',
  components: ['IdMeta', 'IdLink', 'Disclosure'],
  summary: '`IdMeta` shows an identifier as meta: small, tabular, with its own Copy button, for the one fact a developer needs to paste. `Disclosure` holds the paragraph behind a page\'s one sentence, closed by default in a native `<details>`.',
  variants: [
    { name: 'IdMeta wrap', use: 'Breaks a long value across lines instead of truncating, for a value read in full before pasting (a DNS record).' },
    { name: 'IdMeta label', use: 'The verb in the copy button\'s name; "Copy" by default.' },
    { name: 'IdLink', use: 'A link to a branch, a commit SHA or a run inside a line: the value in ink with tabular figures and no underline until hover or focus, so a row of them reads as values. Follows the app\'s router.' },
    { name: 'Disclosure summary', use: 'The line that opens it; "More about this" by default.' },
    { name: 'Disclosure defaultOpen', use: 'Starts open, for the rare page where the detail is usually wanted.' },
  ],
  states: ['IdMeta default', 'IdMeta copied (check glyph for 1.5s)', 'IdMeta truncated / wrapped', 'Disclosure closed', 'Disclosure open (chevron rotated)'],
  do: [
    'Use `IdMeta` for a client id, an issuer or another value someone pastes.',
    'Put a limitation or the mechanism behind a screen in a `Disclosure`.',
    'Keep the summary short and in sentence case: "How billing is counted".',
  ],
  dont: [
    'Make an id the name of a row or the primary text.',
    'Put the task\'s required inputs or a known failure inside a `Disclosure`.',
    'Nest one disclosure inside another.',
  ],
  a11y: [
    'The copy button is a kit icon button named "<label> <value>", and "Copied" after a successful copy.',
    'The value is a `<code>` element in the sans face with tabular figures; truncation is visual only and the full value is in the DOM.',
    '`Disclosure` is a native `<details>` and `<summary>`: keyboard operable and announced as expanded or collapsed by the platform, with an accent focus ring; the chevron is `aria-hidden`.',
  ],
};
