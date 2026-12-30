# Tabs

> Peer sections of one object, one shown at a time; TabPanel holds each section.

Import: `import { Tabs, TabPanel } from '@iluisa/strata/kit';` · Core component. · Category: Navigation.

## When to use it
- An object has sections a person moves between (Code, Pull requests, Runs).
- Give a tab a count when the number tells the person whether to open it.
- Use size="sm" and rule inside a panel; md under a page heading.

## Use something else when
- For two to four lenses on the same data. → `SegmentedControl` ([card](segmented-control.md))
- For the sections of an app, with their own URLs. → `SectionBand` ([card](section-band.md))
- For steps that happen in order. → `Stepper` ([card](stepper.md))

## It replaces
- `PillTabBar`: a product's own app-bar tabs, not in the pack; pages use Tabs.

## Variants
- `bleed`: A page's own tab row over a full-bleed table: the rule runs through the gutter to the pane's edges. Automatic for a row that is a direct child of `.page-content` / `.repo-tab-content`.
- `scrolling row`: The selected tab is scrolled wholly into view; the side with more tabs past it fades, so a clipped label reads as "scrolls".
- `rule={false}`: A row directly under a header that already draws the boundary; one surface, one hairline.
- `overflow="menu"`: The collapse rule: tabs that do not fit the container go into a "More" menu after the row, lowest `priority` first; the selected tab never folds, and choosing one from the menu brings it into the row.
- `collapse`: A row of more tabs than a phone can show; below md it becomes one kit `Select` naming the current tab.
- `idPrefix + TabPanel`: The panel is adjacent to the row, so tab and panel reference each other by id.
- `TabItem.count / icon`: A number beside the label (open pull requests, failing checks); a decorative leading glyph.

## States
- selected (accent underline, ink, medium weight)
- unselected (muted ink)
- hover
- disabled (faint, skipped by the arrow keys)
- overflowing (scrolls without a scrollbar)
- collapsed to a select (below md, with `collapse`)
- folded (some tabs in "More", with `overflow="menu"`)

## Do
- Give every row a `label`; two tab rows on one page are otherwise two unnamed lists.
- Use `collapse` on a row of five or more tabs that a phone must reach.
- Use `TabPanel` only when the panel sits on the same screen as the row.

## Don't
- Draw the selection as a filled pill or a box; the indicator is a line under the label.
- Use tabs as navigation between apps; a section nav is `SectionBand`.
- Cancel the rule with `border-b-0`; pass `rule={false}`.
- Add a "More" menu or collapse labels into icons.

## Accessibility
- `role="tablist"` named by `label`, each tab `role="tab"` with `aria-selected`; with `idPrefix`, `aria-controls` and the panel's `aria-labelledby` link the two.
- Roving tabindex: Tab enters the row once on the selected tab; Left and Right move and select (automatic activation, wrapping, skipping disabled tabs); Home and End jump to the ends.
- `TabPanel` is `role="tabpanel"` with `tabIndex={0}`, so its content is reachable even when nothing in it is focusable; an inactive panel is not rendered.
- The collapsed `Select` carries the row's `label` as its `aria-label`.

## Props

| Component | Prop | Type | Default | Notes |
|---|---|---|---|---|
| Tabs | `value` (required) | `T` |  | The selected tab's `value`. The row is always controlled. |
| Tabs | `onChange` (required) | `(next: T) => void` |  | Called with the chosen tab's `value` on click, and as the arrow keys and Home/End move along the row. |
| Tabs | `tabs` (required) | `TabItem<T>[]` |  | The tabs, in order. A `disabled` tab is skipped by the keyboard and left out of the collapsed menu. |
| Tabs | `label` (required) | `string` |  | The tab list's accessible name. Required, so two tab rows on one page can be told apart. |
| Tabs | `className` | `string` | `''` |  |
| Tabs | `idPrefix` | `string` |  | Set when `TabPanel` is used, so tab and panel can reference each other. |
| Tabs | `rule` | `boolean` | `true` | The hairline under the row. `false` where the surrounding chrome already draws the boundary: one surface, one hairline. |
| Tabs | `bleed` | `boolean` | `false` | Runs the rule edge to edge across the pane (through the gutter), level with a full-bleed table under it. Only with `rule`. Automatic for a tab row that is a direct child of `.page-content` / `.repo-tab-content`. |
| Tabs | `collapse` | `boolean \| 'always'` | `false` | Folds the row into one control naming the current tab. `true`: below `md` the row becomes a `Select`, for a row of more tabs than a phone can show; at `md` and up it is unchanged. `'always'`: at every width the row is a ghost menu button, for a row you know is squeezed (beside a side panel, say). Default `false`. |
| Tabs | `overflow` | `'scroll' \| 'menu'` | `'scroll'` | What a row too long for its container does. `scroll` (default): it scrolls sideways under an edge fade. `menu`: the tabs that do not fit go into a "More" menu after the row (the collapse rule, README "A row folds by its container"); the selected tab stays in the row. |
| Tabs | `size` | `'md' \| 'sm'` | `'md'` | `md` (the default) or `sm`, a view filter inside a page's toolbar (Open / Closed / All under a set of tabs): 32 px, the small type, the same underline. Use `sm` with `rule={false}`, so it never reads as a second tab bar. |
| TabPanel | `value` (required) | `T` |  | The tab this panel belongs to. |
| TabPanel | `active` (required) | `T` |  | The selected tab's value, the same one passed to `Tabs`. The panel renders only when it equals `value`. |
| TabPanel | `idPrefix` (required) | `string` |  | The same `idPrefix` passed to `Tabs`, so the panel and its tab reference each other. |
| TabPanel | `children` (required) | `ReactNode` |  | The panel's content. Not mounted while another tab is selected. |
| TabPanel | `className` | `string` | `''` |  |

## Taste rules that name it
- T-14 Use the kit component when one covers the job: Never hand-roll markup the kit already covers. Pick from the 58-component core first (`llms.txt`); a specialist only when the core has nothing. These raw elements have kit components (see TASTE.md).
- T-23 One choice control per job: Pick the control by the job (see TASTE.md).
- T-24 A drilled object drills the band; a tab-view object has tabs under its title: Pick one of the two object models (see TASTE.md).

## Example

The code the site runs on its Tabs page (`#/tabs`), which has 1 more.

```tsx
import { useState } from 'react';
import { GitBranch } from 'lucide-react';
import { TabPanel, Tabs } from '@iluisa/strata/kit';

export default function WithPanels() {
  const [tab, setTab] = useState('code');
  return (
    <div className="page-content-read">
      <Tabs
        label="Repository"
        idPrefix="repo"
        value={tab}
        onChange={setTab}
        tabs={[
          { value: 'code', label: 'Code', icon: <GitBranch className="h-3.5 w-3.5" /> },
          { value: 'pulls', label: 'Pull requests', count: 3 },
          { value: 'archived', label: 'Archived', disabled: true },
        ]}
      />
      <TabPanel value="code" active={tab} idPrefix="repo" className="pt-3 text-sm text-ink-muted">
        The files.
      </TabPanel>
      <TabPanel value="pulls" active={tab} idPrefix="repo" className="pt-3 text-sm text-ink-muted">
        Three open.
      </TabPanel>
    </div>
  );
}
```
