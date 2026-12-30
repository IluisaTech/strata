import type { ComponentDoc } from './docs/types';

export const doc: ComponentDoc = {
  entry: 'ResourceCard / Tooltip',
  components: ['ResourceCard', 'Tooltip'],
  summary: '`ResourceCard` is a destination you open, with one anatomy: a title, one line of where, a status, an optional summary, two to four facts and footer meta. `Tooltip` is a short text shown on hover and on keyboard focus, instead of a `title=`.',
  variants: [
    { name: 'ResourceCard surface="plane"', use: 'The default subtle background plane of a destination, such as an environment.' },
    { name: 'ResourceCard surface="edge"', use: 'A panel card with one hairline edge, for a long list of cards read one after another.' },
    { name: 'ResourceCard mark / badge', use: 'A `ProviderMark` or `BrandMark` before the title; one `TypeTag` after it.' },
    { name: 'ResourceCard summary', use: 'One line of how its members stand, e.g. a bar-only `StatusBar` and "2 blocked".' },
    { name: 'Tooltip describe={false}', use: 'The bubble repeats the child\'s own accessible name, so it is not wired as a description.' },
    { name: 'Tooltip whenTruncated', use: 'Shows only while the child\'s text is clipped, for a crumb or a long name.' },
    { name: 'Tooltip shortcut="mod+b"', use: 'The control\'s key after the text, drawn as `Kbd` for the platform (⌘B, Ctrl+B); the child gets `aria-keyshortcuts`. Never write the key into `content`.' },
    { name: 'Tooltip side / align', use: 'Above or below; `align="end"` for a right-aligned control such as a numeric header.' },
  ],
  states: ['ResourceCard default', 'hover (raised plane, or a stronger edge)', 'focus-visible (accent ring)', 'Tooltip hidden', 'Tooltip shown (hover or focus)', 'Tooltip dismissed with Escape'],
  do: [
    'Give a `ResourceCard` two to four facts; extras are dropped rather than wrapping.',
    'Pass `href` and `onOpen` together, so a plain click routes in-app and a modified click opens a tab.',
    'Use `Tooltip` for a short hint on a control, written as plain text.',
  ],
  dont: [
    'Put ids, namespaces or trust tags on a `ResourceCard`; an identifier is never the primary text.',
    'Put buttons or links inside a `ResourceCard`; the whole card is one link.',
    'Use `title=` for a hint a keyboard user needs; use `Tooltip`.',
    'Write a shortcut into the tip\'s text ("Bold (Ctrl+B)"); pass `shortcut`, so it is drawn as keys and stays out of the description.',
    'Put interactive content in a tooltip; it is `pointer-events: none` and takes a string.',
  ],
  a11y: [
    '`ResourceCard` is one `<a href>` with an accent focus ring; its title is a real heading (`h2` by default, `as="h3"` under a section) and its facts are a `<dl>`.',
    'The `mark` is decorative; the title names the card.',
    '`Tooltip` shows on focus as well as hover and closes on blur, mouse leave and Escape.',
    'The bubble is `role="tooltip"`; with `describe` (the default) the child gets `aria-describedby` pointing at it while it is shown.',
    'A `shortcut` is drawn only (`Kbd decorative`) and announced once, as the child\'s `aria-keyshortcuts`: never in its name, never in the description.',
  ],
};
