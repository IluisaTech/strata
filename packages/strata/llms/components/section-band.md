# SectionBand

> The band of an app's sections under its header, each a link with its own URL.

Import: `import { SectionBand, NavItem } from '@iluisa/strata/kit';` · Core component. · Category: Navigation.

## When to use it
- An app has a few top-level sections that each own a route.
- Keep the band to the sections a person returns to; settings go last.

## Use something else when
- For sections of one object on one page. → `Tabs` ([card](tabs.md))
- For the page title and its actions. → `PageHeading` ([card](page-heading.md))

## Variants
- `SectionNavItem.group`: A group heading the row sits under; a new heading starts when the group changes.
- `SectionNavItem.unlisted`: A section reachable by its route but absent from the nav.
- `useSectionBandDrill(drill)`: An open object (an environment) replaces the app's sections with its own until it unmounts.
- `hideBand`: A detail route folds the nav away without remounting the section; the bar's crumb is the way back.
- `adoptable`: Lets your app's own sidebar, when it adopts bands (`SectionBandHost`), draw these sections instead of a second column; off for a band inside one object's view.
- `SectionBandHost`: The context your app shell provides (`{ adopt(band) => cleanup }`) to draw adoptable bands in its own sidebar.
- `hrefSearch`: A query string carried onto every section link (`?org=…`).

## States
- app sections
- drilled (back link, object title, its sections)
- folded (detail route)
- adopted by the sidebar (no column of its own)
- narrow (a Browse control named after the current section)

## Do
- Use it for an app's sections, with `onSectionChange` turning a choice into a route.
- Drill the band from an object's view instead of adding tabs to its bar.
- Label sections in sentence case, naming the reader's object: "Access keys", not a service name.
- Give it a full-height column to fill: `<main className="flex min-h-screen flex-col">` (or your shell's flex column). The band then runs the column's height, not the content's.
- Pass the page as children as you would to `<main>`: they sit in one content column beside the band (`flex min-w-0 flex-1 flex-col`), full width, parted from the band by the page gutter (`--band-gutter`, 2rem). Content that brings its own page padding sets `[--band-gutter:0]` on the band.

## Don't
- Use a `Select` or `SegmentedControl` as section navigation.
- Keep the current section in component state only; it is a route, so it can be linked and reloaded.
- Put a service codename in `title` or a label; `count` in `@iluisa/strata/rails` counts service names in labels.

## Accessibility
- The band is an `<aside>` named "<title> sections" holding a `<nav>` with the same name; drilled, both take the object's title.
- Every row is a `NavItem`: a real link with `aria-current="page"` on the current section.
- Group headings and the nav heading are visible text, not headings in the outline.
- Below md the band sits behind a Browse button with `aria-expanded` and `aria-controls`; choosing a row closes it.

## Props

| Component | Prop | Type | Default | Notes |
|---|---|---|---|---|
| SectionBand | `title` (required) | `string` |  | The app's name: the band is "<title> sections". |
| SectionBand | `navLabel` (required) | `string` |  | The nav's own heading ("Manage", "Preferences"). Empty draws none, for a band whose app bar already names it. |
| SectionBand | `basePath` (required) | `string` |  | The path each section's link is built on: a row links to `${basePath}/${id}`. |
| SectionBand | `items` (required) | `SectionNavItem[]` |  | The sections, in order; `group` puts rows under a group heading and `unlisted` hides a row. |
| SectionBand | `onSectionChange` (required) | `(id: string) => void` |  | Called with a section's id on a plain click; ⌘-click and middle-click are left to the browser's link handling. |
| SectionBand | `children` (required) | `ReactNode` |  | The current section's content, drawn beside the band. |
| SectionBand | `adoptable` | `boolean` | `false` | Lets your app's own sidebar, when it adopts bands (`SectionBandHost`), draw this band's sections (and drill into them) instead of a second column. Leave it off for a band that belongs to one object's view, such as a repository's settings. Default `false`. |
| SectionBand | `hrefSearch` | `string` | `''` | A query string appended to every section link, with its leading `?` (`"?org=acme"`). Default `''`. |
| SectionBand | `active` | `string` |  | The current section's id; none is current when undefined. |
| SectionBand | `hideBand` | `boolean` | `false` | A detail route folds the nav away; the way back is the bar's crumb. |
| NavItem | `active` (required) | `boolean` |  | This row is the current page (or, with `current="location"`, the current section). |
| NavItem | `href` (required) | `string` |  | The section's URL. **A nav row is a link**, so it can be opened in a new tab, copied and read out as a link. A plain click still calls `onClick`, which owns navigation; anything else (⌘-click, middle-click) is left to the browser. |
| NavItem | `onClick` (required) | `() => void` |  | Navigates, for a plain click; the browser handles the rest. |
| NavItem | `children` (required) | `ReactNode` |  | The section's name, as the app shows it. |
| NavItem | `current` | `'page' \| 'location'` | `'page'` | What "active" means to assistive technology. `page` in an app's section nav (the default); `location` in an on-this-page nav whose rows are anchors in one page. |
| NavItem | `icon` | `ReactNode` |  | Leading glyph, already sized by the caller or left to the default. |
| NavItem | `className` | `string` | `''` |  |
| NavItem | `style` | `CSSProperties` |  | Layout only, and in practice only one thing: the indent of a row in a tree, which is `depth * n` and therefore cannot be a class. |

## Taste rules that name it
- T-08 No service codenames in labels: Labels, crumbs and visible text name the reader's object or the page ("Apps", "Code", "Resources"). They never use a service codename: the name a team calls an internal service by (say *Atlas* or *Nimbus*), which the reader does not know.
- T-22 Section navigation is SectionBand, never a control: An app's sections are a `SectionBand`, and each section is a route. A `Select`, a `SegmentedControl` or `ToggleChips` is never navigation. A view kept only in component state is a bug, because it cannot be linked or reloaded.
- T-23 One choice control per job: Pick the control by the job (see TASTE.md).

## Example

The code the site runs on its SectionBand page (`#/section-band`).

```tsx
import { useState } from 'react';
import { KeyRound, Settings, Users } from 'lucide-react';
import { SectionBand, Surface } from '@iluisa/strata/kit';

export default function AppSections() {
  const [section, setSection] = useState('members');
  return (
    <Surface flush className="flex h-64 overflow-hidden">
      <SectionBand
        title="Organization"
        navLabel="Manage"
        basePath="/settings"
        active={section}
        onSectionChange={setSection}
        items={[
          {
            id: 'general',
            label: 'General',
            icon: <Settings className="h-4 w-4" />,
            group: 'Organization',
          },
          {
            id: 'members',
            label: 'Members',
            icon: <Users className="h-4 w-4" />,
            group: 'Organization',
          },
          {
            id: 'keys',
            label: 'Access keys',
            icon: <KeyRound className="h-4 w-4" />,
            group: 'Security',
          },
        ]}
      >
        <div className="py-4 pr-4 text-sm text-ink-muted">The {section} section.</div>
      </SectionBand>
    </Surface>
  );
}
```
