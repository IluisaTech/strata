# ShortcutList

> The body of a "Keyboard shortcuts" sheet: groups of shortcuts, each a description and its keys, filterable.

Import: `import { ShortcutList } from '@iluisa/strata/kit';` · Specialist component: reach for the core set first. · Category: Data display.

## When to use it
- Inside a Dialog titled "Keyboard shortcuts", opened from a menu row or shift+?.
- With a search field above it, passing what is typed as query.

## Use something else when
- For one shortcut beside an action; that is Kbd. → `Kbd` ([card](kbd.md))

## It replaces
- a table of keys: ShortcutList groups by place, draws keys per platform, filters and says when nothing matches.

## Variants
- `ShortcutList groups`: Default. Inside a `Dialog` titled "Keyboard shortcuts", opened from a menu row or `shift+?`.
- `ShortcutList query`: With a search field above it: shows only the matching shortcuts, and says when none match.
- `ShortcutList columns={1}`: A narrow panel, or a list short enough for one column.

## States
- Default
- Filtered
- No match ("No shortcut matches …")

## Do
- Write each shortcut once with `mod`; it is drawn for the viewer's platform.
- Group by where the shortcut works (Board, Task, Anywhere).
- List the same shortcuts the menus and tooltips show.

## Don't
- Build the sheet from a table or your own two-column grid.
- List a shortcut that does nothing on the current page.

## Accessibility
- Each group is a section named by its heading, with a description list inside: the description is the term, the keys its definition.
- Keys are read as words ("Command K", "G then A").
- Headings sit under the dialog's title (h3 by default), or one below a numeric HeadingLevel frame.
- A filtered list with no match says so in a status message.

## Props

| Component | Prop | Type | Default | Notes |
|---|---|---|---|---|
| ShortcutList | `groups` (required) | `readonly ShortcutGroup[]` |  |  |
| ShortcutList | `query` | `string` |  | Narrows the list to shortcuts whose description or keys contain it (case-insensitive). |
| ShortcutList | `platform` | `'other' \| 'mac'` |  | Draw the keys for this platform. Unset, the viewer's. |
| ShortcutList | `headingLevel` | `2 \| 3 \| 4 \| 5 \| 6` |  | The groups' heading level. Default 3, under a dialog's title (an `h2`); inside a numeric `HeadingLevel` frame, one below it. |
| ShortcutList | `columns` | `1 \| 2` | `2` | `2` (default) sets groups in two columns where the box is wide enough; `1` keeps one. |
| ShortcutList | `className` | `string` | `''` |  |

## Example

The code the site runs on its ShortcutList page (`#/shortcut-list`).

```tsx
import { useState } from 'react';
import { ShortcutList, TextField } from '@iluisa/strata/kit';

const GROUPS = [
  { title: 'Anywhere', shortcuts: [{ keys: 'mod+k', label: 'Open the command palette' }, { keys: 'shift+?', label: 'Show keyboard shortcuts' }] },
  { title: 'Board', shortcuts: [{ keys: 'c', label: 'New card' }, { keys: 'f', label: 'Filter cards' }, { keys: 'g a', label: 'Go to assigned to me' }] },
  { title: 'Task', shortcuts: [{ keys: 'e', label: 'Edit the title' }, { keys: 'l', label: 'Add a label' }, { keys: 'esc', label: 'Close the card' }] },
];

export default function Sheet() {
  const [query, setQuery] = useState('');
  return (
    <div className="grid gap-3">
      <TextField label="Search shortcuts" value={query} onChange={setQuery} />
      <ShortcutList groups={GROUPS} query={query} />
    </div>
  );
}
```
