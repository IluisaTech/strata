# SearchSelect

> A searchable picker for one value from a long or loaded list; MultiSearchSelect picks several.

Import: `import { SearchSelect, MultiSearchSelect } from '@iluisa/strata/kit';` · Specialist component: reach for the core set first. · Category: Forms.

## When to use it
- More options than fit in a Select, or options loaded from the server.
- Show loading while options load and an empty message when the search matches nothing.
- Use MultiSearchSelect for people, labels or repositories picked together.

## Use something else when
- For a dozen fixed options. → `Select` ([card](select.md))
- For a short list whose options carry a hint or an icon. → `Listbox` ([card](listbox.md))

## Variants
- `SearchSelect onSearch`: Server-side search: the caller debounces and replaces `options`; otherwise options filter on label, value and sublabel.
- `SearchSelect allowCustom`: A power-user escape: "Use “typed text”" takes the query verbatim as the value.
- `PickerOption.sublabel`: A second line, usually the id, so the raw value stays visible beside the name.
- `PickerOption.chosenLabel`: Shorter text for the closed control once chosen ("Madrid (GMT+1)"), so a narrow form column shows the choice whole; the list row keeps its label and sublabel.

## States
- closed
- open
- highlighted option
- selected option (check, or tint)
- disabled option
- no options / no matches
- loading (spinner, "Searching…")
- disabled control

## Do
- Use `SearchSelect` for any entity reference (a member, a secret, a cluster), fed from its list or search API.
- Put the control in a `Field`: the trigger takes the field's label and help, as an input does. Pass `ariaLabel` only when there is no visible label (a toolbar picker), and never beside a `Field` label.

## Don't
- Ask people to paste a raw id where a `SearchSelect` could list the options.
- Use `allowCustom` where a typo would point at the wrong thing silently.

## Accessibility
- Both triggers are named by their label followed by the value they show ("Region us-east-1"), through `aria-labelledby`, so the name begins with the words on screen. The label is the enclosing `Field`'s, or `ariaLabel` (kept for assistive technology), or `ariaLabelledBy`.
- `SearchSelect`: the search field is a `role="combobox"` with `aria-activedescendant`; Up and Down move, Enter picks (or uses the typed text with `allowCustom`), and Escape closes and returns focus to the trigger. Picking also returns focus to the trigger.
- `SearchSelect` with a value has a clear button beside the trigger (not inside it), named "Clear <label>", that returns focus to the trigger; Delete or Backspace on the trigger clears too. Typing says how many rows match in a polite status.
- `MultiSearchSelect` chips are a list named by the label; each has a 24 by 24 remove button named "Remove <label>". After a removal focus moves to the next chip, else the previous one, else the picker. The picker's name says what is chosen ("Reviewers 2 chosen: Lee Wong, Ana Ruiz. Add a reviewer…"), and each add or removal is said in a polite status.

## Props

| Component | Prop | Type | Default | Notes |
|---|---|---|---|---|
| SearchSelect | `value` (required) | `string` |  | The chosen option's `value`, or `''` for none. Controlled. A value with no matching option is shown as the raw text. |
| SearchSelect | `onChange` (required) | `(v: string) => void` |  | Called with the picked option's `value`, or with `''` when the person clears the choice (the ✕ button, or Delete or Backspace on the control). |
| SearchSelect | `options` (required) | `PickerOption[]` |  | The choices. Without `onSearch` they are filtered in the browser by label, value and sublabel as the person types. |
| SearchSelect | `describedBy` | `string` |  | The id of the line that says why the picker is off (or what it does); the rails want a disabled control's reason tied to it. |
| SearchSelect | `searchPlaceholder` | `string` |  | The open list's search field text. Defaults to `placeholder`. Use it when the trigger says what to do and the field should say what it searches. |
| SearchSelect | `placeholder` | `string` | `'Search…'` | The closed control's text while nothing is chosen. Defaults to "Search…". |
| SearchSelect | `loading` | `boolean` | `false` | Shows a spinner in the control, and "Searching…" in place of `emptyText` while the list is empty. |
| SearchSelect | `allowCustom` | `boolean` | `false` | Offers the typed text as a choice ("Use …") when it matches no option, so a value outside the list can be entered. |
| SearchSelect | `disabled` | `boolean` | `false` | Stops the list from opening and hides the clear button. |
| SearchSelect | `onSearch` | `((query: string) => void)` |  | Called with the search text on every keystroke, and with `''` after a pick. When set, the kit does not filter `options`: pass the server's results back as `options`. Debounce in the caller if needed. |
| SearchSelect | `emptyText` | `string` | `'No matches.'` | The text in the open list when nothing matches. Defaults to "No matches.". |
| SearchSelect | `ariaLabel` | `string` |  | The control's name, when no `Field` label names it; read before the chosen value. Also names the list and its search field. |
| MultiSearchSelect | `values` (required) | `string[]` |  | The chosen options' values, drawn as removable chips in this order. Controlled. |
| MultiSearchSelect | `onChange` (required) | `(v: string[]) => void` |  | Called with the whole new list: a pick appends to it and a chip's ✕ removes from it. |
| MultiSearchSelect | `options` (required) | `PickerOption[]` |  | The choices. Options already in `values` are left out of the list. |
| MultiSearchSelect | `placeholder` | `string` | `'Search…'` | The picker's text. Defaults to "Search…". |
| MultiSearchSelect | `loading` | `boolean` | `false` | Shows a spinner in the picker while options load. |
| MultiSearchSelect | `allowCustom` | `boolean` | `false` | Offers the typed text as a choice when it matches no option. |
| MultiSearchSelect | `onSearch` | `((query: string) => void)` |  | Called with the search text as the person types. When set, pass the server's results back as `options`; the kit does not filter them. |
| MultiSearchSelect | `ariaLabel` | `string` |  | The picker's accessible name, when no `Field` label names it. |

## Taste rules that name it
- T-23 One choice control per job: Pick the control by the job (see TASTE.md).
- T-37 Never ask for a raw id: Every entity reference (a principal, secret, product, cluster, org or resource) is picked with `SearchSelect`, fed by the list or search API. Show the mono id as the sublabel, and use `allowCustom` as the escape hatch.

## Example

The code the site runs on its SearchSelect page (`#/search-select`), which has 2 more.

```tsx
import { useState } from 'react';
import { Field, SearchSelect, type PickerOption } from '@iluisa/strata/kit';

const REPOS: PickerOption[] = [
  { value: 'r-1', label: 'payments', sublabel: 'acme/payments' },
  { value: 'r-2', label: 'invoices', sublabel: 'acme/invoices' },
  { value: 'r-3', label: 'web-store', sublabel: 'acme/web-store' },
  { value: 'r-4', label: 'billing-worker', sublabel: 'acme/billing-worker' },
];

export default function Single() {
  const [repo, setRepo] = useState('r-1');
  return (
    <div className="page-content-read">
      <Field label="Repository">
        <SearchSelect
          value={repo}
          onChange={setRepo}
          options={REPOS}
          placeholder="Find a repository…"
        />
      </Field>
    </div>
  );
}
```
