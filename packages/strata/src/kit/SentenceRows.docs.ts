import type { ComponentDoc } from './docs/types';

export const doc: ComponentDoc = {
  entry: 'SentenceRows',
  components: ['SentenceRows', 'Term'],
  summary: 'Rules read as sentences: "Engineering → grafana · 443 · when the device passes checks". Edit turns a row, or every row, into the caller\'s fields, and a preview Well says what the edit changes. For stages, access rules and serving rules.',
  variants: [
    { name: 'editing={true}', use: 'Every row shows its fields (rules published together).' },
    { name: 'editing="<id>" + onEditRow', use: 'One row at a time, each with its own Edit button (stages).' },
    { name: 'editedKeys', use: 'Rows changed and not yet saved carry the violet edge; pair with `PendingChangesBar`.' },
    { name: 'preview', use: 'What the edit does, recounted on every change: "+4 people gain grafana".' },
    { name: 'numbered', use: 'First match wins: a position before each rule.' },
  ],
  states: ['Reading', 'One row editing', 'All rows editing with an edited row', 'Preview', 'Empty'],
  do: [
    'Wrap the nouns in `Term`; the words between them stay muted.',
    'Put advanced parts (webhooks, tracks) behind a disclosure, not in the sentence.',
    'Say the impact in the preview, with a sign and a count.',
  ],
  dont: [
    'Show raw ids or JSON in the sentence.',
    'Use it for facts about one object; that is `KeyValues`.',
  ],
  a11y: [
    'The rules are an ordered list named by `label`.',
    'Each Edit button is named with its rule: "Edit prod".',
    'An edited row is a fieldset whose legend is the rule\'s name.',
    'The preview is a Well with a polite live region, so a recount is read out.',
  ],
};
