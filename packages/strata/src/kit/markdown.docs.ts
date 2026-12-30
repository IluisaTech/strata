import type { ComponentDoc } from './docs/types';

export const doc: ComponentDoc = {
  entry: 'markdown',
  components: ['Markdown'],
  summary: 'The one safe way to render Markdown: no raw HTML, no dangerous links, no third-party pictures, headings under the page\'s own.',
  variants: [
    { name: 'Markdown', use: 'Default. A README, a note, a run summary.' },
    { name: 'Markdown density="compact"', use: 'A comment or a card.' },
    { name: 'Markdown density="preview" lines', use: 'An excerpt in a clipped row (a pinned message, a search hit): cut at `lines` (3), no Copy button or scrolling code, no table region, links and tasks drawn as words.' },
    { name: 'Markdown tableStyle', use: 'How the document\'s tables draw: the `DataTable` choices (`rules`, `striped`, `density`, `header`), so a table in a document looks like the tables around it. The editor takes the same `tableStyle`.' },
    { name: 'Markdown resolveImage', use: 'Pictures through your media path, drawn as kit Images.' },
    { name: 'Markdown resolveMention', use: 'Mentions by id, shown with the current name.' },
    { name: 'Markdown onToggleTask', use: 'A checklist the reader can tick; the app writes the change back.' },
  ],
  states: ['Rendered', 'Refused link (its text)', 'Picture without a resolver (a link with its alt text)', 'Unknown mention'],
  do: [
    'Render every Markdown document with Markdown (the T-50 rail flags react-markdown elsewhere).',
    'Give a resolver for pictures, so they load from this app\'s origin.',
    'Store mentions by id: [@Name](iluisa:person/<id>).',
  ],
  dont: [
    'Pass HTML through: there is no option for it.',
    'Start a document at h1 expecting a page title: it moves under the page\'s heading.',
  ],
  a11y: [
    'Headings move down to sit under the page\'s heading; content never adds an h1.',
    'External links say "(opens in new tab)" to assistive tech.',
    'Tables scroll in a region named by the heading before them; code blocks scroll and take focus.',
    'Task checkboxes are named by their text.',
  ],
  guards: ['markdown.safety.test.tsx', 'markdown.headings.test.tsx', 'markdownSafe.test.ts'],
};
