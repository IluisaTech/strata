import type { ComponentDoc } from './docs/types';

export const doc: ComponentDoc = {
  entry: 'PageHeading / SectionTitle',
  components: ['PageHeading', 'SectionTitle'],
  summary: '`PageHeading` is the one page header: the object\'s name at title size, a status line, the explainer behind "?", and the one place a primary action sits. `SectionTitle` is a heading inside a page, with its action at the other end of the reading column.',
  variants: [
    { name: 'PageHeading', use: 'The page title at 18 px semibold with a 10 px gap to the content; below `sm` its actions wrap inside the gutter.' },
    { name: 'SectionTitle', use: 'A section heading at 14 px semibold.' },
    { name: 'PageHeading explain="toggle"', use: 'The default: a sentence about what the page is for sits behind a "?" beside the title.' },
    { name: 'PageHeading explain="inline"', use: 'The rare page whose one line is information the reader needs before acting.' },
    { name: 'PageHeading meta', use: 'The status line: status, counts and other facts that qualify the title.' },
    { name: 'PageHeading as="h1" | "h2"', use: '`h1` by default; a `HeadingLevel` frame decides it when there is one.' },
    { name: 'PageHeading secondary', use: 'The page\'s other actions as `PageAction`s: buttons from `md` up, one ⋯ menu below it, and on a phone the primary and the ⋯ stay on the title\'s row.' },
    { name: 'SectionTitle className="max-w-none"', use: 'A section whose content is a table, so the action sits at the table\'s edge.' },
  ],
  states: ['default', 'explainer closed', 'explainer open', 'short description shown inline as a status (no sentence stop, 60 characters or fewer)'],
  do: [
    'Name the object in the title, not the app.',
    'Put the page\'s one primary action in `action`, and its other actions in `secondary`.',
    'Write `description` as one sentence ending in a full stop, so it goes behind the "?".',
    'On a page with its own tab row, title it with the object and put the tabs under it; the selected tab names the view (header stack rule).',
    'Use a `Section` heading only when the page has two or more sections.',
  ],
  dont: [
    'Hand-write an `h1` or a second title.',
    'Retitle the page per tab ("Releases" under a product\'s Releases tab), or repeat the page title in a `Section` heading or a panel header; a panel header carries facts and actions, not the noun again.',
    'Repeat a name the bar shows: when the app bar draws the title, the content has no `PageHeading` with the same words.',
    'Restyle it with `className`.',
    'Put an uppercase micro-label above a section; use a `Section` heading or nothing.',
    'Draw a rule under the heading; the page is the plane.',
    'Put a count beside a page or section title; a count belongs in a tab label or in the rows.',
    'Let three heading actions wrap onto their own row on a phone; pass the occasional ones as `secondary`.',
    'Put a service codename or an id in the title; `count` in `@iluisa/strata/rails` counts codenames in labels, given yours.',
  ],
  a11y: [
    'The title renders as a real heading (`h1` by default, `h2` under `HeadingLevel value="h2"`); `SectionTitle` is always an `h2`.',
    'The "?" is a button named "About this page" with `aria-expanded` and `aria-controls` pointing at the description, which is `hidden` while closed.',
    'Actions follow the title in the DOM, so the heading is read before them.',
  ],
};
