import type { ComponentDoc } from '../docs/types';

export const doc: ComponentDoc = {
  entry: 'FormatBar',
  components: ['FormatBar'],
  summary: 'A floating format toolbar over selected words in a Strata rich text, for text edited in place (a block\'s rich prop on a canvas, a caption). It draws only what the text takes, and its link field searches pages through `pickLink`.',
  variants: [
    { name: 'FormatBar view marks blocks', use: 'Default: bold, italic and link over paragraphs. `marks` adds `code`; `blocks` adds `list`, `heading3`, `heading4`.' },
    { name: 'FormatBar pickLink', use: 'The link field searches the site\'s pages (label, address, a detail line) as well as taking a pasted address.' },
    { name: 'FormatBar anchorRect', use: 'The text is drawn where the bar can\'t measure it (a scaled frame): the host says where the selection is.' },
    { name: 'FormatBar onComment', use: 'Adds Comment for the selected words.' },
  ],
  states: ['hidden (no selection)', 'shown', 'mark on (pressed)', 'inside a link (Edit link)', 'link field empty', 'searching pages', 'pages found', 'no pages match', 'search failed', 'address refused'],
  do: [
    'Pass the same `marks` and `blocks` the stored prop allows, so the bar never offers what the page won\'t show.',
    'Return a page\'s title as `label` and its path as `href` from `pickLink`.',
  ],
  dont: [
    'Use it as a document\'s main toolbar; that is `MarkdownEditor`\'s.',
    'Offer a mark the renderer drops.',
  ],
  a11y: [
    '`role="toolbar"` named "Format", one Tab stop: Alt+F10 in the text moves into it, ← → Home End between its buttons, Esc back to the text with the selection kept.',
    'Toggles are buttons with `aria-pressed`; each has a name and a tooltip with its shortcut. Mod-B, Mod-I and Mod-K work in the text; a mark the text doesn\'t take does nothing.',
    'The link field is a combobox with a listbox of pages (↑ ↓, Enter); searching, no match and a refused address are announced in a status region.',
  ],
  guards: ['FormatBar.test.tsx'],
};
