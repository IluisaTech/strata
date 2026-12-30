# PageHeading

> The one header of a page: its title, one line of description, its meta and its actions.

Import: `import { PageHeading } from '@iluisa/strata/kit';` · Core component. · Category: Layout and containers.

## When to use it
- At the top of every page, once.
- Put the page's one primary action in action; the rest in secondary, which folds into a ⋯ menu when space runs out.
- Keep the description to one line; if it needs two, it is content.

## Use something else when
- For a heading inside the page. → `Section` ([card](section.md))
- For a menu of actions on a row. → `Menu` ([card](menu.md))

## It replaces
- A raw `<h1>` with classes: an off-scale page title; the heading level and size come with PageHeading.
- PageActions on its own: folded in 0.2.0; PageHeading's action and secondary hold a page's actions.

## Variants
- `PageHeading`: The page title at 18 px semibold with a 10 px gap to the content; below `sm` its actions wrap inside the gutter.
- `PageHeading explain="toggle"`: The default: a sentence about what the page is for sits behind a "?" beside the title.
- `PageHeading explain="inline"`: The rare page whose one line is information the reader needs before acting.
- `PageHeading meta`: The status line: status, counts and other facts that qualify the title.
- `PageHeading as="h1" | "h2"`: `h1` by default; a `HeadingLevel` frame decides it when there is one.
- `PageHeading secondary`: The page's other actions as `PageAction`s: buttons from `md` up, one ⋯ menu below it, and on a phone the primary and the ⋯ stay on the title's row.

## States
- default
- explainer closed
- explainer open
- short description shown inline as a status (no sentence stop, 60 characters or fewer)

## Do
- Name the object in the title, not the app.
- Put the page's one primary action in `action`, and its other actions in `secondary`.
- Write `description` as one sentence ending in a full stop, so it goes behind the "?".
- On a page with its own tab row, title it with the object and put the tabs under it; the selected tab names the view (header stack rule).
- Use a `Section` heading only when the page has two or more sections.

## Don't
- Hand-write an `h1` or a second title.
- Retitle the page per tab ("Releases" under a product's Releases tab), or repeat the page title in a `Section` heading or a panel header; a panel header carries facts and actions, not the noun again.
- Repeat a name the bar shows: when the app bar draws the title, the content has no `PageHeading` with the same words.
- Restyle it with `className`.
- Put an uppercase micro-label above a section; use a `Section` heading or nothing.
- Draw a rule under the heading; the page is the plane.
- Put a count beside a page or section title; a count belongs in a tab label or in the rows.
- Let three heading actions wrap onto their own row on a phone; pass the occasional ones as `secondary`.
- Put a service codename or an id in the title; `count` in `@iluisa/strata/rails` counts codenames in labels, given yours.

## Accessibility
- The "?" is a button named "About this page" with `aria-expanded` and `aria-controls` pointing at the description, which is `hidden` while closed.
- Actions follow the title in the DOM, so the heading is read before them.

## Props

| Component | Prop | Type | Default | Notes |
|---|---|---|---|---|
| PageHeading | `title` (required) | `ReactNode` |  | The page's title. It never wraps to make room for an action: the action drops to its own row instead. |
| PageHeading | `reason` | `ReactNode` |  | Why the page's main action is off, or the constraint the reader must know before acting ("Uploads are off: you can read this collection, not add to it"). Always on screen under the title, never behind the "?". Use this, not `description`, for it. |
| PageHeading | `description` | `ReactNode` |  | What this page is for. **Not shown by default**: it sits behind the "?" beside the title (`explain="toggle"`, the default), or on screen with `explain="inline"` for the rare page whose one line is information the reader needs before acting. A short phrase with no closing punctuation ("Ready to run") is treated as a status and always shown. |
| PageHeading | `meta` | `ReactNode` |  | The status line: status, ids, counts — the facts that qualify the title. Mono. |
| PageHeading | `action` | `ReactNode` |  | The page's primary action, at the heading's right. On a phone it shares the title's row when both fit, and drops to a full-width row under the heading when they do not. With `secondary`, this is the primary. |
| PageHeading | `wrapActions` | `boolean` | `false` | Keep custom action rows within the available width, including beside a sidebar. |
| PageHeading | `secondary` | `PageAction[]` |  | The page's other actions. With these the action slot is a toolbar: buttons from `md` up, one ⋯ menu below it, and on a phone the primary and the ⋯ stay on the title's row instead of wrapping onto a row of their own. `action` is then the primary. |
| PageHeading | `switcher` | `ReactNode` |  | A view switch for the content under the heading ("Releases \| Contracts"). It is not an action: from `sm` up it sits before the actions, on the heading's right; on a phone it takes its own row on the content edge, after the heading's text and any dropped action row. |
| PageHeading | `as` | `'h1' \| 'h2'` |  | The heading element, `h1` by default. Pass `h2` when something else on the page is already the `h1`. Inside a `HeadingLevel` frame the frame's level wins. |
| PageHeading | `className` | `string` | `''` |  |
| PageHeading | `explain` | `'toggle' \| 'inline'` | `'toggle'` | Where `description` goes: `toggle` (the default) behind the "?", `inline` on screen under the title. |

## Taste rules that name it
- T-16 Folded names are deprecated: The 30 names folded in 0.2.0 still render, but new code uses their replacement. `DEPRECATIONS` in `@iluisa/strata/kit` lists every one. Some examples (see TASTE.md).
- T-20 One page title, from PageHeading; section headings from Section: A view has exactly one `h1`, which is `PageHeading` (or `PageShell srTitle` when the title is not visible). A titled part of the page is a `Section`, which takes its heading level from nesting. Never hand-write `<h1>`–`<h4>`.
- T-21 The header stack: 1. A view has one title. 2. The breadcrumb or the title names the page, not both. A crumb trail ends on the parent. 3. A tab never re-titles the page with its own `h1`. 4. Section headings appear only when a page has two or more sections, and never repeat the page title. 5. A panel header carries facts and actions, not the noun again.
- T-24 A drilled object drills the band; a tab-view object has tabs under its title: Pick one of the two object models (see TASTE.md).
- T-34 Buttons name the action; one primary per page: A button label is the verb and the object ("Create bucket", "Delete 3 files"). A page has one primary action, in its `PageHeading`. Every other action is secondary. A dialog's confirm comes from `Dialog`. In a row of buttons the primary is last, at the trailing end: `FormActions`, a dialog's footer and `Toolbar` all draw it there.
- T-42 Aim for the instrument look: Aim for dense but calm instrument panels: a run header with a status pill and elapsed time, fact rows, node grids, a step rail, cost tables, and curves with bands and markers. Keep the copy discipline (T-33) and the neutral accent (T-02).

## Example

The code the site runs on its PageHeading page (`#/page-heading`), which has 3 more.

```tsx
import { PageHeading } from '@iluisa/strata/kit';

export default function TitleAndDescription() {
  return (
    <PageHeading title="Buckets" description="Object storage for this organization." />
  );
}
```
