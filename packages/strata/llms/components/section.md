# Section

> A titled part of a page: heading, count, status and actions over its content. The level comes from where it sits; weight is how loud it is.

Import: `import { Section } from '@iluisa/strata/kit';` · Core component. · Category: Layout and containers.

## When to use it
- Every titled part of a page. Nest one inside another and the heading goes one level deeper.
- weight="group" inside a box, weight="legend" for a quiet label over a few facts; a group of fields is a FormSection.
- Pass state: loading keeps the real title; empty, error and denied replace the content.

## Use something else when
- For a titled box. → `Surface` ([card](surface.md))
- For the page's own title. → `PageHeading` ([card](page-heading.md))
- For a part that opens and closes. → `SectionDisclosure` ([card](section-disclosure.md))

## It replaces
- `SectionTitle`: folded in 0.2.0; action → actions.
- `DetailSection`: folded in 0.2.0; ruled keeps the rule.
- Raw `<h2>`/`<h3>` with classes: `count` in `@iluisa/strata/rails` counts a raw heading.

## Variants
- `weight="page-section"`: A part of a page (the default).
- `weight="group"`: A group inside a section or a box.
- `weight="legend"`: A quiet label over a small group of facts. A group of fields is a `FormSection`.
- `count`: How many things the section holds, after the title.
- `labelled`: Names the `<section>` by its heading, so it is a `region` landmark (a profile's parts a person jumps between).
- `actions`: The section's own actions, at the heading's right.
- `flush`: The heading and its actions on one row, centred on each other, with no space under it: a header flush on what follows ("Files changed" over a diff).
- `errorSize="small"`: The failure at the small `InlineError` size, for a settings page where several groups can fail at once.
- `state`: Loading keeps the real title and draws the description as a bar; empty, error and denied replace the content.

## States
- ready
- loading (title, description bar)
- refreshing (header line)
- empty
- error
- denied
- nested (one level deeper)

## Do
- Let the level come from the context; pass `as` only to fix an outline.
- Keep the heading in sentence case and the actions few.
- Pass `wide` when the content is a table.

## Don't
- Set a heading by hand (`<h2 className="text-sm font-semibold">`); `count` in `@iluisa/strata/rails` counts it.
- Put a Section inside a bordered box to make a card; that is `Surface title=…`.

## Accessibility
- A `section` element with a real heading (`h2` on a page, one deeper inside another Section or a `HeadingLevel value="section"` frame).
- Owning its state, it sets `aria-busy` and renders one visually hidden status.

## Props

| Component | Prop | Type | Default | Notes |
|---|---|---|---|---|
| Section | `title` (required) | `ReactNode` |  | The heading text. It stays on screen while the section loads. |
| Section | `state` | `KitState` |  | The section's state; inside an `AsyncRegion` the region's is used when unset. |
| Section | `error` | `unknown` |  | The failure to explain when `state` is `error`; it is shown in place of the content. |
| Section | `onRetry` | `(() => void)` |  | Called by the error message's Retry button. Without it, no Retry button is shown. |
| Section | `errorSize` | `'body' \| 'small'` | `'body'` | The failure's type size: `body` (default) or `small`, the `InlineError` size, for a settings page where several groups can fail at once and two body-size red sentences would outshout the headings. |
| Section | `empty` | `ReactNode` |  | `state="empty"`: what to say. |
| Section | `ruled` | `boolean` | `false` | A hairline above the heading, for a seam between long sections. |
| Section | `id` | `string` |  | The anchor an on-this-page nav jumps to. |
| Section | `labelled` | `boolean` | `false` | Names the `<section>` by its heading (`aria-labelledby`), so it is a `region` landmark a person can jump to and a test can find by name. Default `false`: most sections are parts of one page, not landmarks. |
| Section | `className` | `string` | `''` |  |
| Section | `children` | `ReactNode` |  | The section's content. It is replaced by a message when the state is empty, failed or refused, and counts one heading level deeper. |
| Section | `as` | `'h2' \| 'h3' \| 'h4' \| 'h5' \| 'h6'` |  | The heading element. Unset, the level comes from nesting: `h2` on a page, one deeper inside another `Section` or a `HeadingLevel value="section"` frame, never past `h6`. |
| Section | `status` | `ReactNode` |  | A status beside the title (a `StatusTag`). |
| Section | `description` | `ReactNode` |  | One line about the section, under the title. A short label, a non-string node, or a sentence that states a consequence (cost, deletion, access) is shown on screen; any other sentence sits behind a "?" beside the title. `explain` overrides the choice. While loading it is drawn as a bar. |
| Section | `actions` | `ReactNode` |  | Controls at the right end of the header row (buttons, a menu). |
| Section | `count` | `ReactNode` |  | A muted number after the title. Omit it, or pass `false`, to show none. |
| Section | `weight` | `'legend' \| 'group' \| 'page-section'` | `'page-section'` | How loud the heading is, not its level: `page-section` (the default) for a part of a page, `group` for a group inside a section or a box, `legend` for a quiet label over a few facts (a group of fields is a `FormSection`). |
| Section | `explain` | `'toggle' \| 'inline'` |  | Where `description` goes: `inline` always shows it under the title, `toggle` always puts it behind the "?". Unset, the kit decides from the text (see `description`). |
| Section | `wide` | `boolean` | `false` | Full width instead of the reading column. |
| Section | `flush` | `boolean` | `false` | The heading and its `actions` on one row, centred on each other, with no space under the row: a header that sits flush on what follows (a "Files changed" bar over a diff, a toolbar row over a list). |

## Taste rules that name it
- T-06 No uppercase micro-labels: Do not write an uppercase tracking-wide label. A heading uses `Section`. A label is sentence case in `text-xs text-ink-muted`. If the label carried nothing, delete it.
- T-16 Folded names are deprecated: The 30 names folded in 0.2.0 still render, but new code uses their replacement. `DEPRECATIONS` in `@iluisa/strata/kit` lists every one. Some examples (see TASTE.md).
- T-20 One page title, from PageHeading; section headings from Section: A view has exactly one `h1`, which is `PageHeading` (or `PageShell srTitle` when the title is not visible). A titled part of the page is a `Section`, which takes its heading level from nesting. Never hand-write `<h1>`–`<h4>`.
- T-21 The header stack: 1. A view has one title. 2. The breadcrumb or the title names the page, not both. A crumb trail ends on the parent. 3. A tab never re-titles the page with its own `h1`. 4. Section headings appear only when a page has two or more sections, and never repeat the page title. 5. A panel header carries facts and actions, not the noun again.
- T-22 Section navigation is SectionBand, never a control: An app's sections are a `SectionBand`, and each section is a route. A `Select`, a `SegmentedControl` or `ToggleChips` is never navigation. A view kept only in component state is a bug, because it cannot be linked or reloaded.
- T-25 The plane rule: most content sits on the canvas: Five things may draw a bordered plane (see TASTE.md).
- T-33 Fewer descriptors: A heading names the thing as the product shows it, in one to three words. Never coin a name. Inline text is only for a constraint, a consequence (cost, irreversible, downtime) or why something is disabled, with at most one short line per panel. A concept gets a docs link, not prose.
- T-43 Weight follows importance: Each form's emphasis matches its importance, and one radius system holds (T-10). Copy is pitched at the user of that surface: not too technical for a consumer screen, and not too vague for an operator screen. Present concepts (datasets, files, models), not storage internals (keys, raw types, buckets).

## Example

The code the site runs on its Section page (`#/section`), which has 2 more.

```tsx
import { Button, KeyValue, KeyValues, Section } from '@iluisa/strata/kit';

export default function WeightsAndNesting() {
  return (
    <Section
      title="Access"
      description="Who can reach this environment and how."
      actions={<Button size="sm">Edit</Button>}
    >
      <div className="grid grid-cols-2 gap-8">
        <Section title="Members" count={3} weight="group">
          <KeyValues variant="rows">
            <KeyValue label="Admins">Ada Lovelace</KeyValue>
            <KeyValue label="Members">Grace Hopper, Lee Wong</KeyValue>
          </KeyValues>
        </Section>
        <Section title="Network" weight="legend">
          <KeyValues variant="rows">
            <KeyValue label="Ingress">Public, TLS</KeyValue>
            <KeyValue label="Egress">Allow list (4)</KeyValue>
          </KeyValues>
        </Section>
      </div>
    </Section>
  );
}
```
