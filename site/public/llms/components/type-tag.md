# TypeTag

> What a thing is: a kind, a protocol, a scope, in a quiet neutral tag.

Import: `import { TypeTag } from '@iluisa/strata/kit';` · Specialist component: reach for the core set first. · Category: Status.

## When to use it
- Name a kind beside a name: repository, SAML, oci.
- Make it removable (`onRemove`) in a list of chosen scopes or labels.

## Use something else when
- For a state; a tone on a kind reads as a state. → `StatusTag` ([card](status-tag.md))
- For a choice the person toggles. → `ToggleChips` ([card](toggle-chips.md))

## It replaces
- A hand-styled kind badge: a `span` with a border and a background naming a kind ("Postgres", "Function"); `TypeTag` draws it in the kit's shape and tone.

## Variants
- `TypeTag onRemove + removeLabel`: A tag in an editable list, with its own small remove control.

## States
- success
- info (in motion)
- warning (needs a person)
- danger (broke)
- neutral (a state, not a failure: disabled, archived, off)
- spinning
- TypeTag removable

## Do
- Pass a state, and let the map choose the word and the tone.
- Run a server string through `statusOf()` before it reaches `state`.
- Use `TypeTag` for a kind and `StatusTag` for a condition, never the other way round.

## Don't
- Draw a status as a filled pill, a ring or uppercase text; `count` in `@iluisa/strata/rails` counts badge markup.
- Pick a tone for a word; "Disabled" is neutral everywhere. One colour per state word: Running is info in a header, a lens and a replica grid alike.
- Draw a tinted capsule for a run's state; `RunHeader` draws the same dot and word.
- Hand-roll a bare "×" beside a tag; pass `onRemove` and `removeLabel`.

## Accessibility
- The state is in the word, never in colour alone; the dot is `aria-hidden`.
- `TypeTag`'s remove is a native button with `aria-label={removeLabel}` and a focus ring. The type does not require `removeLabel`, so always pass one.
- `title` on either is a mouse-only hint; do not put information there that is not also in the text.

## Props

| Component | Prop | Type | Default | Notes |
|---|---|---|---|---|
| TypeTag | `children` (required) | `ReactNode` |  | The tag's text. |
| TypeTag | `title` | `string` |  | A native tooltip on the tag (the `title` attribute). |
| TypeTag | `className` | `string` | `''` |  |
| TypeTag | `onRemove` | `(() => void)` |  | Makes the tag removable. `removeLabel` is the control's accessible name. |
| TypeTag | `removeLabel` | `string` |  | The remove button's accessible name ("Remove admin"). Pass it whenever `onRemove` is set. |

## Taste rules that name it
- T-02 Green means status, and only status: The accent is neutral: ink on light, silver on dark. Green appears only on a status (healthy, success, ok, ready). A button, a link, a heading, a kind tag or decoration is never green. Branding greens are neutralised. Category colours in charts are allowed (T-48).
- T-04 A status takes its colour from the one map: States are shown with `StatusTag state="…"`, which reads `STATUS` and `statusOf()`. A screen never picks a tone for a state, and never keeps a local tone map. A new word goes into `status.ts`, never into a screen.
- T-15 No hand-built chrome: A bordered box is a `Surface`. A tag or badge is a `StatusTag` (a state) or a `TypeTag` (a kind). Never define a local `*Badge`, `*Chip` or `*Pill` that draws its own chrome.
- T-40 Mark example data once: Mark example or sample data once per panel with a tag, not in every sentence.

## Example

The code the site runs on its TypeTag page (`#/type-tag`), which has 1 more.

```tsx
import { TypeTag } from '@iluisa/strata/kit';

export default function Kinds() {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <TypeTag>repository</TypeTag>
      <TypeTag>SAML</TypeTag>
      <TypeTag title="An OCI image registry">oci</TypeTag>
    </div>
  );
}
```
