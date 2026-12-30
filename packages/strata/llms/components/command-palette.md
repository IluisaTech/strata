# CommandPalette

> Find and run anything from one box; each source fills its own group.

Import: `import { CommandPalette, filterItems } from '@iluisa/strata/kit';` · Specialist component: reach for the core set first. · Category: Overlays.

## When to use it
- An app with more places and actions than its navigation shows.
- Give it sources (pages, recent items, a search); each returns rows for the text typed and honours its abort signal.
- The kit binds no key: call useCommandPaletteShortcut('mod+k', open) where the app starts.

## Use something else when
- For picking one value in a form. → `SearchSelect` ([card](search-select.md))
- For actions on one object. → `Menu` ([card](menu.md))

## It replaces
- A modal with a filtered list: a hand-made palette loses the active row for screen readers; CommandPalette is a combobox over grouped options.

## Variants
- `CommandPalette sources`: One group per source; each is asked on every change of the text with an `AbortSignal`, and its rows stream in as they arrive.
- `CommandPalette onRun`: Runs the chosen row; `newTab` is set when it was chosen with Mod+Enter or a middle click.
- `CommandItem disabledReason`: A row that cannot run now stays in the list and says why.
- `CommandItem shortcut`: A key that runs the row from anywhere, drawn at the row's end.

## States
- Empty box (every source's default rows)
- Searching
- Results in groups
- No results
- A source that failed
- A row that cannot run
- Phone (full screen)

## Do
- Open it on Mod+K from anywhere, including from a text field.
- Return a short default list for the empty box: recent places and the common actions.
- Honour the `AbortSignal` in an async source.

## Don't
- Hide a row that cannot run; say why.
- Put a form in the palette; run the action and open its page.
- Use the accent for the active row; it is the sunken ground.

## Accessibility
- A modal dialog on the kit's layer stack: focus moves to the box and returns on close, Tab stays inside, and the page behind is inert.
- The box is a `combobox` over a grouped `listbox`; the active row is `aria-activedescendant`, so focus never leaves the box.
- Groups are named by their headings; a row that cannot run is `aria-disabled` and described by its reason.
- A polite status says "Searching…" and then how many results there are.
- A key pressed while an input method is composing belongs to the input method.

## Functions
- `filterItems(items: CommandItem[], query: string): CommandItem[]`: Rows whose label, sublabel or keywords contain every word of `query` (case and accents ignored), best first.

## Props

| Component | Prop | Type | Default | Notes |
|---|---|---|---|---|
| CommandPalette | `open` (required) | `boolean` |  |  |
| CommandPalette | `onOpenChange` (required) | `(open: boolean) => void` |  |  |
| CommandPalette | `sources` (required) | `CommandSource[]` |  |  |
| CommandPalette | `onRun` (required) | `(item: CommandItem, how: { newTab: boolean; source: string; }) => void` |  | Runs the row. `newTab` when it was chosen with Mod+Enter or a middle click. |
| CommandPalette | `placeholder` | `string` |  | The box's placeholder. Default "Search or jump to…". |
| CommandPalette | `label` | `string` |  | The dialog's name. Default "Command palette". |
| CommandPalette | `initialQuery` | `string` |  | Text the box opens with. |

## Example

The code the site runs on its CommandPalette page (`#/command-palette`).

```tsx
import { useState } from 'react';
import { Button, CommandPalette, Kbd, filterItems, type CommandItem, type CommandSource } from '@iluisa/strata/kit';

const PAGES: CommandItem[] = [
  { id: 'apps', label: 'Apps', shortcut: 'g a' },
  { id: 'code', label: 'Code', shortcut: 'g c' },
  { id: 'billing', label: 'Billing', disabledReason: 'Only owners see billing' },
];
const REPOS: CommandItem[] = [
  { id: 'payments-api', label: 'payments-api', sublabel: 'platform / payments' },
  { id: 'site', label: 'site', sublabel: 'web', keywords: ['docs'] },
];

const SOURCES: CommandSource[] = [
  { id: 'pages', heading: 'Pages', search: (q) => filterItems(PAGES, q) },
  { id: 'repos', heading: 'Repositories', search: (q) => filterItems(REPOS, q) },
];

export default function SourcesAndGroups() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>Search <Kbd keys="mod+k" decorative /></Button>
      <CommandPalette open={open} onOpenChange={setOpen} sources={SOURCES} onRun={() => setOpen(false)} />
    </>
  );
}
```
