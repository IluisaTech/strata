# Strata taste rules

The Strata design language as numbered rules, in a form a person or a model can
apply and a lint rule can check. Each rule has an id (`T-xx`), the rule, a wrong
and a right example, its scope, the rule it refines, and how it is enforced.
Generated into `llms-full.txt` and every component card. Ids are stable: a
retired rule is marked **Superseded by T-yy**, never renumbered.

## How to read these rules

1. **The narrower rule wins.** A rule with a **Refines** line narrows the rule
   it names for one kind of surface, and inside its scope it replaces it. Outside its scope, the broad rule stands. Example: T-25 says
   most content sits on the canvas, T-26 boxes a top-level table, and T-27 lets a
   settings page box field groups only when every sibling is boxed.
2. **Enforced by** names the lint rule in `@iluisa/strata/rails/eslint`
   (`strata/<name>`). Its message is `T-xx: <rule>. Use <right pattern>.` A rule
   marked *review* has no static check; a reviewer checks it on the rendered
   screen (T-45).
3. **No invented taste.** Every rule here is one the kit's components already
   follow. If a rule you need is missing, ask; don't extrapolate.
4. **Right examples compile.** Every `Right` example that is code type-checks
   against the package exports.

---

## Colour and tokens

### T-01 Colour is a role
- **Rule:** Every colour is a token named for its role: ink, ink-muted, ink-faint;
  canvas, surface, raised; edge; accent; action; and the tones. A palette step, a
  hex, `rgb()`, or black or white is never used in a component.
- **Wrong:** `<p className="text-gray-500">` · `style={{ color: '#1a2b3c' }}` · `bg-black/30`
- **Right:** `<p className="text-ink-muted">` · `bg-scrim` behind a dialog · `bg-raised` for a floating plane
- **Scope:** all product and site code. The kit and the token files are exempt.
- **Refines:** —
- **Enforced by:** `strata/colour-role`

### T-02 Green means status, and only status
- **Rule:** The accent is neutral: ink on light, silver on dark. Green appears only
  on a status (healthy, success, ok, ready). A button, a link, a heading, a kind
  tag or decoration is never green. Branding greens are neutralised. Category
  colours in charts are allowed (T-48).
- **Wrong:** `<Button tone="success">Deploy</Button>` · `<a className="text-success">Docs</a>` · `text-emerald-600`
- **Right:** `<Button variant="primary">Deploy</Button>` · `<StatusTag state="ready" />`
- **Scope:** every surface.
- **Refines:** T-01.
- **Enforced by:** `strata/green-is-status`

### T-03 Six tones, chosen by meaning
- **Rule:** There are six tones: success, warning, danger, info, neutral and
  violet. Violet is a thing changing place or state (launching, joining,
  deploying, waking, queued). Checking is work in progress, so it takes info.
  Never cycle new hues.
- **Wrong:** a seventh "orange" tone for "degraded" · checking drawn in violet
- **Right:** `statusOf('checking')` gives the info tone · a new state word goes into `status.ts`
- **Scope:** status display.
- **Refines:** T-01.
- **Enforced by:** review (T-04 enforces the map).

### T-04 A status takes its colour from the one map
- **Rule:** States are shown with `StatusTag state="…"`, which reads `STATUS`
  and `statusOf()`. A screen never picks a tone for a state, and never keeps a
  local tone map. A new word goes into `status.ts`, never into a screen.
- **Wrong:** `<StatusTag state="failed" tone="danger" />` · `const TONES = { ok: 'text-success' }`
- **Right:** `<StatusTag state="failed" />`
- **Scope:** anything that shows a state.
- **Refines:** T-03.
- **Enforced by:** `strata/status-by-state`

### T-05 One scale for type and spacing
- **Rule:** Type sizes are chosen by role from the scale: display, lg, sm, small,
  xs and meta. Spacing, radius and leading also come from the scale. Arbitrary
  `text-[13px]`, `p-[7px]` and inline pixel padding are never used. Width and
  height are geometry and are exempt.
- **Wrong:** `className="text-[13px] p-[7px]"` · `style={{ padding: 12 }}`
- **Right:** `className="text-small p-2"`
- **Scope:** all product and site code.
- **Refines:** —
- **Enforced by:** `strata/type-scale`

### T-06 No uppercase micro-labels
- **Rule:** Do not write an uppercase tracking-wide label. A heading uses
  `Section`. A label is sentence case in `text-xs text-ink-muted`. If the label
  carried nothing, delete it.
- **Wrong:** `<p className="text-xs uppercase tracking-wide">Overview</p>`
- **Right:** `<Section title="Overview">…</Section>`
- **Scope:** every surface.
- **Refines:** —
- **Enforced by:** `strata/no-uppercase-label`

### T-10 Radius by kind
- **Rule:** Radius depends on the kind of element:
  - a labelled button and a button or segment group are pills;
  - a bordered glyph button is a circle;
  - a field, a bare glyph button, a row, a menu item and a code block use a 6px base radius;
  - a bordered plane uses an 8px base radius.

  Fields, menu rows and framed surfaces draw continuous (squircle) corners in supporting browsers. Controls use a 15px corner span and panels use 20px. Browsers with circular corners use 9px and 12px respectively.

  The kit draws these. Never set a radius by hand on a kit component.
- **Wrong:** `<Button className="rounded-md">` · a card at 4px
- **Right:** `<Button>` (a pill by default) · `<Surface>` (surface curve)
- **Scope:** every surface.
- **Refines:** T-05.
- **Enforced by:** review (T-15 catches hand-built boxes).

### T-11 One elevation
- **Rule:** Only a floating thing has a shadow: a popover, a menu, a dialog, a
  drawer or a toast, using `shadow-raised` on `bg-raised`. Nothing in the page
  has a shadow.
- **Wrong:** `<div className="shadow-md rounded-lg">`
- **Right:** `<Surface>` (an edge, no shadow) · `<Popover>` (raised)
- **Scope:** every surface.
- **Refines:** —
- **Enforced by:** `strata/one-elevation`

### T-12 No dark: variants
- **Rule:** Every token already carries its dark value, so a component never
  writes `dark:`. The only exception is `dark:prose-invert`.
- **Wrong:** `className="bg-white dark:bg-zinc-900"`
- **Right:** `className="bg-surface"`
- **Scope:** all product and site code.
- **Refines:** T-01.
- **Enforced by:** `strata/no-dark-variant`

### T-13 No hand-rolled focus rings
- **Rule:** Focus is the global outline. Kit components already draw it. A custom
  text control uses `control-focus`.
- **Wrong:** `className="focus-visible:ring-2 focus-visible:ring-accent"`
- **Right:** a kit control, which already has its focus state
- **Scope:** all product and site code.
- **Refines:** —
- **Enforced by:** `strata/no-focus-ring`

## Components

### T-14 Use the kit component when one covers the job
- **Rule:** Never hand-roll markup the kit already covers. Pick from the 58-component
  core first (`llms.txt`); a specialist only when the core has nothing. These raw
  elements have kit components:

  | Raw element | Kit component |
  |---|---|
  | `<button>` | `Button`, `Menu`, `Tabs`, `SegmentedControl` or `Surface onClick` |
  | `<table>` | `DataTable` |
  | `<input>` | `Input`, `TextField`, `Checkbox`, `Radio`, `Switch`, `Slider` or `FileInput` |
  | `<select>` | `Select` |
  | `<textarea>` | `Textarea` |
  | `<details>` | `SectionDisclosure` |
  | `<dialog>` | `Dialog` |
  | `<progress>` | `Progress` |
  | `<img>` | `Image` (T-52) |

  If the kit cannot express what you need, grow the kit. Don't hand-roll it.
- **Wrong:** `<button className="rounded-full bg-action px-3">Save</button>` · `<table>…</table>`
- **Right:** `<Button variant="primary">Save</Button>` · `<DataTable rows={…} columns={…} rowKey={(r) => r.id} />`
- **Scope:** product and site code. The kit is where the raw elements are spelled once.
- **Refines:** —
- **Enforced by:** `strata/use-kit-element`

### T-15 No hand-built chrome
- **Rule:** A bordered box is a `Surface`. A tag or badge is a `StatusTag` (a state)
  or a `TypeTag` (a kind). Never define a local `*Badge`, `*Chip` or `*Pill` that
  draws its own chrome.
- **Wrong:** `<div className="rounded-lg border border-edge bg-surface p-4">` · `function DeployBadge() {…}`
- **Right:** `<Surface title="Usage">…</Surface>` · `<StatusTag state="deploying" />`
- **Scope:** product and site code.
- **Refines:** T-14.
- **Enforced by:** `strata/no-handrolled-chrome`

### T-16 Folded names are deprecated
- **Rule:** The 30 names folded in 0.2.0 still render, but new code uses their
  replacement. `DEPRECATIONS` in `@iluisa/strata/kit` lists every one. Some
  examples:
  - Card, Panel, Well, SectionCard, ClickableCard and ResourceCard become `Surface`;
  - SectionTitle and DetailSection become `Section`;
  - EmptyState, NotAvailable and UnconfiguredState become `StateMessage`;
  - Modal and TypedConfirm become `Dialog`, and SidePanel becomes `Drawer`;
  - MenuButton becomes `Menu`, and PageActions becomes `Toolbar`;
  - AttentionList, CheckList, DiffRows and ReorderList become `List`;
  - Skeleton becomes `state="loading"`.
- **Wrong:** `<Card>…</Card>` · `<EmptyState title="No deploys" />`
- **Right:** `<Surface frame="none">…</Surface>` · `<StateMessage kind="empty" what="No deploys yet." />`
- **Scope:** all new code. Existing code migrates per directory.
- **Refines:** T-14.
- **Enforced by:** `strata/no-folded`

### T-17 One component, all its states
- **Rule:** Every data-bearing component takes `state`, one of `ready`, `loading`,
  `refreshing`, `stale`, `empty`, `error` or `denied`. It can also inherit the
  state from `AsyncRegion`. The component draws that state inside its own frame.
  A page never writes `loading ? <Skeleton/> : <X/>` beside it.
- **Wrong:** `{loading ? <Skeleton rows={3} /> : <DataTable rows={rows} />}`
- **Right:** `<DataTable state={loading ? 'loading' : 'ready'} rows={rows} … />` · `<AsyncRegion resource={q} placeholder={{ items: [] }}>{(d) => …}</AsyncRegion>`
- **Scope:** every data surface.
- **Refines:** —
- **Enforced by:** `strata/state-prop`

### T-18 Errors show the thrown value; no browser dialogs
- **Rule:** Pass the caught value to `ErrorState` / `StateMessage kind="error"`.
  The trace id is on the error. A message literal is never the error. Never call
  `alert()`, `confirm()` or `prompt()`:
  - a confirm is `confirmDialog()`;
  - an acknowledgement is `useNotice()` or a toast.
- **Wrong:** `<ErrorState error="Could not load" />` · `if (window.confirm('Delete?'))`
- **Right:** `<ErrorState error={err} />` · `if (await confirmDialog({ title: 'Delete bucket', tone: 'danger' }))`
- **Scope:** product and site code.
- **Refines:** —
- **Enforced by:** `strata/error-contract`

### T-19 The kit formats dates and numbers
- **Rule:** Format dates, times, numbers, bytes and money through the kit, or
  through a component that formats them (`ActorLine`, `KeyValue`). Never call
  `toLocale*String` directly.
- **Wrong:** `new Date(t).toLocaleDateString()`
- **Right:** `formatRelative(t)` · `<ActorLine when={t} … />`
- **Scope:** product and site code.
- **Refines:** —
- **Enforced by:** `strata/kit-format`

## Pages, layout and navigation

### T-20 One page title, from PageHeading; section headings from Section
- **Rule:** A view has exactly one `h1`, which is `PageHeading` (or `PageShell
  srTitle` when the title is not visible). A titled part of the page is a
  `Section`, which takes its heading level from nesting. Never hand-write
  `<h1>`–`<h4>`.
- **Wrong:** `<h1 className="text-lg">Deploys</h1>` · `<h2>Usage</h2>`
- **Right:** `<PageHeading title="Deploys" />` · `<Section title="Usage">…</Section>`
- **Scope:** product and site code.
- **Refines:** —
- **Enforced by:** `strata/no-raw-heading`

### T-21 The header stack
- **Rule:**
  1. A view has one title.
  2. The breadcrumb or the title names the page, not both. A crumb trail ends on
     the parent.
  3. A tab never re-titles the page with its own `h1`.
  4. Section headings appear only when a page has two or more sections, and never
     repeat the page title.
  5. A panel header carries facts and actions, not the noun again.
- **Wrong:** crumb "Deploys / api" over `<PageHeading title="api" />` · a single section titled with the page name
- **Right:** crumb "Deploys" over `<PageHeading title="api" />`
- **Scope:** every page.
- **Refines:** T-20.
- **Enforced by:** review.

### T-22 Section navigation is SectionBand, never a control
- **Rule:** An app's sections are a `SectionBand`, and each section is a route. A
  `Select`, a `SegmentedControl` or `ToggleChips` is never navigation. A view
  kept only in component state is a bug, because it cannot be linked or reloaded.
- **Wrong:** `<Select onChange={(e) => navigate(`/settings/${e.target.value}`)} />`
- **Right:** `<SectionBand title="Settings" navLabel="Settings sections" basePath="/settings" items={…} onSectionChange={go}>{…}</SectionBand>`
- **Scope:** every app.
- **Refines:** —
- **Enforced by:** `strata/no-control-as-nav`

### T-23 One choice control per job
- **Rule:** Pick the control by the job:

  | Control | Job |
  |---|---|
  | `Tabs` | views of one object, each a route |
  | `SegmentedControl` | two to four lenses of one list or figure |
  | `ToggleChips` | a multi-select filter |
  | `Radio` in a `FormSection` / `OptionCards` | one choice whose facts matter |
  | `Select` | one of many in a form |
  | `Listbox` | options that are more than labels |
  | `SearchSelect` | an entity reference |
  | `SectionBand` | navigation |
- **Wrong:** a SegmentedControl with seven options · a Select for a choice of two whose facts matter
- **Right:** `<SegmentedControl segments={[open, closed, all]} value={view} onChange={setView} />` · `OptionCards` for a GPU size
- **Scope:** every choice.
- **Refines:** T-22.
- **Enforced by:** `strata/choice-control` (segment count); review for the rest.

### T-24 A drilled object drills the band; a tab-view object has tabs under its title
- **Rule:** Pick one of the two object models:
  - **Drilled-sidebar object** (an environment, a run): opening it replaces the
    band's rows with its own sections (`useSectionBandDrill`). It never adds tabs.
  - **Tab-view object** (a product, a connection, a repository): the `h1` is the
    object on every tab, and the tabs sit directly under the `PageHeading`.
- **Wrong:** `useSectionBandDrill(env)` plus `<Tabs items={['Overview', 'Logs']} />`
- **Right:** `useSectionBandDrill({ title: env.name, items: [overview, logs], backLabel: 'Environments', backHref: '/environments', onBack: back, hrefFor: (id) => '/environments/' + env.id + '/' + id, onSelect: go })`
- **Scope:** object detail pages.
- **Refines:** T-23.
- **Enforced by:** `strata/no-tabs-on-drilled`

### T-25 The plane rule: most content sits on the canvas
- **Rule:** Five things may draw a bordered plane:
  - (a) a top-level collection of records (`DataTable`, `List`);
  - (b) an instrument (a `Surface` with status and a readout);
  - (c) a reference page's sections (T-28);
  - (d) a chooser of two to six targets (`Surface onClick`, `OptionCards`);
  - (e) a floating thing.

  Sections, forms, facts, empty states and errors sit on the canvas. A plane
  never holds another plane, except a sunken well.
- **Wrong:** a `Surface` around a `KeyValues` around a `Surface` · a box used only to separate
- **Right:** `<Section title="Details"><KeyValues … /></Section>` on the canvas
- **Scope:** every page.
- **Refines:** —
- **Enforced by:** review (T-15 catches the hand-built box).

### T-26 A top-level table is boxed
- **Rule:** A table at the top level of a page is boxed: border, 8px radius and
  surface fill, scrolling inside the box. Inside a `Surface`, a split, a dialog, a
  drawer, a popover or a menu, it runs to that container's edges. `DataTable` and
  `List` do this for you.
- **Wrong:** a full-bleed top-level table · a boxed table inside a Surface (box in box)
- **Right:** `<DataTable … />` at the top level; the same inside a `Surface` runs flush
- **Scope:** tables and record lists.
- **Refines:** T-25.
- **Enforced by:** review (the kit draws it).

### T-27 Settings groups follow their content
- **Rule:** On a settings page:
  - facts and status sit on the canvas under a heading;
  - a list of records (sessions, tokens) is a bordered list;
  - a group of fields saved together sits on the canvas (a `FormSection`: a
    `fieldset` whose legend names the group), and is boxed only when every
    sibling group on the page is boxed.

  Sibling groups share one treatment. A box is never used only to separate.
- **Wrong:** one field group boxed, its sibling on the canvas
- **Right:** all field groups on the canvas, with the token list as a boxed `List`
- **Scope:** settings and account pages.
- **Refines:** T-25.
- **Enforced by:** review.

### T-28 Reference pages may open with tiles and boxed sections
- **Rule:** A reference page is one a developer studies before choosing, such as
  an AI model or a catalog entry. It may open with a row of `StatTile`s and put
  each section's content, tables included, in one bordered `Surface`. Everywhere
  else, T-25 stands.
- **Wrong:** a stat-tile grid on an ordinary list page
- **Right:** a model page: tiles (context, price, throughput), then boxed sections
- **Scope:** reference pages only.
- **Refines:** T-25.
- **Enforced by:** review.

### T-29 Listings and detail pages fill the width
- **Rule:** A listing or a detail page fills the surface. Only prose and forms cap
  their width, at 48rem, left-aligned (`page-content-read`). Never put a
  `max-w-*` on page content.
- **Wrong:** `<PageShell className="max-w-3xl">` on a table page
- **Right:** the page's default width; `<PageShell className="page-content-read">` for a form
- **Scope:** every page.
- **Refines:** —
- **Enforced by:** review.

### T-30 Status before nouns
- **Rule:** A landing answers "is my stuff up, does anything need me" first. Then
  what is running, recent activity, and up to four primary destinations. The rest
  goes behind an "All resources" disclosure. Before adding a tile, tab or section,
  ask what question it answers on arrival.
- **Wrong:** fifteen equal-weight resource tiles above the fold, with live status underneath
- **Right:** attention list, then running, then recent, then four destinations, then a disclosure
- **Scope:** landings and overviews.
- **Refines:** —
- **Enforced by:** review.

### T-31 Instance first
- **Rule:** In a list of things running somewhere (environments, clusters,
  workloads), a row click opens that instance. The instance view leads with:
  - its status;
  - every unit with its status, restarts and last exit;
  - the action needed ("Needs you").

  The product is a secondary link. Don't add sections the design does not have.
- **Wrong:** the row opens the product page; replicas drawn as unlabelled squares
- **Right:** the row opens the instance: status, a pod table with restarts, "Needs you"
- **Scope:** lists of running things and their detail pages.
- **Refines:** T-30.
- **Enforced by:** review.

### T-32 Every destination in exactly one place
- **Rule:** A destination appears once. A page never repeats its siblings as tabs
  or cards. Labels match page titles. The sidebar has no planned items.
- **Wrong:** "Billing" in the sidebar and again as a card on the Settings page
- **Right:** Billing only in the sidebar, under Settings › Billing
- **Scope:** navigation and landings.
- **Refines:** —
- **Enforced by:** review.

## Copy

### T-07 Sentence case
- **Rule:** Every label, title, header, button and menu item is sentence case.
  Proper nouns and acronyms keep their capitals.
- **Wrong:** `<Button>Create New Bucket</Button>` · `{ header: 'Created At' }`
- **Right:** `<Button>Create bucket</Button>` · `{ header: 'Created' }` · `Open in GitHub` · `API keys`
- **Scope:** all copy.
- **Refines:** —
- **Enforced by:** `strata/sentence-case`; your product's own names keep their
  capitals with `tasteConfig({ properNouns: ['Acme'] })`. A name you list here
  is one the reader knows; never list it as a codename too (T-08). A name you
  list as a codename gets T-08 alone (remove it), never T-07 (lower-case it).

### T-08 No service codenames in labels
- **Rule:** Labels, crumbs and visible text name the reader's object or the page
  ("Apps", "Code", "Resources"). They never use a service codename: the name
  a team calls an internal service by (say *Atlas* or *Nimbus*), which the
  reader does not know.
- **Wrong:** `<NavItem href="/atlas" active={false} onClick={go}>Atlas settings</NavItem>` · "Managed by Nimbus"
- **Right:** `<NavItem href="/environments" active={false} onClick={go}>Environments</NavItem>` · "Code"
- **Scope:** all visible copy.
- **Refines:** —
- **Enforced by:** `strata/no-codename`, once you give it your codenames; with
  none it checks nothing:
  `tasteConfig({ rules: { 'strata/no-codename': ['error', { names: ['Atlas', 'Nimbus'] }] } })`

### T-09 Words your product never uses
- **Rule:** Keep a list of the words your product never uses in anything a
  person reads (a retired term, a word your users find loaded), each with the
  word to use instead, and hold all copy to it.
- **Wrong:** "Add to whitelist" in a product that says "allowlist"
- **Right:** "Add to allowlist"
- **Scope:** all copy, including docs.
- **Refines:** —
- **Enforced by:** `strata/banned-words`, once you give it your words; with
  none it checks nothing:
  `tasteConfig({ rules: { 'strata/banned-words': ['error', { words: [{ word: 'whitelist', use: '"allowlist"' }] }] } })`

### T-33 Fewer descriptors
- **Rule:** A heading names the thing as the product shows it, in one to three
  words. Never coin a name. Inline text is only for a constraint, a consequence
  (cost, irreversible, downtime) or why something is disabled, with at most one
  short line per panel. A concept gets a docs link, not prose.
- **Wrong:** `<Section title="Two things we work out for you" />` · an intro paragraph restating the label
- **Right:** `<Section title="Placement" />` · `description="Deleting removes every object. This cannot be undone."` only where it matters
- **Scope:** all copy.
- **Refines:** —
- **Enforced by:** `strata/fewer-descriptors` (heuristic: description length and sentences, heading words)

### T-34 Buttons name the action; one primary per page
- **Rule:** A button label is the verb and the object ("Create bucket", "Delete 3
  files"). A page has one primary action, in its `PageHeading`. Every other action
  is secondary. A dialog's confirm comes from `Dialog`. In a row of buttons the
  primary is last, at the trailing end: `FormActions`, a dialog's footer and
  `Toolbar` all draw it there.
- **Wrong:** two `variant="primary"` buttons · "OK", "Submit"
- **Right:** `<PageHeading title="Buckets" action={<Button variant="primary">Create bucket</Button>} />`
- **Scope:** every page.
- **Refines:** —
- **Enforced by:** `strata/one-primary` (heuristic: per file)

### T-35 Destructive actions look and confirm alike
- **Rule:** Revoke, Delete and Detach are `variant="danger"`, at the weight of the
  secondary buttons beside them. They confirm through `Dialog kind="confirm"
  tone="danger"` or `confirmDialog()`, whose confirm is the one filled danger
  button: the last step, so it carries the weight the page button does not. An
  irreversible delete of a named thing uses `requireText`. A dialog with fields
  is `Dialog kind="form"`, not a confirm.
- **Wrong:** a muted ghost "Delete" beside outlined buttons · a hand-built confirm `Modal`
- **Right:** `<Button variant="danger">Delete…</Button>` → `confirmDialog({ title: 'Delete bucket logs', tone: 'danger', requireText: 'logs' })`
- **Scope:** destructive actions.
- **Refines:** T-34.
- **Enforced by:** review (T-18 bans the browser confirm).

### T-36 A disabled action says why
- **Rule:** A disabled button carries `disabledReason`. It stays focusable and
  shows the reason on hover and focus. While the action is in flight, use `busy`
  and keep the label.
- **Wrong:** `<Button disabled>Create</Button>`
- **Right:** `<Button variant="primary" disabled disabledReason="Name the environment first">Create</Button>`
- **Scope:** every action.
- **Refines:** T-33 (a disabled reason is allowed inline text).
- **Enforced by:** `strata/disabled-reason` (heuristic)

### T-37 Never ask for a raw id
- **Rule:** Every entity reference (a principal, secret, product, cluster, org or
  resource) is picked with `SearchSelect`, fed by the list or search
  API. Show the mono id as the sublabel, and use `allowCustom` as the escape hatch.
- **Wrong:** `<TextField label="Cluster ID" />`
- **Right:** `<Field label="Cluster"><SearchSelect options={clusters} value={clusterId} onChange={setClusterId} /></Field>`
- **Scope:** forms.
- **Refines:** —
- **Enforced by:** `strata/no-raw-id-input` (heuristic: label words)

### T-38 Empty states teach the next step
- **Rule:** An empty region renders `StateMessage` (or the component's
  `state="empty"`) inside its frame. It says what is missing, why, who can fix it,
  and offers one action. A filtered empty offers "Clear filters". A
  can't-use-this-here state is `kind="denied" | "unconfigured" | "off"`, never a
  `Callout`.
- **Wrong:** a grey "No data" line · a Callout saying "You don't have access"
- **Right:** `<StateMessage kind="empty" what="No deploys yet." action={<Button>Deploy a folder</Button>} />`
- **Scope:** every data surface.
- **Refines:** T-17.
- **Enforced by:** review.

### T-39 The kit draws loading, on the kit clock
- **Rule:** Nothing is shown for the first second of a load. A placeholder, once
  shown, is held for at least 400 ms. After 3 s, progress appears. After 10 s,
  the load moves to the background. A refetch never shows skeletons. Never write a
  hand spinner or `animate-pulse`; use `Progress`, `Button busy` or the
  component's `state`.
- **Wrong:** `<Loader2 className="animate-spin" />` · `<div className="animate-pulse h-4" />`
- **Right:** `<Button busy>Saving</Button>` · `<DataTable state="loading" … />` · `<Progress shape="spinner" />`
- **Scope:** every surface.
- **Refines:** T-17.
- **Enforced by:** `strata/kit-loading`

### T-40 Mark example data once
- **Rule:** Mark example or sample data once per panel with a tag, not in every
  sentence.
- **Wrong:** "Example: …" in every row
- **Right:** one `TypeTag` reading "Example" in the panel header
- **Scope:** demos, samples and seeded data.
- **Refines:** T-33.
- **Enforced by:** review.

## Visual bar

### T-41 Configurators show choices, numbers and a live total
- **Rule:** Choosing a configuration (size, GPUs, plan) uses option cards, sliders
  paired with editable numbers, and a live sticky summary with the cost. Prices
  come only from a real source, never hard-coded. Keep it within the house
  language.
- **Wrong:** a plain form of selects for a GPU size with a hard-coded "$2.10/h"
- **Right:** `OptionCards` for the size, `SliderField` (a slider and an editable number) for the count, a sticky summary reading the price API
- **Scope:** configuration and purchase flows.
- **Refines:** T-23.
- **Enforced by:** review.

### T-42 Aim for the instrument look
- **Rule:** Aim for dense but calm instrument panels: a run header with a status
  pill and elapsed time, fact rows, node grids, a step rail, cost tables, and
  curves with bands and markers. Keep the copy discipline (T-33) and the neutral
  accent (T-02).
- **Wrong:** a wall of equal cards with paragraphs
- **Right:** `PageHeading` with state and elapsed, `KeyValues`, `UnitGrid`, `Stepper`, `LineChart` with markers
- **Scope:** every product surface.
- **Refines:** —
- **Enforced by:** review.

### T-43 Weight follows importance
- **Rule:** Each form's emphasis matches its importance, and one radius system
  holds (T-10). Copy is pitched at the user of that surface: not too technical for
  a consumer screen, and not too vague for an operator screen. Present concepts
  (datasets, files, models), not storage internals (keys, raw types, buckets).
- **Wrong:** a heavy bordered card for an optional setting; raw bucket keys on a data overview
- **Right:** a quiet `Section` for the option; a dataset viewer that names datasets
- **Scope:** every surface.
- **Refines:** —
- **Enforced by:** review.

### T-44 Keep the depth when simplifying
- **Rule:** A simpler design keeps every capability and fact the live surface has.
  Moving something is fine; losing it is not. Before a redesign, render the
  current surface and list its depth.
- **Wrong:** a "cleaner" model picker that drops throughput, price and capabilities
- **Right:** the same facts, reorganised
- **Scope:** redesigns and ports.
- **Refines:** T-33 (fewer words, never fewer facts).
- **Enforced by:** review.

### T-45 Nothing ships unseen
- **Rule:** UI is done only when it has been seen rendered:
  - at every width you support, light and dark, every changed surface;
  - checked against a list (floating boxes, alignment, uneven gaps, wrapping,
    mixed weights, dead space, empty states, chrome height, dark contrast);
  - reviewed by someone who did not build it, plus a task walkthrough for a flow.
- **Wrong:** "tests pass, so ship it"
- **Right:** screenshots of every changed surface, a defect list, and a review report
- **Scope:** every UI change.
- **Refines:** —
- **Enforced by:** review (the eval harness scores the static half).

## Code hygiene that shows on screen

### T-46 Hooks before any early return
- **Rule:** Call every hook unconditionally before any conditional return. If a
  parent already gates rendering, don't add `if (!open) return null` before
  `useState`.
- **Wrong:** `if (!open) return null; const [v, setV] = useState('')`
- **Right:** `const [v, setV] = useState(''); if (!open) return null;`
- **Scope:** all React code.
- **Refines:** —
- **Enforced by:** review. Run `react-hooks/rules-of-hooks` (eslint-plugin-react-hooks) beside the taste rails.

### T-47 Comments inside JSX are `{/* */}`
- **Rule:** A `//` line among JSX children is rendered as page text.
- **Wrong:** a child line reading `// note`
- **Right:** `{/* note */}`
- **Scope:** all TSX.
- **Refines:** —
- **Enforced by:** `strata/jsx-comment-text`

### T-48 Chart series take the fixed palette
- **Rule:** Series colours are `--chart-1…n` in a fixed order, validated for
  colour-blind readers on both surfaces. Never cycle new hues, and never reuse the
  status red or green for a series.
- **Wrong:** `stroke="#22c55e"` for a "requests" line
- **Right:** the chart's default series order
- **Scope:** charts.
- **Refines:** T-01, T-02 (category colours are allowed here).
- **Enforced by:** review (T-01 catches the literal).

### T-49 Every class is a Strata class
- **Rule:** On a project that styles with `@iluisa/strata/styles.css` alone, every
  `className` token is a class the kit's stylesheet defines, a class of your own CSS,
  or one with your project's prefix. Any other utility name draws nothing.
- **Wrong:** `<div className="grid-flow-dense">` with no Tailwind in the build
- **Right:** `<div className="flex min-w-0 items-center gap-2" />` · a class of your own CSS, its values on tokens
- **Scope:** projects without the Tailwind adapter. Off by default: turn it on with
  your own CSS files (`'strata/known-classes': ['error', { css: ['src/app.css'] }]`).
- **Refines:** —
- **Enforced by:** `strata/known-classes` (off unless configured)

### T-50 Markdown renders through the kit
- **Rule:** Every Markdown document is drawn by the kit's `Markdown`
  (`@iluisa/strata/kit/markdown`). It drops raw HTML, keeps only safe links,
  draws pictures through your resolver, and puts the document's headings under
  the page's own. Never import another renderer, never `rehype-raw`, and never
  put rendered Markdown in `dangerouslySetInnerHTML`.
- **Wrong:** `import ReactMarkdown from "react-markdown"` · `<div dangerouslySetInnerHTML={{ __html: marked(note) }} />`
- **Right:** the kit's Markdown from `@iluisa/strata/kit/markdown`, with `resolveImage` for pictures
- **Scope:** product and site code. The kit's own renderer is where the engine is imported once.
- **Refines:** T-14.
- **Enforced by:** `strata/markdown-through-kit`

### T-51 Another app is framed only through AppFrame
- **Rule:** An `<iframe>` is drawn only by `AppFrame`. It is always sandboxed (and
  `allow-same-origin` only for another registrable domain), never allows top
  navigation or modals, sends no referrer, and is named by the app. Its address
  comes whole from the server. Third-party content comes only from the
  frames-only domain (`KitConfig.frames.sandboxDomain`), the product's own
  hosts only with `content="platform"`; unset, nothing is framed.
- **Wrong:** `<iframe src={url} />` · `<iframe sandbox="allow-scripts allow-same-origin" src={preview} />`
- **Right:** `<AppFrame src={panelUrl} title="Acme Tracker" />` · `<AppFrame content="platform" src={ticket} title="Release notes" />`
- **Scope:** product and site code.
- **Refines:** T-14.
- **Enforced by:** `strata/no-raw-iframe`

### T-52 Every picture says what it shows
- **Rule:** A picture is an `Image` with `alt` that says what it shows. An empty
  alt is only for a picture marked `decorative`, and a decorative picture has an
  empty alt. The alt is not a file name and does not start "Image of"; a caption
  adds to it, never repeats it. A picture loads from this app's origin.
- **Wrong:** `<Image src="/a.png" />` · `<Image src="/a.png" alt="" />` · `alt="deploy-page.png"` · `<Image src="https://cdn.example.org/a.png" alt="Chart" />`
- **Right:** `<Image src="/media/shots/42" alt="Deploy page with two failed checks" width={1280} height={800} />` · `<Image src="/media/rule.png" alt="" decorative ratio="1:1" />`
- **Scope:** product and site code.
- **Refines:** T-14 (a raw `<img>` is reported there).
- **Enforced by:** `strata/image-alt`, and `strata/image-alt-wording` (heuristic: file names, "Image of", a caption that repeats the alt)
