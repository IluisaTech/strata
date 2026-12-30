# PageShell

> One routed screen inside your app's one main: a section that holds exactly one h1. StandalonePage is the main of a page drawn without the app frame.

Import: `import { PageShell, StandalonePage } from '@iluisa/strata/kit';` · Core component. · Category: Layout and containers.

## When to use it
- Wrap every routed screen in PageShell, with its PageHeading first, inside the one <main> your app renders with the page gutter (Get started step 6).
- Give a screen with no visible heading srTitle, so it still has one h1.
- Use StandalonePage for sign-in, consent and other pages drawn without the app frame.

## Use something else when
- For a section inside a page. → `Section` ([card](section.md))
- For a bordered plane inside a page. → `Surface` ([card](surface.md))

## It replaces
- A page with no PageShell or PageHeading: a hand-laid page top; the app renders main once, and each screen is a PageShell with one h1.

## Variants

### PageShell
- `PageShell width="fill" | "list" | "read"`: The shell draws the one content column, which owns both edges and the width.
- `PageShell srTitle`: A visually hidden `h1` for a surface whose identity is a path or a picture (a breadcrumb, a conversation).
- `PageShell fallbackTitle`: A hidden `h1` that exists only while nothing inside renders one (loading, not found).
- `PageShell label`: Names the region when no heading inside does.
- `PageShell tabIndex={0}`: The section is itself the scroll container and may hold nothing focusable.

### HeadingLevel
- `HeadingLevel value="h1" | "h2"`: A frame whose bar is chrome makes its sections' headings `h1`; a panel shown inside another page gets `h2`.
- `HeadingLevel value="section"`: A page that composes other pages' sections under its own title (Billing & plan) renders their `PageHeading`s as `h2` at the section step, so the page has one title.

## States
- own heading present
- fallback heading shown
- standalone

## Do

### PageShell
- Render one `<main id="main-content">` with the page gutter at the app root, and each routed screen as a `PageShell` inside it.
- Use `StandalonePage` for a route drawn without the app frame, so it still has a landmark.
- Follow the header stack rule from the bar down: (1) exactly one page title per view; (2) the breadcrumb or the title names the page, not both, so a crumb trail ends on the parent and the name it would end on is the title (the bar keeps that name `sr-only` with `aria-current`); (3) a tab never re-titles the page with its own `h1`, so the page title stays the object and the selected tab names the view; (4) section headings only when a page has two or more sections, never repeating the page title; (5) a panel header carries facts and actions, not the noun again.
- Pick one of the two object models (header stack rule). A drilled-sidebar object (an environment, a run): the sidebar row names the object, so the crumb ends on the object and the `h1` names the view ("Running / orders-etl" over "Logs"); on the object's first view the crumb ends on its list and the `h1` is the object. When the view is the title, the crumb ending on the object says whose its state and actions are; do not repeat the object beside the state ("Logs · Run ● Running" stutters). A tab-view object (a product, a connection, a repository): the `h1` is the object, on every tab, and the tabs sit below it; the crumb ends on its list.
- Put a page's own views as tabs under its `PageHeading` (a product, a connection, a settings page), so the title comes first; a repository's one-row bar (name, then tabs on the same row) is the same order.
- Let the sidebar be the way back from a page it lists: a list reached from a sidebar group draws no crumb that only names that group; the navigation already supplies that context.

### HeadingLevel
- Set the heading level once with `HeadingLevel` in the frame, not with `as` in every section.

## Don't
- Render a second `<main>`: a `PageShell` never holds one.
- Leave a page with no `h1`, or two; pass `srTitle` when the title is not visible.
- Leave an `<aside>` unnamed.
- Stack two names for one page: a crumb ending on the title, a bar title over a `PageHeading` with the same words, or a content heading repeating the repository or run the bar already names.
- Put tabs in the app bar when the page names its object in the content: the tabs then sit above the title.

## Accessibility

### PageShell
- `PageShell` is a `<section>`, optionally named by `label`; `srTitle` and `fallbackTitle` render `sr-only` `h1`s, and the fallback is removed as soon as a real `h1` appears inside.
- `StandalonePage` is `<main id="main-content" tabIndex={-1}>`, so a skip link and route focus can land on it.

### HeadingLevel
- `HeadingLevel` only sets context; `PageHeading` reads it before its own `as`.

## Props

| Component | Prop | Type | Default | Notes |
|---|---|---|---|---|
| PageShell | `children` (required) | `ReactNode` |  | The page's content, drawn inside the `<section>` after any hidden `h1`. |
| PageShell | `width` | `'fill' \| 'list' \| 'read'` |  | Draws the page's one content column, which owns both edges: `fill` the surface, `list` 72rem, `read` 48rem. What is inside fills it and sets no side padding or width of its own. Without it the caller draws the column. |
| PageShell | `className` | `string` | `''` |  |
| PageShell | `tabIndex` | `number` |  | `0` when the section is itself the scroll container and may hold nothing focusable (a read-only page): axe's `scrollable-region-focusable`. |
| PageShell | `srTitle` | `string` |  | A visually hidden `h1` (the frame's level inside a `HeadingLevel`), for a surface whose identity is a path or a picture rather than a heading (a file browser's breadcrumb, a chat's conversation). Every route has exactly one `h1`; this is how a surface without a visible title keeps that true. |
| PageShell | `fallbackTitle` | `string` |  | A visually hidden `h1` that exists **only while nothing inside renders one**. Give it the screen's name, so a loading state, a not-found or a screen that has not been given its heading yet is still a page with a name, and a screen that has one never gets two. |
| PageShell | `label` | `string` |  | Names the region when there is no heading inside it to do so. |
| StandalonePage | `children` (required) | `ReactNode` |  | The page's content. It is drawn inside `<main id="main-content">`, the target for a skip link. |
| StandalonePage | `className` | `string` | `''` |  |

## Taste rules that name it
- T-20 One page title, from PageHeading; section headings from Section: A view has exactly one `h1`, which is `PageHeading` (or `PageShell srTitle` when the title is not visible). A titled part of the page is a `Section`, which takes its heading level from nesting. Never hand-write `<h1>`–`<h4>`.
- T-29 Listings and detail pages fill the width: A listing or a detail page fills the surface. Only prose and forms cap their width, at 48rem, left-aligned (`page-content-read`). Never put a `max-w-*` on page content.

## Example

The code the site runs on its PageShell page (`#/page-shell`), which has 2 more.

```tsx
import { List, PageHeading, PageShell } from '@iluisa/strata/kit';

export default function APage() {
  return (
    <PageShell label="Users page" className="space-y-4">
      <PageHeading title="Users" description="Everyone who can sign in." />
      <List
        label="Users"
        items={[
          { id: '1', title: 'ada@example.com', meta: 'Owner' },
          { id: '2', title: 'grace@example.com', meta: 'Admin' },
        ]}
      />
    </PageShell>
  );
}
```
