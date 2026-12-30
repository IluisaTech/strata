# LinkRow

> One linked item on one line: icon, title in ink, muted facts, status at the end, a remove button outside the link.

Import: `import { LinkRow } from '@iluisa/strata/kit';` · Specialist component: reach for the core set first. · Category: Data display.

## When to use it
- A task's links, blockers, sub-tasks or due-outs, where each item opens and can be unlinked.
- Pass href, onOpen, or both: a plain click opens in place and a modified click follows the address.

## Use something else when
- For a row with its own several actions. → `ActionRow` ([card](action-row.md))
- For a mention inside running text. → `MarkdownEditor` ([card](markdown-editor.md))

## It replaces
- a link with a remove button inside it: nested interactive content; LinkRow keeps remove a sibling of the link.

## Variants
- `LinkRow href`: The item has a page in the app: the row is the kit's router link.
- `LinkRow onOpen`: The item opens in place (a panel in the same view): the row is a button.
- `LinkRow href onOpen`: Opens in place on a plain click; a modified or middle click still follows the address to a new tab.
- `LinkRow onRemove`: The item can be unlinked from here: a remove button after the row.
- `LinkRow muted`: An item the viewer cannot see, or that has gone: the title steps back.

## States
- Default
- Hover (the row fills, the title underlines)
- Focus-visible (ring inside the row)
- Muted
- Text only (no href, no onOpen)

## Do
- Give the status a word; the dot never says it alone.
- Keep facts to one or two short words each.

## Don't
- Put a second action inside the row: it is one target.
- Colour the title with the accent: titles are ink.

## Accessibility
- The icon, title and facts are one link or button, named by its text.
- Remove is its own Tab stop, named "Remove {title}" unless `removeLabel` says otherwise.
- The status dot is decorative beside its word.

## Props

| Component | Prop | Type | Default | Notes |
|---|---|---|---|---|
| LinkRow | `title` (required) | `string` |  | What it is: the row's title, in ink. |
| LinkRow | `icon` | `ReactNode` |  | A glyph for its kind (lucide, 16 px). Decorative. |
| LinkRow | `meta` | `readonly (string \| false \| null \| undefined)[]` |  | Muted facts after the title ("Task", "Due Fri"), joined by " · ". Empty ones are dropped. |
| LinkRow | `status` | `LinkRowStatus` |  | Its state, at the end of the row. |
| LinkRow | `href` | `string` |  | Opens a path in the app (the kit's router link). |
| LinkRow | `onOpen` | `(() => void)` |  | Opens it in place (a panel). With `href` too, a plain click calls this and a modified click follows `href`. |
| LinkRow | `onRemove` | `(() => void)` |  | Draws a remove button after the row. |
| LinkRow | `removeLabel` | `string` |  | The remove button's name. Default "Remove {title}". |
| LinkRow | `muted` | `boolean` | `false` | Quieter title: an item you cannot see or that has gone. |
| LinkRow | `className` | `string` | `''` |  |

## Example

The code the site runs on its LinkRow page (`#/link-row`).

```tsx
import { useState } from 'react';
import { GitPullRequest, CheckSquare } from 'lucide-react';
import { LinkRow } from '@iluisa/strata/kit';

const LINKS = [
  { id: 't42', icon: <CheckSquare />, title: 'Ship the importer', meta: ['Task', 'Due Fri'], status: { state: 'running' as const, label: 'In progress' } },
  { id: 'pr7', icon: <GitPullRequest />, title: 'Read the new header format', meta: ['PR 7', 'api'], status: { state: 'succeeded' as const, label: 'Merged' } },
  { id: 't9', icon: <CheckSquare />, title: 'Old task you cannot see', meta: ['Task'], muted: true },
];

export default function TaskLinks() {
  const [links, setLinks] = useState(LINKS);
  const [opened, setOpened] = useState<string | null>(null);
  return (
    <div className="grid gap-1">
      {links.map((l) => (
        <LinkRow
          key={l.id}
          href={`#${l.id}`}
          onOpen={l.muted ? undefined : () => setOpened(l.id)}
          icon={l.icon}
          title={l.title}
          meta={l.meta}
          status={l.status}
          muted={l.muted}
          onRemove={() => setLinks((xs) => xs.filter((x) => x.id !== l.id))}
        />
      ))}
      <p className="text-xs text-ink-muted" aria-live="polite">{opened ? `Opened ${opened} in place` : 'A plain click opens in place; a modified click follows the link.'}</p>
    </div>
  );
}
```
