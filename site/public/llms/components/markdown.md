# Markdown

> Written content in the house type: a README, a description, a comment.

Import: `import { Markdown } from '@iluisa/strata/kit/markdown';` · Specialist component: reach for the core set first. · Category: Data display.

## When to use it
- Any text people write in Markdown: a README, a pull request description, a comment, a note.
- Import it from @iluisa/strata/kit/markdown, which loads only where it is used.
- Use density="compact" in a comment or a card.
- Pass resolveMention for mentions and resolveImage for pictures; links pass the same safety check as the rest of the kit.
- Pass onToggleTask to make task boxes live.

## Use something else when
- For a short message about the page; that is a Callout. → `Callout` ([card](callout.md))

## It replaces
- react-markdown with your own styles: its links, pictures and raw HTML are not checked, and its type does not match the page; Markdown does both.
- `dangerouslySetInnerHTML`: it runs whatever the author wrote.

## Variants
- `Markdown`: Default. A README, a note, a run summary.
- `Markdown density="compact"`: A comment or a card.
- `Markdown density="preview" lines`: An excerpt in a clipped row (a pinned message, a search hit): cut at `lines` (3), no Copy button or scrolling code, no table region, links and tasks drawn as words.
- `Markdown tableStyle`: How the document's tables draw: the `DataTable` choices (`rules`, `striped`, `density`, `header`), so a table in a document looks like the tables around it. The editor takes the same `tableStyle`.
- `Markdown resolveImage`: Pictures through your media path, drawn as kit Images.
- `Markdown resolveMention`: Mentions by id, shown with the current name.
- `Markdown onToggleTask`: A checklist the reader can tick; the app writes the change back.

## States
- Rendered
- Refused link (its text)
- Picture without a resolver (a link with its alt text)
- Unknown mention

## Do
- Render every Markdown document with Markdown (the T-50 rail flags react-markdown elsewhere).
- Give a resolver for pictures, so they load from this app's origin.
- Store mentions by id: [@Name](iluisa:person/<id>).

## Don't
- Pass HTML through: there is no option for it.
- Start a document at h1 expecting a page title: it moves under the page's heading.

## Accessibility
- Headings move down to sit under the page's heading; content never adds an h1.
- External links say "(opens in new tab)" to assistive tech.
- Tables scroll in a region named by the heading before them; code blocks scroll and take focus.
- Task checkboxes are named by their text.

## Props

| Component | Prop | Type | Default | Notes |
|---|---|---|---|---|
| Markdown | `children` (required) | `string` |  | The source: Markdown with GFM (tables, task lists, strikethrough, autolinks). |
| Markdown | `headingBase` | `2 \| 3 \| 4` |  | The level the document's `#` renders at. Default: one below the surrounding `HeadingLevel`, else 2. |
| Markdown | `resolveImage` | `MarkdownImageResolver` |  | Pictures → kit `Image`. Absent: each picture is a link with its alt text. |
| Markdown | `imageOrigins` | `ImageOrigins` |  | Where pictures may be requested from besides this site (origins, or patterns tested against an origin; the editor's `imageOrigins`), judged on the address `resolveImage` returns (a media proxy on this site serves any picture). Anything else is never requested: a blocked picture naming its host. Default: this site only. |
| Markdown | `resolveMention` | `MarkdownMentionResolver` |  | Mentions → their current label, by id. |
| Markdown | `onToggleTask` | `((index: number, checked: boolean) => void)` |  | Makes task-list checkboxes live: `index` counts the document's tasks from 0. |
| Markdown | `density` | `'comfortable' \| 'compact' \| 'preview'` | `'comfortable'` | `comfortable` (default), `compact` (a comment, a card) or `preview`: a clipped excerpt (a dock row, a search hit). A preview is cut at `lines`, draws no block chrome (a code block has no Copy button and wraps instead of scrolling, a table is not a focusable region), ticks no tasks and shows a picture as its words. |
| Markdown | `lines` | `number` | `3` | `density="preview"`: the lines shown before the cut. Default 3. |
| Markdown | `tableStyle` | `TableStyle` |  | How the document's tables draw: the `DataTable` choices (`rules`, `striped`, `density`, `header`). |
| Markdown | `className` | `string` | `''` |  |

## Taste rules that name it
- T-50 Markdown renders through the kit: Every Markdown document is drawn by the kit's `Markdown` (`@iluisa/strata/kit/markdown`). It drops raw HTML, keeps only safe links, draws pictures through your resolver, and puts the document's headings under the page's own. Never import another renderer, never `rehype-raw`, and never put rendered Markdown in `dangerouslySetInnerHTML`.

## Example

The code the site runs on its Markdown page (`#/markdown`), which has 2 more.

```tsx
import { Markdown } from '@iluisa/strata/kit/markdown';

const README = `# Billing worker

Reads finished runs and writes one invoice line per run.

## Run it locally

1. Copy \`.env.example\` to \`.env\`.
2. Start it:

\`\`\`sh
npm run dev
\`\`\`

## Settings

| Name | Default | What it does |
| --- | --- | --- |
| \`BATCH_SIZE\` | 100 | Runs read per pass |
| \`DRY_RUN\` | false | Logs lines without writing them |

See [the runbook](https://docs.example.com/billing) for alerts.
`;

export default function AReadme() {
  return <Markdown>{README}</Markdown>;
}
```
