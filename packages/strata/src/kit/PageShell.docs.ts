import type { ComponentDoc } from './docs/types';

export const doc: ComponentDoc = {
  entry: 'PageShell / PageColumn / StandalonePage / HeadingLevel',
  components: ['PageShell', 'PageColumn', 'StandalonePage', 'HeadingLevel'],
  summary: 'Your app renders one `<main id="main-content">` with the page gutter (the app frame); every routed screen is a `PageShell` inside it: a section with exactly one `h1`. `StandalonePage` is the `main` of a page drawn without the app frame (sign-in, consent). `HeadingLevel` lets a frame decide the level its pages\' `PageHeading` renders at.',
  variants: [
    { name: 'PageShell width="fill" | "list" | "read"', use: 'The shell draws the one content column, which owns both edges and the width.' },
    { name: 'PageColumn', use: 'The same column for a frame with a band beside its pages; it goes inside the band, and no page adds side padding.' },
    { name: 'PageShell srTitle', use: 'A visually hidden `h1` for a surface whose identity is a path or a picture (a breadcrumb, a conversation).' },
    { name: 'PageShell fallbackTitle', use: 'A hidden `h1` that exists only while nothing inside renders one (loading, not found).' },
    { name: 'PageShell label', use: 'Names the region when no heading inside does.' },
    { name: 'PageShell tabIndex={0}', use: 'The section is itself the scroll container and may hold nothing focusable.' },
    { name: 'HeadingLevel value="h1" | "h2"', use: 'A frame whose bar is chrome makes its sections\' headings `h1`; a panel shown inside another page gets `h2`.' },
    { name: 'HeadingLevel value="section"', use: 'A page that composes other pages\' sections under its own title (Billing & plan) renders their `PageHeading`s as `h2` at the section step, so the page has one title.' },
  ],
  states: ['own heading present', 'fallback heading shown', 'standalone'],
  do: [
    'Render one `<main id="main-content">` with the page gutter at the app root, and each routed screen as a `PageShell` inside it.',
    'Use `StandalonePage` for a route drawn without the app frame, so it still has a landmark.',
    'Set the heading level once with `HeadingLevel` in the frame, not with `as` in every section.',
    'Follow the header stack rule from the bar down: (1) exactly one page title per view; (2) the breadcrumb or the title names the page, not both, so a crumb trail ends on the parent and the name it would end on is the title (the bar keeps that name `sr-only` with `aria-current`); (3) a tab never re-titles the page with its own `h1`, so the page title stays the object and the selected tab names the view; (4) section headings only when a page has two or more sections, never repeating the page title; (5) a panel header carries facts and actions, not the noun again.',
    'Pick one of the two object models (header stack rule). A drilled-sidebar object (an environment, a run): the sidebar row names the object, so the crumb ends on the object and the `h1` names the view ("Running / orders-etl" over "Logs"); on the object\'s first view the crumb ends on its list and the `h1` is the object. When the view is the title, the crumb ending on the object says whose its state and actions are; do not repeat the object beside the state ("Logs · Run ● Running" stutters). A tab-view object (a product, a connection, a repository): the `h1` is the object, on every tab, and the tabs sit below it; the crumb ends on its list.',
    'Put a page\'s own views as tabs under its `PageHeading` (a product, a connection, a settings page), so the title comes first; a repository\'s one-row bar (name, then tabs on the same row) is the same order.',
    'Let the sidebar be the way back from a page it lists: a list reached from a sidebar group draws no crumb that only names that group; the navigation already supplies that context.',
  ],
  dont: [
    'Render a second `<main>`: a `PageShell` never holds one.',
    'Leave a page with no `h1`, or two; pass `srTitle` when the title is not visible.',
    'Leave an `<aside>` unnamed.',
    'Stack two names for one page: a crumb ending on the title, a bar title over a `PageHeading` with the same words, or a content heading repeating the repository or run the bar already names.',
    'Put tabs in the app bar when the page names its object in the content: the tabs then sit above the title.',
  ],
  a11y: [
    '`PageShell` is a `<section>`, optionally named by `label`; `srTitle` and `fallbackTitle` render `sr-only` `h1`s, and the fallback is removed as soon as a real `h1` appears inside.',
    '`StandalonePage` is `<main id="main-content" tabIndex={-1}>`, so a skip link and route focus can land on it.',
    '`HeadingLevel` only sets context; `PageHeading` reads it before its own `as`.',
  ],
};
