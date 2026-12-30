# PageColumn

> Your app renders one `<main id="main-content">` with the page gutter (the app frame); every routed screen is a `PageShell` inside it: a section with exactly one `h1`. `StandalonePage` is the `main` of a page drawn without the app frame (sign-in, consent). `HeadingLevel` lets a frame decide the level its pages' `PageHeading` renders at.

Import: `import { PageColumn } from '@iluisa/strata/kit';` · Core component. · Category: Not on the site yet.


## Variants
- `PageColumn`: The same column for a frame with a band beside its pages; it goes inside the band, and no page adds side padding.

## States
- own heading present
- fallback heading shown
- standalone

## Do
- Follow the header stack rule from the bar down: (1) exactly one page title per view; (2) the breadcrumb or the title names the page, not both, so a crumb trail ends on the parent and the name it would end on is the title (the bar keeps that name `sr-only` with `aria-current`); (3) a tab never re-titles the page with its own `h1`, so the page title stays the object and the selected tab names the view; (4) section headings only when a page has two or more sections, never repeating the page title; (5) a panel header carries facts and actions, not the noun again.
- Pick one of the two object models (header stack rule). A drilled-sidebar object (an environment, a run): the sidebar row names the object, so the crumb ends on the object and the `h1` names the view ("Running / orders-etl" over "Logs"); on the object's first view the crumb ends on its list and the `h1` is the object. When the view is the title, the crumb ending on the object says whose its state and actions are; do not repeat the object beside the state ("Logs · Run ● Running" stutters). A tab-view object (a product, a connection, a repository): the `h1` is the object, on every tab, and the tabs sit below it; the crumb ends on its list.
- Put a page's own views as tabs under its `PageHeading` (a product, a connection, a settings page), so the title comes first; a repository's one-row bar (name, then tabs on the same row) is the same order.
- Let the sidebar be the way back from a page it lists: a list reached from a sidebar group draws no crumb that only names that group; the navigation already supplies that context.

## Don't
- Leave a page with no `h1`, or two; pass `srTitle` when the title is not visible.
- Leave an `<aside>` unnamed.
- Stack two names for one page: a crumb ending on the title, a bar title over a `PageHeading` with the same words, or a content heading repeating the repository or run the bar already names.
- Put tabs in the app bar when the page names its object in the content: the tabs then sit above the title.

## Props

| Component | Prop | Type | Default | Notes |
|---|---|---|---|---|
| PageColumn | `children` (required) | `ReactNode` |  | What fills the column. It sets no side padding or width of its own. |
| PageColumn | `width` | `'fill' \| 'list' \| 'read'` | `'fill'` | `fill` the surface, `list` 72rem, `read` 48rem. |
| PageColumn | `className` | `string` | `''` |  |

## Taste rules that name it
- T-20 One page title, from PageHeading; section headings from Section: A view has exactly one `h1`, which is `PageHeading` (or `PageShell srTitle` when the title is not visible). A titled part of the page is a `Section`, which takes its heading level from nesting. Never hand-write `<h1>`–`<h4>`.
- T-29 Listings and detail pages fill the width: A listing or a detail page fills the surface. Only prose and forms cap their width, at 48rem, left-aligned (`page-content-read`). Never put a `max-w-*` on page content.

## Example

No example on the site yet.
