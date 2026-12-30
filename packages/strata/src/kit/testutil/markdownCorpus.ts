/**
 * Each text must come back byte for byte: parsed and written back, seeded into a
 * shared Yjs document and read out, and opened in the editor with or without
 * others.
 */
import { RICH_CORPUS } from './richMarkdown';

export const MARKDOWN_CORPUS: Record<string, string> = {
  ...RICH_CORPUS,
  'a working document': [
    '# Launch plan',
    '',
    'Owner: **Ana**. Due _Friday_.',
    '',
    '## Scope',
    '',
    '- Ship the beta',
    '  - to the first ten teams',
    '- Write the [notes](https://example.com/notes)',
    '',
    '## Risks',
    '',
    '1. Capacity',
    '2. Sign-off',
    '',
    '> Keep the scope small.',
    '',
    '| Item | Owner |',
    '| --- | --- |',
    '| Docs | Sam |',
    '',
    '```sh',
    'make release',
    '',
    'make verify',
    '```',
    '',
  ].join('\n'),
  'repeated blocks': 'Same.\n\nSame.\n\n# Same\n\n# Same\n\n- a\n- a\n',
  'hard breaks and odd spacing': 'line one  \nline two\\\nline three\n\n\n\n# After   gaps\n',
  'nested quote with a list': '> - one\n>   - two\n>\n> para\n',
  'loose and tight lists': '- tight\n- list\n\n1. loose\n\n2. list\n',
  'deep headings only': '# A\n## B\n### C\n#### D\n##### E\n###### F\n',
};
