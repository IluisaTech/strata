# QuickPick

> Pick one value from one typed list in a modal box, with the current value marked; the command palette's engine with one source.

Import: `import { QuickPick } from '@iluisa/strata/kit';` · Specialist component: reach for the core set first. · Category: Overlays.

## When to use it
- A keyboard pick of one property: a card's assignee, a task's board, a branch.
- Pass value so the current one is marked "Current" and active when the box opens.

## Use something else when
- For going anywhere or running anything. → `CommandPalette` ([card](command-palette.md))
- For a field in a form. → `SearchSelect` ([card](search-select.md))

## It replaces
- CommandPalette with one source: reads like global search: a group heading, no current value, Mod+Enter opens a tab.

## Variants
- `QuickPick items={list}`: A list you already hold, filtered as the reader types.
- `QuickPick items={search}`: A search of your own (sync or async); honour the `AbortSignal`.
- `QuickPick value`: The current value: marked "Current" with a tick, and the active row when the box opens.

## States
- Open, current value active
- Filtered
- Searching
- No results
- A row that cannot be picked (disabledReason)

## Do
- Name what is picked with `label` ("Assignee").
- Pass `value` so the reader sees what it is now.

## Don't
- Use it to go somewhere: that is the command palette.
- Mix kinds in one pick: one list, one kind.

## Accessibility
- A modal dialog named by `label`; focus returns to the opener on close.
- The box is a combobox over a listbox; the current row has `aria-current` and is described as "Current".
- Keys: arrows move, Enter picks, Escape clears then closes.

## Props

| Component | Prop | Type | Default | Notes |
|---|---|---|---|---|
| QuickPick | `open` (required) | `boolean` |  |  |
| QuickPick | `onOpenChange` (required) | `(open: boolean) => void` |  |  |
| QuickPick | `label` (required) | `string` |  | What is being picked, as the dialog's name and the list's ("Assignee", "Board"). |
| QuickPick | `items` (required) | `CommandItem[] \| ((query: string, signal: AbortSignal) => CommandItem[] \| Promise<CommandItem[]>)` |  | The choices: a list (filtered as you type, `filterItems`) or a search of your own (sync or async, honour `signal`). |
| QuickPick | `onPick` (required) | `(item: CommandItem) => void` |  | A row was chosen. The dialog closes first. |
| QuickPick | `value` | `string` |  | The current value's id: marked "Current" and active when the box opens. |
| QuickPick | `placeholder` | `string` | `'Find…'` | The box's placeholder. Default "Find…". |

## Example

The code the site runs on its QuickPick page (`#/quick-pick`).

```tsx
import { useState } from 'react';
import { Button, QuickPick, type CommandItem } from '@iluisa/strata/kit';

// People's names keep their capitals.
/* eslint-disable strata/sentence-case */
const PEOPLE: CommandItem[] = [
  { id: 'lee', label: 'Lee Wong', sublabel: 'Platform' },
  { id: 'ana', label: 'Ana Ruiz', sublabel: 'Design' },
  { id: 'sam', label: 'Sam Patel', sublabel: 'Support', disabledReason: 'Not on this board' },
];
/* eslint-enable strata/sentence-case */

export default function Assignee() {
  const [open, setOpen] = useState(false);
  const [who, setWho] = useState('ana');
  const name = PEOPLE.find((p) => p.id === who)?.label;
  return (
    <>
      <Button variant="secondary" onClick={() => setOpen(true)}>Assignee: {name}</Button>
      <QuickPick open={open} onOpenChange={setOpen} label="Assignee" items={PEOPLE} value={who} onPick={(p) => setWho(p.id)} />
    </>
  );
}
```
