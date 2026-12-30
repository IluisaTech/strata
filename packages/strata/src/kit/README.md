# The Iluisa design language

This reference covers colours, type, spacing, components, and the rules for choosing between them.

It is a reference, not an essay. If you want to *see* it, every component in
every variant is on the docs site, in both themes. That page and this document
are written from the same registry (`gallery.tsx` in the kit), and a test fails
the build if they disagree — so neither can quietly go stale.

The direction is **instrument, not brochure**: Iluisa looks like an
instrument a serious operator trusts. The look, in eight rules:

- **Numbers in tabular figures; mono is code.** Everything is set in the reader's system face (San Francisco, then Inter, Segoe UI, Roboto), and every number, date, duration, size, version, id and hash uses tabular figures (text-meta, tabular-nums), so a column of numbers lines up. A percentage has no space before the sign ("0.10%", "41%"), the standard English form; chart ticks follow it. JetBrains Mono is for code only: a code block, a log, a command, an editor, a copyable command or URL. The package ships no font files: load Inter and JetBrains Mono yourself (self-hosted @font-face, or the @fontsource packages), or the stack falls through to the system face and the platform monospace.
- **One separator system.** Content sits on the page, with hairlines between comparison rows and under table headers. No rule under a page or section heading, never two rules touching, and an empty state is never fenced. Whitespace separates sections. A subtle background plane may group a latest result or deployment destination, with an 8px radius and no shadow; avoid generic metric-card grids. Exception: reference pages a reader studies before choosing, such as a product's spec page or a catalog entry, may open with a row of stat tiles and put each section's content, tables included, in one bordered section card, to match the density of the reference pages they are compared against. Shadows belong only to floating popovers, flyouts, panels, dialogs and toasts. **Full bleed, one edge**: on a flat page, a page's own tab rule (`Tabs bleed`, automatic for a direct child of the page content) and an attention list's row rules run through the gutter to the pane's edges; an attention list right above a table passes `bleed={false}` so it shares the table box's edges. **A top-level table is always boxed**: border, `--radius-lg`, panel fill, cells inset 1rem (1.25rem at sm+), the header row on the box's top edge and the last row on its bottom, one line each. It is the kit default (`DataTable` `boxed`); inside a bordered `Surface`, an open `ReadoutSplit`, a dialog, sheet, flyout, popover or menu the table runs to that container's edges instead. On a page of bordered `Surface`s a table may still take its own `Surface` so its heading matches its siblings. Never a box in a box. **A wide table scrolls visibly inside its own frame**: never the page; a thin always-shown rail under the table (drawn by `DataTable`; the native bar is hidden), the end-side fade as an extra cue, and the first (name) column sticky on the table's surface, sunken on hover and selection. A phone table with `phone` roles still stacks. In a workspace header a hairline divider parts the object's name from its first tab.
- **One radius per kind of thing.** Three radii, chosen by what the thing is, never by taste: 3px (rounded-sm) for a tag, a chip, a checkbox, a kbd or inline code; 6px (rounded-md, and bare rounded) for a field — an input, a select, a combobox — and for a bare glyph button, a row, a menu item or a code block; 8px (rounded-lg) for a card, a panel, a task group, a popover, a flyout, a dialog or a toast. Tables, ordinary sections and the page stay flat. rounded-full is an action: a labelled button and a button group are pills, a bordered glyph button is a circle; and a dot, an avatar, a count, a switch or a slider thumb. Never a field, a tab, a status or a tag.
- **Colour means state or selection.** Ink for data; a neutral accent — ink in light, silver in dark, no hue — for links, focus and selection; the six tones for state; and the action fill for the one primary. Green is a state (success), never a brand colour, a decoration or a running indicator that is not a status. A link is a faint slate-indigo (--link), the one hue the chrome keeps, underlined on hover and focus. There are no per-app colours and no tinted icon squares; an app glyph is monochrome, and hues survive only in charts.
- **One focus frame.** A text control, a select and a picker show focus on their own edge: the border turns to the accent with a 3px --focus-halo around it, and an invalid one turns to danger. There is no second outline outside the border. Everything else takes the 2px accent outline.
- **A form reads in four weights.** A page title (18px, semibold — the same step as an overlay title); a section legend (FormSection, 14px semibold ink); a field label (13px medium ink); help (12px, faint). A label is never muted grey, and an optional section's disclosure is semibold ink with only its chevron muted. A destructive action is outlined and kept apart from the primary — FormActions destructive, at the far left — never in the primary slot.
- **Write for the person doing the task.** Too technical is a codename, a Kubernetes reason, a field or parameter name or "backend"; too vague is "Unknown error" or "Something went wrong". Say what happened to their thing and what to do next, in one sentence. An id goes in IdMeta and raw detail behind Details, never in the sentence.
- **The task and its state come first.** A surface opens on the work or result and its next action, with relevant attention visible. Optional operational detail follows on demand. An empty state says what will appear and offers the one action, left-aligned where the first row would be. An empty state is never fenced (no dashed or solid box, no tinted plane), its one action sits at the left with the sentence — never pushed to the right edge, never repeated beside a second copy of itself. A page title has a status line, not an explainer paragraph — that sits behind the question mark. A heading never ends in a phrase like "· 3 items"; where a count helps, `Section count` shows the bare number; on a phone a heading's occasional actions (`PageHeading secondary`) fold into ⋯ beside the primary.

A component names a role, never a colour; primitives live in
`@iluisa/strata/kit`; every rule below is enforced by a test.

---

## 1. Tokens

Both themes carry the same token names; only the values differ. Nothing is
defined only inside `.dark` — a token that exists in one theme is a colour with
no value in the other.

### Surfaces

Paper and a frame. The page is the canvas and content sits on it; the rail, the
app bar and the section nav are the frame around it. A surface is an input or
something that floats.

| Token | Role | Light | Dark |
|---|---|---|---|
| `--bg-canvas` | The page: paper | `#fafafb` | `#18181b` |
| `--bg-frame` | The rail, the app bar, the section nav | `#f0f0f2` | `#111113` |
| `--bg-sunken` | A table header band, a row hover, inline code | `#f2f2f4` | `#202024` |
| `--bg-surface` | An input, a control | `#ffffff` | `#1f1f23` |
| `--bg-raised` | A popover, a flyout, a dialog — the only plane with a shadow | `#ffffff` | `#26262b` |
| `--scrim` | The veil behind a dialog or a drawer | `#1c1d2199` | `#000000b8` |

### Edges

| Token | Role | Light | Dark |
|---|---|---|---|
| `--border-subtle` | A row hairline; the edge of a floating thing | `#e4e4e8` | `#2e2e34` |
| `--border-strong` | A table header rule, a section rule, a form control | `#c9c9d0` | `#4b4b54` |

### Ink

Three ranks, and all three pass AA on every surface and tint the kit can put them on — that last clause is the one that matters. The ranks are sized against the **whole matrix**, every foreground against every background, in both themes, not the canvas and the panel alone: a tint such as a neutral chip is where a third rank fails first.

| Token | Role | Light | Dark | Worst measured ratio |
|---|---|---|---|---|
| `--fg` | The data | `#1c1d21` | `#ececf0` | 11.9:1 |
| `--fg-muted` | The sentence about the data | `#5a5c65` | `#a6a7b0` | 5.65:1 |
| `--fg-faint` | Metadata: an id, a count, a timestamp | `#666871` | `#92939d` | 4.61:1 |

### Identity and action

Two neutrals that are deliberately not the same one. The accent marks links, focus and selection; the action is what you press. The accent is not a hue: green means success and nothing else, and the accent is ink in light and silver in dark. A link takes its own faint hue, `--link`, a slate-indigo clear of the status tones, with an underline at rest in both themes (the link colour at 70% alpha), going to full colour on hover and focus: the hue cannot stand 3:1 off body text and keep AA, so the underline is what marks a link inside a sentence.

| Token | Role | Light | Dark |
|---|---|---|---|
| `--accent` | Links, focus rings, the selected row | `#26272d` | `#dedee3` |
| `--accent-weak` | The selection tint | `#ececf0` | `#2b2b32` |
| `--link` | A link (AA on every surface; against body text 3.06:1 in light, 2.64:1 in dark plus a resting underline) | `#6163a2` | `#8b8ec2` |
| `--focus-halo` | The halo around a focused control, outside its accent border | `#26272d33` | `#dedee340` |
| `--action` | The primary button fill | `#1c1d21` | `#f4f4f6` |
| `--action-fg` | Text on the primary button | `#ffffff` | `#18181b` |

### Tones

Six states. Each has a foreground, a tint its foreground passes AA on, and the
hairline of a tinted block. A tone is never used for an action.

| Tone | Means | Light fg / bg | Dark fg / bg |
|---|---|---|---|
| success | It worked, it is healthy, it is on | `#1c6b4b` / `#e8f4ed` | `#79c89f` / `#16301f` |
| warning | It needs attention but nothing is broken | `#8a5a12` / `#fbf1e0` | `#e0b169` / `#2f2718` |
| danger | It failed, or it is about to be destroyed | `#a3342b` / `#fcebe9` | `#e8938b` / `#331e1c` |
| info | A fact you should know | `#2a5d92` / `#e9f1fa` | `#8fb8e3` / `#1a2635` |
| neutral | No state at all | `#5a5c65` / `#efeff2` | `#a6a7b0` / `#26262b` |
| violet | On its way: joining, provisioning, deploying | `#6447b8` / `#f0ebfa` | `#b9a6ee` / `#251f36` |

### Charts

Eight categorical slots, in a fixed order — the order is what keeps neighbours apart for a colour-blind reader, so it is not a matter of taste. Every slot is at least 3:1 on every surface a chart is drawn on; adjacent slots are at least ΔE 8 apart under simulated protanopia and deuteranopia, the first three as every pair (`charts/palette.test.ts` measures all of it). One series is `--accent` (neutral ink or silver, so a lone series never reads as a brand green); a limit or a request is `--chart-reference`. Bars are solid by default. Under `prefers-contrast: more` or forced colours (and with the `patterns` prop) each part also wears a texture; in forced colours the marks draw in `CanvasText`, edged in `Canvas`.

| Token | Light | Dark | Token | Light | Dark |
|---|---|---|---|---|---|
| `--chart-1` blue | `#2a6fc9` | `#5b95e6` | `--chart-5` magenta | `#c2477f` | `#d9609a` |
| `--chart-2` orange | `#c4531f` | `#e0703a` | `--chart-6` ochre | `#9a6b00` | `#b58900` |
| `--chart-3` teal | `#0f8a66` | `#2aa57e` | `--chart-7` cyan | `#007a9e` | `#2fa3c2` |
| `--chart-4` violet | `#6a4fc4` | `#9580ea` | `--chart-8` green | `#4f7d12` | `#6fa53a` |
| `--chart-reference` | `#666871` | `#92939d` | | | |

### The terminal surface

A block that is dark in **both** themes, because a terminal is a terminal. Log output, a code block, a command to copy. Its foregrounds do not follow the theme either: a theme-aware grey on a surface that stays dark fails contrast in light mode. A surface that does not follow the theme needs foregrounds that do not either. Ratios against `--bg-console`: **14.2 / 7.5 / 5.0**.

---

## 2. Type

Words take the reader's system face first (`-apple-system, BlinkMacSystemFont, Inter, Segoe UI, Roboto…`); **Inter** is the self-hosted fallback, self-hosted (variable, latin, OFL; it works under CSP `font-src 'self'`), numbers in tabular figures; **JetBrains Mono** for code only. Seven steps, **by role** — 12 px is a label or a fact, never body text. Weights are 400, 500 and 600, and 600 is for headings. No uppercase or letter-spaced step.

| Class | Role | Size |
|---|---|---|
| `text-display font-semibold` | Display — the sign-in screen, Home's greeting | 28 / 34, 600 |
| `text-lg font-semibold` | Title — a page h1 (`PageHeading`), a dialog or side panel title, a run's header | 18 / 26, 600 |
| `text-sm font-semibold` | Section — a section heading (`Section`, `List preset="attention"`) | 14 / 20, 600 |
| `text-sm font-semibold` | Legend — a group of fields in a form (FormSection) | 14 / 20, 600 |
| `text-sm` | Body — a cell, prose, an input | 14 / 20 |
| `text-small text-ink-muted` | Small — a description, a menu item, a second line | 13 / 18 |
| `text-small font-medium` | Field label — the name of an input, in ink | 13 / 18, 500 |
| `text-xs font-medium text-ink-muted` | Label — a table header, a group | 12 / 16, 500 |
| `text-meta text-ink-muted` | Meta — 2026-10-03 14:05 · 4 minutes ago · 1,284 · v0.1.220 · 7f3a9c2 | 12 / 16, tabular figures |

---

## 3. Space, radius, elevation

| Token | Value | Role |
|---|---|---|
| `--space-section` | 2rem | Between one section of a page and the next |
| `--space-block` | .75rem | Between a heading and its content |
| `--space-inline` | .5rem | Between two things on one line |
| `--row-h` | 2.25rem | A table or list row |
| `--radius-sm` | 3px | A tag, a chip, a checkbox, a kbd, inline code |
| `--radius-md` | 6px | A field (input, select, combobox), a bare glyph button, a row, a menu item, a code block |
| `rounded-full` | pill | An action: a labelled button, a button or segmented group (one pill holding its segments), a bordered glyph button (a circle). Fields stay 6px |
| `--radius-lg` | 8px | A card, a panel, a task group, a popover, a flyout, a dialog, a toast |
| `--shadow-float`, `--shadow-notice`, `--shadow-raised` | three levels | Elevation, and only something that floats gets one (`data-elevation`): `float` for a surface anchored to a control (menu, popover, listbox, tooltip, flyout), `notice` for a toast, `raised` for a modal container (dialog, drawer, sheet, command palette) |
| `--duration-*`, `--ease-*` | 80 / 120 / 200 / 320 ms; four curves | Motion: an entrance on `enter`, its exit one step shorter on `exit`, a change of place on `move`, gravity (an error, a destructive confirm, a success) on `emphasis`, never an overshoot. Off under reduced motion or the app's own setting (`KitConfig.motion`); for code that animates, `DURATION`, `EASE`, `MOTION_ATTR`, `motionReduced` |
| `--nav-width` | 13rem | Every navigation band that is not the rail |

---

## 4. The components

Import every one of these from `@iluisa/strata/kit`. There is no second path. A name folded into another still exports, marked deprecated, until its removal: `DEPRECATIONS` maps each of the `FOLDED_NAMES` to a `Deprecation`, what to use instead.

| Component | When to use it |
|---|---|
| `Mark` | The brand. One artwork, wherever the brand appears. `LIGHT_ON_LIGHT` is the grey its light takes on a light ground. |
| `BrandMark` / `ProviderMark` | The mark of a system that is not ours — a connector type, a connection row, an identity provider. `ProviderMark` is an AI provider's or model developer's sourced mark (a neutral initial without one); it is its own module, so its artwork ships only with the screens that use it. |
| `Button` | Anything a person presses to make something happen. |
| `LinkButton` | The same, when it is a navigation — an `<a href>` that wears the button. |
| `Tabs` / `TabPanel` | A choice of view over the same object. |
| `SegmentedControl` | Two to four ways of looking at the same list, in one control. |
| `Slider` / `SliderField` / `OptionCards` / `ConfigSummary` | A configurator. `Slider`: a quantity chosen by feel along a range or a list of allowed steps, keyboard-operable; never alone — `SliderField` pairs it with an editable number and − / + steppers. `OptionCards` (rows: `OptionCard`): one choice among a few things whose facts matter to the choice (a GPU type with its memory, free count and price). `ConfigSummary`: the result of the choices kept in view — one sentence, a toned fit, the cost or why there is none; each `SummaryPart` in the sentence opens the control that changes it. |
| `Popover` / `MenuButton` / `MenuItem` | A small surface belonging to the button that opened it; a menu is `Menu` (it folds `MenuButton`). `side="right"` opens it beside the rail. On a phone, a menu that would cover the work it acts on opens as a `Sheet` (`phone="sheet"`; `SheetContext`, `SheetProps`, `SheetCloseHow`). |
| `Menu` / `MenuProps` / `MenuAction` / `MenuEntry` / `MenuSeparator` / `ContextMenu` / `ContextMenuProps` | `Menu`: a list of actions on a button or, with `trigger="context"`, a right-click on a region; items as data (`MenuEntry`, `MenuAction`) or as `MenuItem` children; use it instead of `MenuButton`. `MenuSeparator`: a rule between groups of a menu; one goes before its destructive items, so Delete is never one slip below Edit. `ContextMenu`: the same context panel opened in code at a point (`at`), for a surface that reads its own right-clicks (an editor, a canvas). An action with `items` opens one level of submenu; one with `checked` is a checkbox row. |
| `Flyout` | A glance beside your work, anchored to its trigger: a notifications panel, an app switcher. `usePhone` says when it is a sheet. |
| `Surface` / `SurfaceProps` / `SurfaceFrame` / `Card` | `Surface`: a box — no frame, bordered or sunken (`SurfaceFrame`), with an optional header, the whole box a target (`onClick`, `href`) or not; use it in place of `Card`, `Panel`, `Well`, `SectionCard`, `ChartCard`, `ClickableCard` and `ResourceCard`. `Card` is folded into `Surface frame="none"`: a group of things that belong together, no box, no rules — whitespace parts it from the next. Never one inside another. |
| `ClickableCard` / `ResourceCard` | Folded into `Surface`: a card or a row where the whole surface is the target is `Surface onClick=…`; a destination you open is `Surface href=… title=… status=…`, with one line of where, two to four facts and footer meta — no ids. |
| `AddCard` | The dashed placeholder that is itself the "add one" affordance. |
| `NavItem` | A row in a vertical navigation. Active means current page. |
| `PageHeading` | The one page header: the title, a status line in tabular figures, the explainer behind "?", and the one place a primary action sits. |
| `Section` / `SectionProps` / `SectionWeight` / `SectionTitle` | `Section`: a titled part of a page — the heading, its count, status and actions, then its content; the level comes from where it sits, and `SectionWeight` (page section, group, legend) is how loud it is. `SectionTitle` is folded into `Section title=… actions=…`: a heading inside a page, at the two ends of the reading column. |
| `StatusTag` / `StatusDot` / `StatusBar` / `Meter` / `UptimeBar` / `SummaryBars` | `StatusTag`: what state a thing is in. `StatusDot`: its dot alone, for a legend key or beside words that already say the state. `StatusBar`: how many of a set are in each state — one bar of proportional segments, toned by state, and a legend of dot, word and count (`phone="compact"`: dots and counts only below `sm`); each segment is named in words ("2 blocked of 16") and choosing one filters what it counts (`StatusBarSegment` is its type). `Meter`: how much of a limit is used, in words and a thin bar that turns warning near the limit; with `guaranteed` a share, its borrowed stretch hatched warning past the mark and `lent` dashed, with `marks` alert ticks and a limit line (`MeterMark`). `UptimeBar`: three periods of health beside an uptime figure, each toned by state and named in words. `SummaryBars`: a column's summary as bars you can press — a histogram of ranges (`columns`) or a few values as one bar laid flat (`share`); each bar is a toggle button named "<label>: <count>" that filters by it (`SummaryBin` is its type). |
| `TypeTag` | What a thing *is* — a type, a protocol, a role. Optionally removable. |
| `Field` / `Input` / `Select` / `Textarea` / `Checkbox` / `Radio` / `Switch` / `TextField` / `FormSection` / `fitTextarea` / `TextareaProps` / `RadioGroup` | One label / help / error layout, over the platform's own controls (`Textarea autosize` grows with its text, then scrolls). `TextField` is `Field` + `Input` in one element, for the common case; `FormSection` is a titled group of fields in a long form. `RadioGroup`: two to five choices under one field label, all visible. |
| `FileInput` | A file the operator hands the product, with a preview of what they chose. Choosing where data comes from first is `SourceTile` in a `SourceTileGrid`: one tile per source, its state saying what a pick does next. |
| `Listbox` | A picker whose options are more than their labels. |
| `SearchSelect` / `MultiSearchSelect` | Choosing an entity out of many by typing. |
| `DataTable` | Comparing aligned values across records. Activity, destinations and delivery progression use layouts that follow those tasks. At the top level it is always boxed: border, `--radius-lg`, panel fill, the header on the box's top edge and cells inset 1rem (1.25rem at sm+). Inside a bordered `Surface`, an open readout split, a dialog, sheet, flyout, popover or menu it runs to that container's edges instead: never a box inside a box. `boxed={false}` opts out only where it sits in a container the CSS cannot see (a hand-built bordered card, a chat bubble, a widget tile). A wide one scrolls in its frame with a visible rail and a sticky first column; one that also scrolls down keeps a thin vertical bar. A hand-built `<table>` becomes `DataTable` `columns` and `rows` (`TableFrame` is folded into it). Cells a person edits in place (a dataset, a synced mailbox) are a `DataGrid`: drawn a window at a time, edits staged until one Save, conflicted rows kept staged, with filters, saved views and the column menu; `EMPTY_VIEW` and the `Grid*` model functions serve a server that filters the same way. |
| `KeyValues` / `KeyValue` / `DetailGrid` / `DetailSection` / `Term` | The facts about one object, paired with their labels. A flat detail page is a stack of `Section`s — a 14px heading (its one action at the right) over its content, no card, `ruled` for a hairline above — not a grid of boxes. `DetailGrid` and `DetailSection` are folded into `KeyValues` and `Section`. `Term` is folded into `KeyValues variant="sentence"`: a noun (who, what, where) inside a read-only sentence row. |
| `StatTile` / `SectionCard` / `ChartCard` | `StatTile`: one number that matters (`size="sm"` in a row of facts, a `unit`, a `tone` when the number is a state). `SectionCard` and `ChartCard` are folded into `Surface title=… description=… actions=…`: a reference page's section is one bordered `Surface` holding tiles, flat tables or small charts, never another bordered `Surface`; a chart's expand view is the caller's, in a `Dialog`. |
| `Callout` / `NotAvailable` | One sentence about the whole surface, in a tone. `NotAvailable` is folded into `StateMessage kind="unconfigured" gate={…}`: a feature that is off, with what it needs, who can do it and where (a link when this viewer can act), fed by `gateFrom404` / `probeOnce`; hide the entry when nobody in the org can act. |
| `Progress` / `ProgressProps` / `TransferProgress` | `Progress`: how far along a piece of work is — a bar or a spinner, determinate with a `value` (and an `eta` in words), indeterminate without one. `TransferProgress`: an upload in flight: bytes sent, then saving to storage. Fed by `useTransferProgress`; `TransferState` / `TransferPhase` are its types. Use `Progress value=… eta=…` instead once it draws the saving phase. |
| `StateMessage` / `StateMessageKind` / `StateMessageProps` / `EmptyState` / `UnconfiguredState` / `Skeleton` | `StateMessage`: the one message for a region with nothing to show — empty, nothing matches, failed, refused, not set up or turned off — in four slots: what, why, who can fix it, one action. `EmptyState` (folded into `StateMessage kind="empty"`): there is nothing here yet — one left-aligned sentence, at most one action at its left, no picture, no fence. `UnconfiguredState` (folded into `StateMessage kind="unconfigured"`): this feature exists but is not set up. It has no button of its own. `Skeleton` (folded into `AsyncRegion placeholder={…}`): rows the shape of the rows that are coming; a kit component draws its own with `state="loading"`. |
| `RegionState` / `KitState` / `LoadPhase` / `RegionStateValue` / `KIT_TIMING` / `KitTiming` | The one state vocabulary for a region that holds data: a `KitState` (ready, loading, refreshing, empty, error, denied, stale), drawn by the component inside its own frame. `AsyncRegion` hands it down through `RegionState` (`RegionStateValue`); `LoadPhase` is where a load is on the clock, and `KIT_TIMING` (`KitTiming`, overridden through `KitProvider`) sets when the placeholder, the progress bar and the background sentence appear. |
| `Pager`; `SplitPane`; `CollapsiblePane` / `CollapsiblePaneProps` / `PaneSheet` | `Pager`: page n of m. `SplitPane`: two panes side by side, with a separator that can be dragged and pressed; with `collapseBelow` its side pane folds to a `PaneSheet` in a narrow container. `CollapsiblePane`: a side pane docked beside the content (it can be hidden; `persistKey` remembers that) that becomes a `PaneSheet`, a button opening a `Drawer`, below `PANE_COLLAPSE_BELOW` (720 px) of container width. The fold engine every row shares: `useFold`, `planFold`, `foldOrder`, `useContainerWidth`, `useContainerBelow`, `usePersistedOpen`, `FOLD_HYSTERESIS`, `COLLAPSE_RAIL_WIDTHS`. |
| `Dialog` / `DialogProps` / `DialogHost` / `ConfirmOptions` / `Drawer` / `DrawerProps` / `Modal` / `SidePanel` | The two overlay containers — see the dialog policy. `Dialog`: a form in a dialog, or (`kind="confirm"`) a question with Cancel and the verb, `requireText` when the name must be typed first; `confirmDialog` (`ConfirmOptions`) asks from anywhere once one `DialogHost` is mounted at the app root. `Drawer`: a form or a record beside the list it came from. Use `Dialog` instead of `Modal`, and `Drawer` instead of `SidePanel`. |
| `Toast` / `ToastList` / `ToastRegion` / `ToastData` / `ToastKind` / `NoticeApi` / `MAX_TOASTS` / `TOAST_TIMEOUT_MS` | A passing acknowledgement ("Saved"), bottom-right on a desktop by default (`placement="top-right"` is the option), raised with `pushToast` or `useNotice` (`NoticeApi`; a failure through `useNotice().failure(error)`); mount one `ToastRegion` at the app root (`ToastList` is the stack it draws). At most `MAX_TOASTS` show; a success leaves after `TOAST_TIMEOUT_MS`, a failure stays until dismissed. A toast with a `key` replaces the earlier one with that key; `sticky` stays until the page its link names (`ToastRegion pathname`, or `settleStickyToasts`); `address` draws a site address with Copy. One toast per thrown value: `claimAnnouncement`, and `resolveFailureToast` takes a failure's toast down once the thing succeeds (`rememberFailureToast` is what `useNotice().failure` calls). `pushToastAfterLoad` keeps a toast across a full page load (sessionStorage, `TOAST_AFTER_LOAD_KEY`), raised once by the next `ToastRegion` (`registerToastHost`). |
| `inertRef` / `useInert` | `inert` from a ref, the same on React 18 and 19 (a JSX `inert` prop writes nothing on one of them): `<div ref={inertRef}>` for an element always inert while shown (a leaving toast's copy), `useInert(on)` for one inert while `on` (a closed side panel that stays mounted). `useInert` writes only when `on` changes or the element mounts, so a modal's inert over the page survives a re-render. |
| `ErrorState` / `InlineError` | The error contract's two surfaces. Pass the thrown value, never a string. |
| `TimeSeriesChart` | A number over time: lines, a reference line, an optional wash. |
| `BarChart` | Daily quantities (stacked or grouped), or ranked categories (`orientation="horizontal"`). What a pie becomes. |
| `Sparkline` | A stat's recent trend, beside the number. Still a chart, with a name and a table. Dashboard panels add `GaugeChart` (a value in its range, `GaugeStep` tones), `PieChart` (`PieSlice` parts; elsewhere prefer `BarChart`) and `HeatmapChart` (`HeatmapRow` buckets); units by name from `UNITS`, written by `formatUnit`. Experiment results. `HeatOverlay`: where people clicked inside an element, one hue over it, with a table of regions one press away. `EffectInterval`: a variant's effect against the control, the estimate and its interval in words and on a line through zero, never coloured by direction. |
| `ChartFrame` | The figure every chart sits in: title, generated description, legend, a table for screen readers, and the kit's loading / empty / failed states. |
| `PageShell` / `PageColumn` / `StandalonePage` / `HeadingLevel` / `HeadingLevelValue` | `PageShell width` draws the one column that owns a page's edges (`PageColumn` is that column, for a frame with a band beside its pages). One routed screen inside the app's one `main` (with `srTitle` when its identity is a path); the `main` of a page drawn without the app frame; the heading level a frame decides (`HeadingLevelValue` is its type). |
| `AsyncRegion` | One read, four exclusive states. `useResource` feeds it; `DataTable` takes `error` for the same guarantee. |
| `FormActions` / `Stepper` | The one form footer (Cancel, then the primary, last) and the one step indicator. |
| `Panel` / `Well` / `RunHeader` / `UnitGrid` | An instrument: a live run or a figure with its own controls in one bordered `Surface`, readouts in a `Surface frame="sunken"` (`Panel` and `Well` are folded into `Surface`); a list, a form or a detail page is not one. `RunHeader`: crumbs, name, the state (a `StatusTag`, no pill) and elapsed time, one status line. `UnitGrid` (`Unit`): a cell per node in its state's tone, with a counted legend. With them: `KeyValues variant="rows"`, `Stepper variant="segments"`, `SliderField variant="compact"` (panels only), and `DataTable` sortable columns (`TableSort`). |
| `List` / `ListProps` / `ListItem` / `ListPreset` / `ListCheck` / `ListChange` / `CheckList` / `OfferList` / `ToggleChips` | `List`: records as rows with one action each — lead, title, meta, action — grouped or reorderable; a `ListPreset` fills the lead for attention, checks (`ListCheck`), diffs (`ListChange`) and feeds. Use it instead of `AttentionList`, `CheckList`, `OfferList`, `DiffRows` and `ReorderList`. `List preset="checks"`: what ran before a start (✓ or ✗ and what was measured). A `List` of offers: what a wait found, with the choices under it. `ToggleChips`: a multi-select filter (`ToggleChip`). `formatMoneyRange` writes an estimate: "$11,800–$13,900". |
| `LineChart` / `Scrubber` / `ChartAxisGroup` | A curve over time, steps or a log axis: state-toned series (`LineSeries`, `MarkTone`), confidence bands (`SeriesBand`), a still-running stretch drawn dashed (`LineSeries.pendingFrom`), events (`ChartMarker`), target and minimum lines, and a playhead the `Scrubber` moves (props: `LineChartProps`, `ScrubberProps`). For one value's history in a row, use `Sparkline`; for x axes see `LineX`. Charts stacked over one time axis go in one `ChartAxisGroup`: one value-label column, as wide as the widest label of the group, so plots line up and that label sits on the content edge. |
| `PageActions` / `BrowseBand` / `SectionBand` / `Toolbar` / `ToolbarProps` / `ToolbarAction` / `CopyButton` / `CopyButtonProps` | `PageHeading`'s `secondary` actions fold into ⋯ below `md`, and wider by `priority` to the room beside the title; a section nav or tree becomes a Browse control below `md`. `SectionBand` (rows: `SectionNavItem`) is an app's section nav — never a `Select` or `SegmentedControl` as navigation; a `SectionBandDrill` (`useSectionBandDrill`) switches it to one object's sections under a link back. `Toolbar`: a row of actions above a table or an editor, the first few as buttons and the rest in one ⋯ menu; use it instead of `PageActions`. `CopyButton`: copies a value and says so, as a glyph beside an id or URL, or with "Copy" on a control row (`variant="text"`, instead of `CopyCommandButton`). |
| `SectionBandHost` / `SectionBandHostValue` / `AdoptedSectionBand` / `AdoptedBandItem` | Provide it in an app shell whose own sidebar draws section bands: every `adoptable` `SectionBand` under it hands its items to `adopt(band)` instead of drawing its own column, and the cleanup it returns clears the sidebar only while that band is still the one shown. |
| `IdMeta` / `Disclosure` / `Tooltip` / `DotFacts` / `IdLink` | An id as meta with Copy; the paragraph behind a page's one sentence; a short text shown on hover and on keyboard focus, instead of a `title=`. `DotFacts`: the one separator: facts joined by " · " in any user-visible line that can wrap. A "·" never ends or starts a line, a fact never splits (or, with `wrap`, wraps inside itself only when wider than the line), and readers and copies get "a · b". Pass `DotFact` (`{ fact, className, attrs }`) for a per-run class or data hook. Never hand-join " · " in a line that can wrap. `IdLink`: an identifier that opens its object. |
| `Kbd` / `KbdProps` / `KbdPlatform` / `parseKeys` / `kbdWords` / `ariaKeyshortcuts` / `detectPlatform` / `usePlatform` / `matchesKeys` / `ShortcutList` | A keyboard shortcut, written once as `mod+k` and drawn for the viewer's platform (⌘K / Ctrl+K) with a spoken name; `matchesKeys` tests an event against the same string, so the hint and the handler cannot drift. `ShortcutList`: a sheet of shortcuts grouped by where they work. |
| `Avatar` / `AvatarGroup` / `AvatarProps` / `AvatarSize` / `AvatarPerson` / `AvatarAgent` / `AvatarGroupProps` / `initialsOf` / `tintOf` / `avatarName` / `sameOriginImage` / `AVATAR_TINTS` | A person (circle, initials on a stable non-green tint), an agent acting for a person (square with the person as a badge, named "Agent for …"), or nobody (dashed); a group overlaps up to `max` and says "+N". Never a green tint: green is status. |
| `Timestamp` / `TimestampProps` / `TimestampFormat` / `timestampText` / `exactText` / `elapsedText` / `machineTime` / `viewerZone` / `cadenceOf` | Every time on screen: relative, date, date-time, exact or elapsed, in the viewer's zone, as a `<time>` with the exact instant on hover and focus. Never format a date by hand in a row or a fact line. |
| `NumberInput` / `NumberInputProps` / `NumberUnit` / `formatDurationSeconds` / `parseDuration` / `parseBytes` / `snapValue` | A number someone types or steps: replicas, a duration ("1h 30m"), a size ("1.5 GiB"), a percent or money, read in the viewer's locale, bounded, and said in words to a screen reader. Use it instead of `<Input type="number">`. |
| `Breadcrumbs` / `BreadcrumbsProps` / `BreadcrumbItem` / `crumbLayout` | Where a detail page sits: each parent a link, the page itself last and not a link; long trails fold their middle into a "Show N more" menu. |
| `CommandPalette` / `CommandPaletteProps` / `CommandItem` / `CommandSource` / `filterItems` / `useCommandPaletteShortcut` | The one ⌘K: search across pages, objects and actions from async sources, keyboard first, with each disabled row's reason read out. One per app shell. |
| `Image` / `ImageProps` / `ImageRatio` / `imageRatio` / `imageSourceAllowed`; `AppFrame` / `AppFrameProps` / `AppFramePermission` / `AppFrameContent` / `AppFrameRefusal` / `KitFrameConfig` / `frameSandbox` / `frameAllow` / `frameableSrc` / `appFrameRefusal` / `appFrameSources` / `APP_FRAME_SANDBOX` / `APP_FRAME_CROSS_SITE`; `Slot` / `SlotOption` / `SlotSection` / `SlotProvider` | `Image`: a picture in a box sized before it loads, with words in its place when it fails, from this app's origin only; it says what it shows (`alt`) or is `decorative` (raw `<img>` is T-52). `AppFrame`: content that is not this app's, always sandboxed, no referrer, named by `title`, `allow` only for what the app's owner approved (raw `<iframe>` is T-51); third-party content only from `KitConfig.frames.sandboxDomain` and platform content only from `frames.platformHosts`, refused with a disabled state when unset; `appFrameSources(frames)` is the CSP `frame-src`. Content an editor or an experiment can change without a release: `Slot` renders its element (`as`) with `data-iluisa-slot`, its children the default; `kind` is text, rich, link, image, choice (`SlotOption`s, all prerendered), visible or order (`SlotSection`s). It reads the page's bootstrap block before the first render, so hydration matches the HTML the visitor got; `SlotProvider` supplies values to a preview or a test, and `useSlot` reads one. The manifest plugin is `@iluisa/strata/slots/vite`. |
| `SectionDisclosure` / `DisclosureToggle` / `DisclosureChevron` / `DISCLOSURE_LABEL` / `DISCLOSURE_LABEL_QUIET` | Optional diagnostics or management after the task. Closed content is unmounted; reads inside it start on opening. Use `title`, optional `defaultOpen`, or controlled `open` / `onOpenChange`. **One disclosure idiom:** a leading right chevron that turns down when open, its ink on the content edge, the label after it (the `<details>` marker, Apple HIG disclosure triangle, Primer tree view; a trailing chevron reads as a select). `DisclosureToggle` is the controlled button for content the caller places (`open`, `onOpenChange`, `aria-controls`); `Disclosure` (`<details>`) draws the same chevron and label. Never hand-build a disclosure toggle; `DisclosureChevron` + `DISCLOSURE_LABEL` exist for a `<summary>` the others cannot serve. A disclosure on an error or meta line ("Details" beside a way-out link) takes `DISCLOSURE_LABEL_QUIET` — regular, muted, on the line's baseline — so it never outweighs the way out; medium ink is for section heads only (`Disclosure heading`). The chevron-to-label ink gap is 6–7 px. |
| `StageLanes` / `StageCard` / `AttentionList` / `ActorLine` | An overview. `StageLanes`: an environment's things in two to four lanes in the page's place words, worst first (`worstFirst`, `StageLane`); `StageCard` is one thing, a link or a selectable button. `List preset="attention"` (it folds `AttentionList`): what needs a person, one row each with the one action that clears it (and an optional ghost `secondary`); no dismiss. One treatment everywhere: unboxed, a 14px heading with no count beside it, rows that bleed like a table's. `ActorLine` (`Actor`): who did it, in the §6a actor format; `formatActor` / `formatActorCaption` as text; a recorded person or agent with no name reads `UNNAMED_ACCOUNT` ("Unnamed account"), never a dropped line. |
| `PendingChangesBar` / `DiffRows` / `TypedConfirm` | Changing things. `PendingChangesBar`: edits not applied yet, Discard and the verb; edited rows carry the violet edge (`DataTable editedKeys`, `EDITED_ROW_MARK`). `List preset="diff"` (it folds `DiffRows`): new, edited and removed with before and after; `formatDiffSummary` / `diffCounts` for the confirm. Deleting or isolating what others depend on is `Dialog kind="confirm" requireText=…` (it folds `TypedConfirm`); `typedMatches` is the rule. |
| `ReadoutSplit` / `UnitStrip` | `ReadoutSplit`: a list with the chosen row read out beside it; pair with `DataTable arrowKeys` so ↑ and ↓ walk the rows. Its table is boxed only while a readout is open; closed, it is a standalone table, boxed by the kit like any top-level table. On a phone, choosing a row scrolls the readout into view (every caller). `UnitStrip`: one row of units with a label and a status, the strip fill of the grid colours. |
| `LogView` / `CommandBlock` | On the terminal surface. `LogView`: live or a range, the first error pinned, a level, search by text, `/regex/` or `key:value`, facet chips (`LogFacet`); the caller reads, `parseLogText` makes `LogLine`s, `levelOf` / `parseLogQuery` / `filterLogLines` / `firstErrorLine` are the model (`LogLevel`, `LogQuery`, `LevelFilter`). `CommandBlock`: a command or a `DnsRecord` to copy as the server wrote it; `copyText` falls back to a selected text area; `copy={false}` with a `CopyButton variant="text"` puts the same Copy on the page's own control row. A code editor wears a house theme built from the tokens only — ink code, bold ink keywords, link-hue strings, faint italic comments, weak status tints for diff lines — with no minimap and no overview-ruler stub. |
| `ReleaseCell` / `TimelineLanes` / `SentenceRows` / `ReorderList` | `ReleaseCell` (`ReleaseState`): a release on a stage as a pip and a word: running, some, waiting, promoting, before; `ReleaseLegend` under the matrix, `ReleaseChips` (`ReleaseChip`) a card's versions then "+N". `TimelineLanes` (`TimelineLane`, `TimelineBar`, `TimelineLine`): a few lanes of spans over time, toned by the grid rule, planned dashed, with now and reserved-start lines; `AttemptWaterfall` (`Attempt`) its preset for a request's attempts; `formatDuration`. `SentenceRows` (`SentenceRow`): rules as sentences, Edit into fields, a live preview in a sunken `Surface`; read-only rows are `KeyValues variant="sentence"`. `List reorderable` (it folds `ReorderList`; `moveItem`): Up / Down and Alt+↑ / Alt+↓, pinned rows stay. |
| `OutlineTree` | `OutlineTree` (`OutlineNode`, `OutlineTarget`, `OutlineRowAction`): a layers tree of groups and the items in them, as an editor's outline. Selection follows focus; Alt+↑ / Alt+↓ moves an item, across groups at the edges; drag and the row menu move between groups; a refused move says why under the row. Use `List reorderable` for one flat list. |
| `LinkRow` / `ActionRow` / `SettingRow` / `SettingRows` / `QuickPick` / `PersonFilter` / `LabelChip` / `LabelChips` / `LABEL_COLORS` | `LinkRow`: one linked object (icon, title, meta), by address or `onOpen`. `ActionRow`: a row that opens something and keeps its own actions at the end. `SettingRow(s)`: a setting's name, its value or control at the end, one consequence line. `QuickPick`: a short searchable popover list to pick one thing fast. `PersonFilter`: filter by people, avatars as toggles. `LabelChip(s)`: a colored label someone chose, never a status. |

---

## 4a. The brand

- **The mark takes the ink of the surface it sits on.** It is never tinted with the accent or a tone. It is the same artwork everywhere the brand appears, and the way that stops being true is by somebody redrawing it slightly.
- **The word is beside the mark, as text.** The mark is aria-hidden everywhere it appears, because the name is already there for a screen reader to read. A glyph that announces the brand a second time is noise.
- **Somebody else’s mark is their artwork, unmodified.** BrandMark draws a vendor’s own published SVG in currentColor, at 24px or less, beside that vendor’s name as text. A redrawn trademark is a wrong trademark, so a brand whose mark could not be sourced gets a glyph about the mechanism instead of a likeness.

It belongs in three places: the rail's brand header (beside the wordmark when expanded, as the collapse toggle's resting icon when collapsed), the sign-in screen above the wordmark, and the app icon — where it has no surface to take its colour from, so it keeps a dark ground of its own.

---

## 5. The button vocabulary

- **Primary is the one action on the page.** It is ink, not the accent: the accent is the product identity (links, focus, selection) and an action is not an identity.
- **Secondary is everything else you can do here.** A panel fill and one border. It is the default, because most buttons are not the point of the page.
- **Ghost is an action that belongs to the thing beside it.** A toolbar glyph, a row affordance, a crumb. No fill until you point at it.
- **Danger is outlined, and a filled tone is for a confirm.** `variant="danger"` is the right default: the secondary button's panel fill and strong border with danger-coloured words, at the same weight as its neighbours (not a faded tint, not a red fill), tinting red only on hover. tone="danger" fills it, and that is for the dialog where you are asked to be sure. An accent text action ("Use a repository instead") is a link, not a pill: no fill at rest or on hover, underlined on hover. It is `Button variant="link"`: the `--link` hue at regular weight (the link rule skips `font-medium`), no horizontal padding so it sits on its text column, body size (14 px, 13 px at `sm`); `tone="neutral"` is the grey back-link or crumb ("All runs"). A labelled ghost with `tone="accent"` draws the same link.
- **An icon button is square, and it carries its own name.** size="icon" (32px) and size="icon-sm" (28px) match the two button heights. TypeScript refuses either without an aria-label.
- **A button is a pill; a field is not.** Every labelled button is rounded-full, as the public site draws them, and a segmented or button group is one pill holding its segments, never pills butted together. A bordered or filled glyph button is a circle; a bare ghost glyph in a row, a toolbar or a menu keeps 6px. Inputs, selects and comboboxes stay 6px: a pill is something you press, never something you type into.
- **A tone is not an action fill.** On a solid button, tone="danger" fills it red for a destructive confirm; every other tone is the action fill. Colour is spent on state, and an action is not a state.
- **reveal is the only way to hide an affordance until hover.** It carries focus-visible and group-focus-within too. A hand-written reveal forgets the focus half, and the control is then reachable by keyboard and invisible while focused.
- **A disabled primary says why.** disabledReason keeps the button in the tab order, swallows the press and shows the reason on hover and focus; FormActions note puts the same words beside it. The primary keeps its fill and shape at 0.45 opacity, never grey, so the page still shows its one primary, just unavailable: no hover, a not-allowed cursor, the reason beside it (as in Material 3, Apple HIG and Primer). A filled confirm (`tone`) dims the same way.
- **A toggle says so.** pressed sets aria-pressed and draws the selection tint together, so the state reaches the accessibility tree and the screen at once. A selected segment is filled with ink, the primary's colour, on the group's canvas well.

There is one more variant, `overlay`, for a control floating on top of an image. It is white on a translucent dark veil in both themes, deliberately: over a photograph there is no token that is right in either.

---

## 6. The status vocabulary

- **Six tones, and only six.** success, warning, danger, info, neutral, and violet for a thing in transition — deploying, starting, joining, checking, provisioning, promoting, waking. accent is not a state, and there is no separate muted tone: neutral is the grey.
- **A status is a dot and a word.** Never a filled pill, never a ring, never uppercase. The dot carries the state at a glance; the word carries it exactly. There is no exception: a run's header (RunHeader) draws its state with `StatusTag` too. **One colour per state word** — `STATUS` is the one map, and StatusTag, StatusBar, UnitGrid, UnitStrip and the run header all read it, so "Running" is the same colour on the header, the lens, the legend and the grid. A spinning state keeps its dot at full strength with a pulsing halo behind it; a dot is never washed out by opacity.
- **What a thing is, is not what state it is in.** TypeTag is for a type, a protocol, a role. StatusTag is for a state. A screen that uses one for the other has two vocabularies.

`StatusTag` takes `state`; the word and tone come from `STATUS` in `status.ts`, and a server string goes through `statusOf()` first. `healthOf()` reads a state as health, and `worstHealth()` rolls a set up worst-of: **Unavailable** › **Degraded** › **Unknown** › **Healthy** (`Health`). A transition is not health: a deploying thing reads Unknown until it lands.

---

## 6a. The words and the grid colours

`STATUS` in `status.ts` is the source; a page that needs another status word adds it there, not locally.

- **Units.** **Replica** is one running copy of a service or job, the grid unit everywhere. **Node** is a machine, only for cluster capacity and multi-node jobs. **Container** is a process in a replica, only in terminal and log pickers. **Device** is an enrolled laptop or desktop, only for a private network.
- **Status words.** A collection or filter is **Needs attention**; a failing row says **Not working** with the server's why. Health rolls up worst-of: **Healthy · Degraded · Unavailable · Unknown** (`healthOf`, `worstHealth`; unhealthy reads Unavailable). **Not reporting · <age>**, never "stale". **Queued** with a position, or **Waiting list**. **Waiting for approval**. Violet is only for transitions: Launching, Joining, Moving, Promoting, Deploying, Waking, Pausing, Waiting for DNS, Issuing certificate, Enrolling, Starting, and Queued (it waits for capacity, not for a person, and counts with Starting). **Checking** is running, so it is the running blue. One colour per word: Running is never green, On hold is always amber, a task Ready to start is neutral. **Rejected** is a person; **Refused** is the platform, with its reason. A held release is **Pinned <version>**.
- **Verbs.** **Stop** ends a run and keeps its history; **Cancel** only what has not started; **Pause** is reversible and loses nothing; **Suspend** stops a cluster's or device's billing or access; **Sleep / Wake** is scaled to zero. **Disconnect** a connected cluster; **Delete** a launched one, with a typed confirm (`Dialog kind="confirm" requireText`). **Move everything off**, not drain. **Allow**, never "add rule". **Publish** = CI makes a release; **Promote** = a release moves to a stage; **Deploy** = an environment follows a stage or pins a version.
- **Place words.** **Where** (Soonest · Cheapest · Pick a zone) and **Keep in** (Anywhere · US · EU). Availability: **Now · Try now · From <time> · Waiting list**; cloud on-demand never says Now. **Address**, never hostname or ingress; "domain" only in "Add a domain". **Mesh**, **Previews and workspaces**, **Access** (who can open or change it), **Queue** (compute; "Message queue" for the store).
- **The actor.** Captions: "<Verb> by <agent> for <person> · <when>"; a By column: "<agent> for <person>"; a person alone: "<person>". Display names, never slugs; CI is an agent ("Build CI (evals.yml) for Lee Wong"); a schedule is "Schedule (<name>)". `ActorLine` writes it.
- **Unit-grid colours** (`UnitGrid`, `UnitStrip`). Each unit takes its word's tone from `STATUS` — one colour per word, the same as every other surface. In `STATUS`: healthy and settled (Ready, Serving, Succeeded) is success; running work (Running) is info; in transition is violet; needs attention (Degraded, Not reporting, Idle while held) is warning; failing (Failed, Unavailable, Crash looping) is danger; idle or finished (Done, Stopped, Asleep, Paused) is neutral; no unit is `empty` (dashed) or `other` (hatched). A full-size cell is a tint with a border in its tone; a strip is a solid fill. `--c1…--c6` are for chart series only: mark a canary with a label or an outline on a healthy cell.

---

## 7. The dialog policy

Which container a thing belongs in is decided by what it is, not by how it was
built last time.

- **A dialog is one decision that interrupts nothing.** A confirm, a single-field rename, a secret shown once, a two-field create. If it needs the page behind it, it is not a dialog.
- **Three to six fields, or a picker that wants the list behind it, is a `Drawer`.** A drawer is a drawer: the full height of the viewport, over the app bar and the rail, with the scrim over all of it. The page behind is readable, dimmed and inert, and a click on it closes the panel.
- **Steps, a catalogue or a matrix is a page.** If it has its own back button in your head, it needs one in the router.
- **A menu or a small control surface belonging to a button is a Popover.** It is anchored, it has no scrim, it does not trap Tab, and Escape returns focus to the trigger.
- **A glance beside your work is a Flyout.** Anchored to its trigger and floating over the page: no reflow, no backdrop, no focus trap, not a dialog. Hover intent or keyboard focus previews it, a press pins it, Escape or a press outside closes it. On a phone it is a sheet above the bottom bar.

The three modal containers share one focus contract (`useDialogFocus`): focus moves in on open, Tab cycles inside, Escape closes, and focus returns to the trigger. The command palette is the single argued exception. Escape closes the **innermost** overlay only — a confirm raised from a drawer dismisses the confirm and leaves the drawer.

---

## 7a. How a failure is shown

No failure is silent, and none is said twice: `ErrorState`, `InlineError`
and `useNotice().failure` say it once, in place.

- **A failed action raises a toast**, bottom-right on a desktop (`ToastRegion
  placement`, default) and clear of an open panel (on a phone, at the top over the app bar) —
  message first, identifiers behind **Details**, sticky.
- **A toast floats and wears only that**: raised plane, one border, the `notice` shadow, 8px radius, the flyout's width; state is a dot, never a coloured stripe or sentence; links are right-aligned buttons; in on the enter curve, out one step faster, the stack sliding on the move curve; none under reduced motion.
- **A failed page load is an `ErrorState`** where the content would have been,
  with **Retry** — and **no toast on top of it**.
- **Never a status, a code or a trace id beside the sentence.** They are inside
  Details, with one **Copy details** button for the whole block.
- **Never your own line of red text.** `ErrorState` is the region's surface;
  `InlineError` is the form's. Each says the failure once, where it is.
- **Pass the thrown value, never a string you made from it.**
  `setError(err)`, not `setError(err.message)` — the response carrying the
  trace id is gone by the time anybody wants it.

---

## 8. The layout rules

- **Width follows the task.** A listing, dashboard or detail page fills the content pane; a form or prose page uses page-content-read (48rem, left-aligned, never centred); on mobile both fill the available width. Related task pages share this width, spacing and the existing tokens. Keep related status and actions together. Use extra width for aligned comparisons or an editor when the task benefits from it.
- **One navigation band beside the content, at one width.** Every nav band in the product is --nav-width. A column never changes width when you click a different row in it.
- **A detail beside a list grows with the window.** The list keeps enough to stay scannable; the extra pixels go to the thing you just selected, not to the list you have finished with.
- **Two rows of chrome above the content, not three.** Bands that answer the same question ("which file am I reading") are one band.
- **One primary action per page, in the page heading.** Everything else beside it is secondary. A page with two primaries has none.
- **Choose the layout for the work.** Tables compare aligned data. Jobs and run histories are semantic activity lists with visible status; environments are destinations with a contextual action; delivery shows status and progression. Use the existing palette, 6px row radius and restrained motion, without turning each item into a dashboard card.
- **A row opens a route, not a mode.** Detail is a URL you can send. Back returns to the list it came from. On a list, the section band is beside the content (a named Browse control on a narrow screen); on a detail it folds away and the bar's crumbs (`App / Family / Object`) are the way back — there is no back arrow in a bar.
- **A section is as tall as its content, and a panel no taller than the window.** A short section does not stretch to match its neighbour; a dialog scrolls inside itself rather than taking its own submit button off-screen.
- **One surface, one hairline.** A plane change or a line, never both, and never a grid of dividers that out-contrasts the names it separates.
- **The object is named in the content, at title size.** The 48px app bar (the only bar: crumbs, the object's views as tabs, its actions) is chrome. It is not the document heading, and there is never a second h1. A per-resource app whose bar IS the resource header (a code repository, a Kanban board) is the exception: it still names the object rather than the app, and the views under it head at h2.
- **A header band never scrolls itself.** A row in fixed chrome may scroll sideways and may never draw a scrollbar. overflow-x: auto forces the other axis to auto, so one pixel of vertical overflow becomes a full-height bar inside a 48px header.
- **A row folds by its container, lowest priority first.** Every horizontal row (a toolbar, tabs, crumbs, page actions, filter chips) measures the box it sits in, not the window, and folds into its ⋯ menu the item with the lowest priority, the later of equals first; the primary, the selected tab, the current page and a pressed chip never fold, and a fold reverses only 16 px wider than it happened. A side pane docks from 720 px of container width and below that is a button that opens it in a drawer. The order, the widths and what each row pins: `collapse.ts` and the site's Collapsing page.
- **An empty page offers its action once.** While the page's list is loading or empty, its empty state (`StateMessage kind="empty"`) carries the action and the page heading holds back the same primary; the primary returns with the first row. A failed read keeps the heading's primary beside the ErrorState's Retry.

---

## 8b. The foundations

What the frame owns so that no screen has to. Each is a primitive and a rule (`TASTE.md`, the lint rails); dates come from `formatDate`, `formatDateTime`, `formatTime`, `formatMonth`, `formatRelative` and `NO_DATE`.

- **The app frame owns the landmarks and the focus.** Your app renders one main, with the page gutter, and every screen is a PageShell section inside it with exactly one h1. A skip link is the first Tab stop, focus moves to the page h1 after a navigation the person caused, and the document title is the page, the surface and the product.
- **Navigation is links.** A rail item, a section row and a table name cell are an a href with aria-current, so a page can be opened in a new tab and its link copied. Every rail glyph is unique and its label shows on hover and focus.
- **Error, loading, empty and data are exclusive.** A failed read renders the failure with Retry and nothing else; "there are none" only follows a read that succeeded. A catch never sets a list to an empty array.
- **A panel opens on its first field.** Never on Close, so a typed space cannot dismiss it; Close is the last Tab stop and Escape still closes. A `Drawer` holds at most six controls.
- **A failure is said once, where the person is looking.** A failed action toasts bottom-right on a desktop, left of an open panel; on a phone, at the top over the app bar. A failed load is ErrorState in the region, with Retry, and does not also toast. A form error is InlineError and does not toast. A JavaScript exception is never the sentence.
- **A status is a state, and its word and tone come from one map.** StatusTag takes state, not a tone. Disabled, archived and cancelled are neutral; the tone is what the reader should do. A clean security result requires completed checks; failed or incomplete scanning stays explicit even when no findings were returned.
- **One way to write a date.** formatDate, formatDateTime, formatTime and formatRelative, and formatNumber for a number. A calendar date is written in UTC, so a billing period never starts a day early.
- **One footer, one stepper, one field alignment.** FormActions puts Cancel then the primary, right-aligned and last, on a page and in a panel. Stepper is the one step indicator. A field value is left-aligned.
- **An identifier is never the primary text.** Resolve it to a name. If it must show, it is IdMeta — small, tabular, with Copy — or it is behind Details.
- **Copy is about the reader's object, not our system.** No service codenames, environment variable names, "this deployment" or "unbuilt" in what a person reads. One sentence under a heading; a limitation goes behind a Disclosure.
- **Responsive by contract.** Below md a secondary band is a Browse control, a deep link shows its content, a tab row never shrinks below one tab, header actions fold into a menu and a wide table scrolls inside its frame with a visible rail, a sticky name column and its cut end faded (`data-overflow`), and a menu flips and shifts to stay on screen (`Popover`).
- **Native controls only through the kit.** Select and Checkbox wear the kit; a bare row box carries an aria-label. Somebody else's mark falls back to their initial, never to ours.
- **The task leads and optional detail waits.** Order task detail as outcome, next action, then the work. Keep the outcome and its next action visible; lazily disclose optional diagnostics, never turn errors into empty states, and keep destructive management secondary. SectionDisclosure mounts optional content only while open; required inputs and known failures stay visible. A `Toolbar` keeps occasional actions in its ⋯ menu.

---

## 8a. Charts

Exported from `@iluisa/strata/kit` (and `@iluisa/strata/kit/charts`). Hand-drawn SVG with a
tested scale and tick module (1/2/5 × 10ⁿ, calendar steps in the zone the
caller chooses), no dependency. The caller passes the value formatter; the
chart writes the description from the data.

- **A chart is a figure with a name, a description and a table.** The title names it, a sentence generated from its data describes it, and a table only screen readers reach holds every number. A chart a screen reader cannot read is a picture of data, not data.
- **The plot is one tab stop, and the arrow keys read it.** Left and right move bucket by bucket (up and down in a ranked list), Home and End jump, Escape hides. The focused values are in the tooltip and in one polite live region.
- **Colour comes from the chart palette, and never alone.** One series is the accent, which is neutral ink, never a brand hue. Several take --chart-1 onwards in order; a line also has its own dash and marker, and stacked parts are parted by surface and listed in stack order. Bar textures appear only for prefers-contrast: more, forced colours, or a patterns prop. A limit or a request is --chart-reference, neutral and dashed. A ninth series is not a new hue.
- **The data is the only loud thing.** Hairline gridlines in the edge token, no axis lines, no border inside the chart's frame, axis text in the muted ink at the small step with tabular figures. The unit is in the title or on the axis, never both.
- **Bars start at zero and part with a gap.** Solid fills, 2px radius on the free end only, 1px of surface between stacked parts and 2px between grouped bars. Parts of one quantity stack, and the legend lists them top first; measures in different units sit side by side.
- **There is no pie.** Comparing slices is comparing angles. A share of a whole is a ranked horizontal bar with the share in its label.

---

## 9. Do / don't

Each of these is a recipe the kit replaces. The rule names the lint rail or the
`TASTE.md` entry that catches it.

| Don't | Instead | Rule |
|---|---|---|
| A failure rendered as your own line of red text | ErrorState for a region that failed to load, InlineError where its box will not fit — each says it once, in place | T-18 |
| An icon in a tinted rounded square, or a per-app colour | A monochrome glyph in the muted ink beside the name | T-01, T-15 |
| A table or a list in a box, or a rule under a heading | Rows on the page with hairlines between them; whitespace between sections | T-25 |
| rounded-xl, rounded-2xl or rounded-3xl | rounded-sm / rounded-md / rounded-lg (3 / 6 / 8 px) | T-10 |
| A centred glyph over two grey lines for an empty list | StateMessage kind="empty": one left-aligned sentence and the one action | T-38 |
| A hairline ring around a status tag | StatusTag: a dot and the word, in the tone | T-04 |
| An uppercase, letter-spaced micro-label above everything | `Section`, or nothing | T-06 |
| A card inside a card inside a card | A section is a heading and its content on the canvas; Surface is for a thing with an edge | T-25 |
| A per-app accent used as an action colour | --action for the primary button, --accent for identity | T-01 |
| An arbitrary px type size (text-[13px]) | text-xl / text-base / text-sm / text-xs, by role | T-05 |
| A raw palette class (text-gray-400, bg-surface-800) | The role: ink / ink-muted / ink-faint, canvas / panel / raised, edge / edge-strong | T-01 |
| A hand-rolled fixed inset-0 overlay | Dialog or Drawer, which share one focus contract | T-14 |
| A native `<dialog>` | Dialog | T-14 |
| A chart drawn in the screen that needed it (divs with inline colours, a conic-gradient pie) | TimeSeriesChart or BarChart from the kit | T-14, T-48 |
| A second spelling of the button shape (a radius and a padding and a fill) | Button | T-14 |
| opacity-0 group-hover:opacity-100 written on a button | `<Button reveal>` | T-14 |
| A new StatusBadge / MiniCard / FancySelect in the screen that needed one | The kit, or a new primitive in your own kit folder | T-14 |
| A ring and a border at the same width on the same element | One border | T-13 |
| A second main inside the app's main, and a page with no h1 or two | PageShell, with one PageHeading or an srTitle | T-20 |
| catch(() => setItems([])), and an empty state under an error state | useResource and AsyncRegion, or DataTable error | T-17, T-18 |
| StatusTag tone="danger" around the word Disabled | StatusTag state="disabled" | T-04 |
| date.toLocaleString() in a component | formatDate / formatDateTime / formatRelative / formatNumber | T-19 |
| A primary left of Cancel, or a fourth stepper | FormActions and Stepper | T-34 |
| A native select or checkbox in a screen | Select and Checkbox from the kit | T-23 |

---

## 10. Adding to the kit

The kit is not finished, and it is not meant to be defended. If a screen needs
something the kit cannot express, check it is a primitive and not a screen (a
form shown in a `Dialog` belongs in its own app directory; `Tabs` is a
primitive), then propose it to the kit rather than drawing it locally. Until
it lands, keep the local version in one folder of your own and pass that
folder to the `exclude` of the drift count (`count` in `@iluisa/strata/rails`).
