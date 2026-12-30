# PersonFilter

> A filter chip for one person ("From: anyone") that opens a people search, beside the other filter chips.

Import: `import { PersonFilter } from '@iluisa/strata/kit';` · Specialist component: reach for the core set first. · Category: Forms.

## When to use it
- A search or list filtered by one person: From, Author, Assignee.
- Return recent people for an empty text, so most picks need no typing.

## Use something else when
- For a person field in a form. → `SearchSelect` ([card](search-select.md))

## It replaces
- a full-width SearchSelect in a filter row: a field reads as a form; the chip reads its state in the row of filters.

## Variants
- `PersonFilter value={null}`: No filter: the chip reads "From: anyone".
- `PersonFilter value={person}`: Filtered: the chip shows the face and name, takes the selected fill, and gets a clear button beside it.
- `PersonFilter search`: Asked on each change of the text with an `AbortSignal`; an empty text asks for suggestions.

## States
- Anyone
- Chosen
- Open (suggestions)
- Searching
- No people found
- Search failed
- Disabled

## Do
- Put it in the row with the other filter chips.
- Return recent people for an empty text, so most picks need no typing.

## Don't
- Use it as a form field: a form takes a SearchSelect.
- Filter by several people with it: it is one person.

## Accessibility
- The chip is a button that reads its state ("From: Lee Wong") and opens a non-modal dialog.
- The search is a combobox over a listbox: arrows move, Enter picks, Escape closes back onto the chip.
- Clear is its own Tab stop, named "Clear {label}"; the result count and failures are said in a polite status.

## Props

| Component | Prop | Type | Default | Notes |
|---|---|---|---|---|
| PersonFilter | `label` (required) | `string` |  | The filter's name, before the colon: "From", "Assignee", "Author". |
| PersonFilter | `value` (required) | `PersonFilterPerson \| null` |  | The chosen person, or `null` for anyone. Controlled. |
| PersonFilter | `onChange` (required) | `(person: PersonFilterPerson \| null) => void` |  | Called with the picked person, or `null` when cleared. |
| PersonFilter | `search` (required) | `(query: string, signal: AbortSignal) => PersonFilterPerson[] \| Promise<PersonFilterPerson[]>` |  | People for this text. `''` asks for suggestions. Sync or async; honour `signal`. |
| PersonFilter | `anyLabel` | `string` | `'anyone'` | The word for no filter. Default "anyone". |
| PersonFilter | `placeholder` | `string` | `'Search people'` | The search field's placeholder. Default "Search people". |
| PersonFilter | `disabled` | `boolean` | `false` |  |
| PersonFilter | `className` | `string` | `''` |  |

## Example

The code the site runs on its PersonFilter page (`#/person-filter`).

```tsx
import { useState } from 'react';
import { PersonFilter, type PersonFilterPerson } from '@iluisa/strata/kit';

const PEOPLE: PersonFilterPerson[] = [
  { id: 'u1', name: 'Lee Wong', sublabel: 'lee@example.com' },
  { id: 'u2', name: 'Ana Ruiz', sublabel: 'ana@example.com' },
  { id: 'u3', name: 'Sam Patel', sublabel: 'sam@example.com' },
];

export default function From() {
  const [from, setFrom] = useState<PersonFilterPerson | null>(null);
  return (
    <div className="flex flex-wrap items-center gap-2">
      <PersonFilter
        label="From"
        value={from}
        onChange={setFrom}
        search={(q) => PEOPLE.filter((p) => p.name.toLowerCase().includes(q.toLowerCase())).slice(0, q ? 8 : 2)}
      />
      <span className="text-sm text-ink-muted">{from ? `Messages from ${from.name}` : 'Messages from anyone'}</span>
    </div>
  );
}
```
