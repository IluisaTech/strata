# Breadcrumbs

> The way back from an object to its parents, the app first; a long trail folds its middle into a menu.

Import: `import { Breadcrumbs } from '@iluisa/strata/kit';` · Core component. · Category: Navigation.

## When to use it
- A page about one object that sits inside others (a run in a pipeline in a repo).
- List the parents outermost first and name this page in current.
- Keep the default overflow: past three parents, the first and the last two stay and the rest go into a menu.

## Use something else when
- For peer sections of the same object. → `Tabs` ([card](tabs.md))
- For the page's own title; the heading names the page. → `PageHeading` ([card](page-heading.md))

## It replaces
- Links joined with "/": a hand-made trail reads its separators aloud and has no landmark; Breadcrumbs is a named nav with the current page marked.

## Variants
- `Breadcrumbs overflow="menu-with-root"`: Default: over three parents, the first and the last two stay and the rest go into a "…" menu.
- `Breadcrumbs overflow="menu"`: Only the last two parents stay, where the root is in the page's own header.
- `Breadcrumbs overflow="wrap"`: Every parent stays and the line wraps; for a print or a short trail that must be read whole.
- `Breadcrumbs link`: Another router's link component; by default the kit's (`KitConfig.Link`).

## States
- Short trail
- Collapsed (a "…" menu)
- Menu open
- A truncated label (tooltip with the whole text)
- A parent without a page (text, not a link)
- Folded to a narrow container (root, menu, immediate parent, page)

## Do
- Name each parent as its own page names itself.
- Give every parent that has a page its `href`.
- Put it at the top of the page, above the heading.

## Don't
- Make the current page a link.
- Use it for steps of a flow; that is a stepper.
- Write the separators yourself.

## Accessibility
- A `nav` landmark named "Breadcrumb" with an ordered list; the page is `aria-current="page"`.
- Separators are drawn and hidden from assistive technology.
- The "…" trigger is named "Show 3 more pages in the path" and opens a menu of real links; arrows move, Escape closes and returns focus to the trigger.
- A truncated label shows its whole text in a tooltip on hover and focus; the link's name is already the whole text, so it is not read twice.

## Props

| Component | Prop | Type | Default | Notes |
|---|---|---|---|---|
| Breadcrumbs | `items` (required) | `BreadcrumbItem[]` |  | The parents, outermost first. |
| Breadcrumbs | `current` (required) | `ReactNode` |  | This page's name. |
| Breadcrumbs | `overflow` | `'menu-with-root' \| 'menu' \| 'wrap'` | `'menu-with-root'` | `menu-with-root` (default): over three parents, the first and the last two stay and the rest go into a "…" menu. `menu`: only the last two stay. `wrap`: all stay and wrap. |
| Breadcrumbs | `label` | `string` | `'Breadcrumb'` | The landmark's name. Default "Breadcrumb". |
| Breadcrumbs | `link` | `ComponentType<KitLinkProps>` |  | The link component. Default: the kit's (`KitConfig.Link`). |
| Breadcrumbs | `className` | `string` | `''` |  |

## Example

The code the site runs on its Breadcrumbs page (`#/breadcrumbs`), which has 1 more.

```tsx
import { Breadcrumbs } from '@iluisa/strata/kit';

export default function ATrail() {
  return (
    <Breadcrumbs
      items={[
        { label: 'Code', href: '#/code' },
        { label: 'payments-api', href: '#/code/payments-api' },
      ]}
      current="Run 482"
    />
  );
}
```
