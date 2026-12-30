# Disclosure

> The paragraph behind a page's one sentence, one click away and closed by default.

Import: `import { Disclosure } from '@iluisa/strata/kit';` · Core component. · Category: Layout and containers.

## When to use it
- An explanation of a limit or a mechanism that only some readers want.
- Word the summary as what is inside ("How billing is counted"), in sentence case.
- Use heading when the summary heads a section.

## Use something else when
- For a whole section that folds, with a title and a count. → `SectionDisclosure` ([card](section-disclosure.md))
- For a sentence everyone must read; say it in a Callout. → `Callout` ([card](callout.md))

## It replaces
- `<details><summary>…</summary></details>`: a raw details with the platform triangle; Disclosure draws the kit chevron and the quiet label.

## Variants
- `Disclosure summary`: The line that opens it; "More about this" by default.
- `Disclosure defaultOpen`: Starts open, for the rare page where the detail is usually wanted.

## States
- Disclosure closed
- Disclosure open (chevron rotated)

## Do
- Put a limitation or the mechanism behind a screen in a `Disclosure`.
- Keep the summary short and in sentence case: "How billing is counted".

## Don't
- Make an id the name of a row or the primary text.
- Put the task's required inputs or a known failure inside a `Disclosure`.
- Nest one disclosure inside another.

## Accessibility
- The copy button is a kit icon button named "<label> <value>", and "Copied" after a successful copy.
- The value is a `<code>` element in the sans face with tabular figures; truncation is visual only and the full value is in the DOM.
- `Disclosure` is a native `<details>` and `<summary>`: keyboard operable and announced as expanded or collapsed by the platform, with an accent focus ring; the chevron is `aria-hidden`.

## Props

| Component | Prop | Type | Default | Notes |
|---|---|---|---|---|
| Disclosure | `children` (required) | `ReactNode` |  | The paragraph behind the page's one sentence. |
| Disclosure | `summary` | `ReactNode` | `'More about this'` | The line that opens it, worded as what is inside. Defaults to "More about this". |
| Disclosure | `className` | `string` | `''` |  |
| Disclosure | `heading` | `boolean` | `false` | Set when the summary heads a section: it is drawn in medium ink, as the `SectionDisclosure` label. Default: the quiet label of a meta line. |
| Disclosure | `bodyClassName` | `string` | `'max-w-3xl space-y-2 leading-relaxed'` | The open body's layout under the summary (default: a reading measure). |
| Disclosure | `defaultOpen` | `boolean` | `false` | Starts open, for the rare page where the detail is usually wanted. Defaults to `false`. |

## Example

The code the site runs on its Disclosure page (`#/disclosure`), which has 1 more.

```tsx
import { Disclosure } from '@iluisa/strata/kit';

export default function ClosedByDefault() {
  return (
    <div className="page-content-read space-y-2">
      <p className="text-sm text-ink">Spend is counted to the minute.</p>
      <Disclosure summary="How billing is counted">
        <p>
          Each running replica is billed per minute from the moment it starts until it stops. A
          sleeping app is not billed; waking it starts the clock again.
        </p>
      </Disclosure>
    </div>
  );
}
```
