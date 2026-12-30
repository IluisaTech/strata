# IdMeta

> An ID in mono, shortened to fit, with a copy button.

Import: `import { IdMeta, IdLink } from '@iluisa/strata/kit';` · Core component. · Category: Data display.

## When to use it
- An ID a person may need to paste: a resource ID, a commit, a key fingerprint.
- wrap for a value that must be read whole before pasting (a DNS record value).

## Use something else when
- For a command to run. → `CommandBlock` ([card](command-block.md))
- For a name; names are labels, not IDs, and lead the row. → `DataTable` ([card](data-table.md))

## It replaces
- Local copy-ID buttons: truncation, mono and the copy confirmation are IdMeta.

## Variants
- `IdMeta wrap`: Breaks a long value across lines instead of truncating, for a value read in full before pasting (a DNS record).
- `IdMeta label`: The verb in the copy button's name; "Copy" by default.
- `IdLink`: A link to a branch, a commit SHA or a run inside a line: the value in ink with tabular figures and no underline until hover or focus, so a row of them reads as values. Follows the app's router.

## States
- IdMeta default
- IdMeta copied (check glyph for 1.5s)
- IdMeta truncated / wrapped

## Do
- Use `IdMeta` for a client id, an issuer or another value someone pastes.
- Keep the summary short and in sentence case: "How billing is counted".

## Don't
- Make an id the name of a row or the primary text.
- Nest one disclosure inside another.

## Accessibility
- The copy button is a kit icon button named "<label> <value>", and "Copied" after a successful copy.
- The value is a `<code>` element in the sans face with tabular figures; truncation is visual only and the full value is in the DOM.

## Props

| Component | Prop | Type | Default | Notes |
|---|---|---|---|---|
| IdMeta | `value` (required) | `string` |  | The identifier to show and copy. Truncated to one line unless `wrap` is set. |
| IdMeta | `label` | `string` | `'Copy'` | The Copy button's accessible verb; it is read as "<label> <value>". Default `'Copy'`. |
| IdMeta | `className` | `string` | `''` |  |
| IdMeta | `wrap` | `boolean` | `false` | Break a long value across lines instead of truncating it, for a value a person has to read in full before pasting (a DNS record). |
| IdLink | `to` (required) | `string` |  | Where it goes: a path in the app. |
| IdLink | `children` (required) | `ReactNode` |  | The identifier as shown ("main", "a1b2c3d", "#482"). |
| IdLink | `title` | `string` |  | The full value, when the shown one is shortened. |
| IdLink | `className` | `string` | `''` |  |

## Example

The code the site runs on its IdMeta page (`#/id-meta`), which has 2 more.

```tsx
import { IdMeta } from '@iluisa/strata/kit';

export default function AnIdWithCopy() {
  return <IdMeta value="okta-acme" />;
}
```
