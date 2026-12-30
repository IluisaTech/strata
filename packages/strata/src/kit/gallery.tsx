/**
 * The registry the design gallery renders — and the single copy of the rules.
 *
 * The gallery renders **this**, and `kit/README.md` is written from the same
 * sentences — a test fails if a rule here is not in the README, so the page
 * and the prose cannot disagree. That is the whole
 * reason the rules are data rather than three copies of English.
 *
 * It is `.tsx` for one reason: a registry of *every component in every
 * variant and state* is a list of elements, and an element is JSX. The prose, the tokens and the rules in
 * this file contain no markup and could live in a `.ts`; splitting them into
 * two files to satisfy an extension would put the rules one import away from
 * the thing that has to agree with them.
 */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { CHART_STORY_ENTRIES } from './charts/charts.gallery';
import { ENV_ENTRIES } from './env.gallery';
import {
  Bot, Copy, Download, Filter, GitBranch, Plus, RefreshCw, Search, Trash2,
} from 'lucide-react';
import {
  AddCard, BRANDS, BrandMark, Button, Callout, NotAvailable, Card, Checkbox, ClickableCard, DataTable, DetailGrid,
  DetailGridFull, EmptyState, Field, FileInput, Input, KeyValue, KeyValues, LinkButton, Listbox,
  MenuButton, MenuItem, MenuSeparator, Sheet, NavItem, PageHeading, Pager, Popover, Radio, SearchSelect, SplitPane,
  Mark, SectionTitle, SegmentedControl, Select, Skeleton, StatTile, StatusTag, StatusDot, Switch,
  PageShell, AsyncRegion, FormActions, Stepper, PageActions, IdMeta, Disclosure, SectionDisclosure,
  type StatusState,
  TabPanel, Tabs, Textarea, TextField, TransferProgress, TypeTag, type Tone,
  BarChart, Sparkline, TimeSeriesChart, type ChartSeries, ResourceCard, Tooltip, StatusBar, Meter,
  SectionCard, ChartCard, UptimeBar, ProviderMark, SliderField, OptionCards, ConfigSummary,
  Panel, Well, RunHeader, UnitGrid, CheckList, OfferList, ToggleChips, formatMoneyRange, type Unit,
} from './index';

// ---------------------------------------------------------------------------
// The rules. One copy, rendered by the gallery and written into both documents.
// ---------------------------------------------------------------------------

export interface Rule { id: string; title: string; body: string }

/** The look: an instrument, not a brochure. */
export const LOOK_RULES: Rule[] = [
  { id: 'facts', title: 'Numbers in tabular figures; mono is code', body: 'Everything is set in the reader\'s system face (San Francisco, then Inter, Segoe UI, Roboto), and every number, date, duration, size, version, id and hash uses tabular figures (text-meta, tabular-nums), so a column of numbers lines up. A percentage has no space before the sign ("0.10%", "41%"), the standard English form; chart ticks follow it. JetBrains Mono is for code only: a code block, a log, a command, an editor, a copyable command or URL. The package ships no font files: load Inter and JetBrains Mono yourself (self-hosted @font-face, or the @fontsource packages), or the stack falls through to the system face and the platform monospace.' },
  { id: 'rules', title: 'One separator system', body: 'Content sits on the page, with hairlines between comparison rows and under table headers. No rule under a page or section heading, never two rules touching, and an empty state is never fenced. Whitespace separates sections. A subtle background plane may group a latest result or deployment destination, with an 8px radius and no shadow; avoid generic metric-card grids. Exception: reference pages a reader studies before choosing, such as a product\'s spec page or a catalog entry, may open with a row of stat tiles and put each section\'s content, tables included, in one bordered section card, to match the density of the reference pages they are compared against. Shadows belong only to floating popovers, flyouts, panels, dialogs and toasts.' },
  { id: 'square', title: 'One radius per kind of thing', body: 'Three radii, chosen by what the thing is, never by taste: 3px (rounded-sm) for a tag, a chip, a checkbox, a kbd or inline code; 6px (rounded-md, and bare rounded) for a field — an input, a select, a combobox — and for a bare glyph button, a row, a menu item or a code block; 8px (rounded-lg) for a card, a panel, a task group, a popover, a flyout, a dialog or a toast. Tables, ordinary sections and the page stay flat. rounded-full is an action: a labelled button and a button group are pills, a bordered glyph button is a circle; and a dot, an avatar, a count, a switch or a slider thumb. Never a field, a tab, a status or a tag.' },
  { id: 'colour', title: 'Colour means state or selection', body: 'Ink for data; a neutral accent — ink in light, silver in dark, no hue — for links, focus and selection; the six tones for state; and the action fill for the one primary. Green is a state (success), never a brand colour, a decoration or a running indicator that is not a status. A link is a faint slate-indigo (--link), the one hue the chrome keeps, underlined on hover and focus. There are no per-app colours and no tinted icon squares; an app glyph is monochrome, and hues survive only in charts.' },
  { id: 'focus', title: 'One focus frame', body: 'A text control, a select and a picker show focus on their own edge: the border turns to the accent with a 3px --focus-halo around it, and an invalid one turns to danger. There is no second outline outside the border. Everything else takes the 2px accent outline.' },
  { id: 'weight', title: 'A form reads in four weights', body: 'A page title (18px, semibold — the same step as an overlay title); a section legend (FormSection, 14px semibold ink); a field label (13px medium ink); help (12px, faint). A label is never muted grey, and an optional section\'s disclosure is semibold ink with only its chevron muted. A destructive action is outlined and kept apart from the primary — FormActions destructive, at the far left — never in the primary slot.' },
  { id: 'register', title: 'Write for the person doing the task', body: 'Too technical is a codename, a Kubernetes reason, a field or parameter name or "backend"; too vague is "Unknown error" or "Something went wrong". Say what happened to their thing and what to do next, in one sentence. An id goes in IdMeta and raw detail behind Details, never in the sentence.' },
  { id: 'state', title: 'The task and its state come first', body: 'A surface opens on the work or result and its next action, with relevant attention visible. Optional operational detail follows on demand. An empty state says what will appear and offers the one action, left-aligned where the first row would be. An empty state is never fenced (no dashed or solid box, no tinted plane), its one action sits at the left with the sentence — never pushed to the right edge, never repeated beside a second copy of itself. A page title has a status line, not an explainer paragraph — that sits behind the question mark. A heading never ends in a phrase like "· 3 items"; where a count helps, `Section count` shows the bare number; on a phone a heading\'s occasional actions (`PageHeading secondary`) fold into ⋯ beside the primary.' },
];

/** The dialog policy, also in the doc comment of the folded `Modal`. */
export const DIALOG_POLICY: Rule[] = [
  { id: 'dialog', title: 'A dialog is one decision that interrupts nothing', body: 'A confirm, a single-field rename, a secret shown once, a two-field create. If it needs the page behind it, it is not a dialog.' },
  { id: 'panel', title: 'Three to six fields, or a picker that wants the list behind it, is a `Drawer`', body: 'A drawer is a drawer: the full height of the viewport, over the app bar and the rail, with the scrim over all of it. The page behind is readable, dimmed and inert, and a click on it closes the panel.' },
  { id: 'page', title: 'Steps, a catalogue or a matrix is a page', body: 'If it has its own back button in your head, it needs one in the router.' },
  { id: 'popover', title: 'A menu or a small control surface belonging to a button is a Popover', body: 'It is anchored, it has no scrim, it does not trap Tab, and Escape returns focus to the trigger.' },
  { id: 'flyout', title: 'A glance beside your work is a Flyout', body: 'Anchored to its trigger and floating over the page: no reflow, no backdrop, no focus trap, not a dialog. Hover intent or keyboard focus previews it, a press pins it, Escape or a press outside closes it. On a phone it is a sheet above the bottom bar.' },
];

/** The layout rules. */
export const LAYOUT_RULES: Rule[] = [
  { id: 'width', title: 'Width follows the task', body: 'A listing, dashboard or detail page fills the content pane; a form or prose page uses page-content-read (48rem, left-aligned, never centred); on mobile both fill the available width. Related task pages share this width, spacing and the existing tokens. Keep related status and actions together. Use extra width for aligned comparisons or an editor when the task benefits from it.' },
  { id: 'nav-band', title: 'One navigation band beside the content, at one width', body: 'Every nav band in the product is --nav-width. A column never changes width when you click a different row in it.' },
  { id: 'detail-grows', title: 'A detail beside a list grows with the window', body: 'The list keeps enough to stay scannable; the extra pixels go to the thing you just selected, not to the list you have finished with.' },
  { id: 'two-chrome-rows', title: 'Two rows of chrome above the content, not three', body: 'Bands that answer the same question ("which file am I reading") are one band.' },
  { id: 'one-primary', title: 'One primary action per page, in the page heading', body: 'Everything else beside it is secondary. A page with two primaries has none.' },
  { id: 'layout-for-work', title: 'Choose the layout for the work', body: 'Tables compare aligned data. Jobs and run histories are semantic activity lists with visible status; environments are destinations with a contextual action; delivery shows status and progression. Use the existing palette, 6px row radius and restrained motion, without turning each item into a dashboard card.' },
  { id: 'row-opens-route', title: 'A row opens a route, not a mode', body: 'Detail is a URL you can send. Back returns to the list it came from. On a list, the section band is beside the content (a named Browse control on a narrow screen); on a detail it folds away and the bar\'s crumbs (`App / Family / Object`) are the way back — there is no back arrow in a bar.' },
  { id: 'as-tall-as-content', title: 'A section is as tall as its content, and a panel no taller than the window', body: 'A short section does not stretch to match its neighbour; a dialog scrolls inside itself rather than taking its own submit button off-screen.' },
  { id: 'one-hairline', title: 'One surface, one hairline', body: 'A plane change or a line, never both, and never a grid of dividers that out-contrasts the names it separates.' },
  { id: 'name-in-content', title: 'The object is named in the content, at title size', body: 'The 48px app bar (the only bar: crumbs, the object\'s views as tabs, its actions) is chrome. It is not the document heading, and there is never a second h1. A per-resource app whose bar IS the resource header (a code repository, a Kanban board) is the exception: it still names the object rather than the app, and the views under it head at h2.' },
  { id: 'band-never-scrolls', title: 'A header band never scrolls itself', body: 'A row in fixed chrome may scroll sideways and may never draw a scrollbar. overflow-x: auto forces the other axis to auto, so one pixel of vertical overflow becomes a full-height bar inside a 48px header.' },
  { id: 'collapse', title: 'A row folds by its container, lowest priority first', body: 'Every horizontal row (a toolbar, tabs, crumbs, page actions, filter chips) measures the box it sits in, not the window, and folds into its ⋯ menu the item with the lowest priority, the later of equals first; the primary, the selected tab, the current page and a pressed chip never fold, and a fold reverses only 16 px wider than it happened. A side pane docks from 720 px of container width and below that is a button that opens it in a drawer.' },
  { id: 'empty-offers-once', title: 'An empty page offers its action once', body: 'While the page\'s list is loading or empty, its empty state (`StateMessage kind="empty"`) carries the action and the page heading holds back the same primary; the primary returns with the first row. A failed read keeps the heading\'s primary beside the ErrorState\'s Retry.' },
];

/** The brand. One rule, and it is the one that gets broken. */
export const BRAND_RULES: Rule[] = [
  { id: 'mark', title: 'The mark takes the ink of the surface it sits on', body: 'It is never tinted with the accent or a tone. It is the same artwork everywhere the brand appears, and the way that stops being true is by somebody redrawing it slightly.' },
  { id: 'wordmark', title: 'The word is beside the mark, as text', body: 'The mark is aria-hidden everywhere it appears, because the name is already there for a screen reader to read. A glyph that announces the brand a second time is noise.' },
  { id: 'brandmark', title: 'Somebody else’s mark is their artwork, unmodified', body: 'BrandMark draws a vendor’s own published SVG in currentColor, at 24px or less, beside that vendor’s name as text. A redrawn trademark is a wrong trademark, so a brand whose mark could not be sourced gets a glyph about the mechanism instead of a likeness.' },
];

/** The status vocabulary. */
export const STATUS_RULES: Rule[] = [
  { id: 'five', title: 'Six tones, and only six', body: 'success, warning, danger, info, neutral, and violet for a thing in transition — deploying, starting, joining, checking, provisioning, promoting, waking. accent is not a state, and there is no separate muted tone: neutral is the grey.' },
  { id: 'dot', title: 'A status is a dot and a word', body: 'Never a filled pill, never a ring, never uppercase. The dot carries the state at a glance; the word carries it exactly. There is no exception: a run\'s header (RunHeader) draws its state with `StatusTag` too. **One colour per state word** — `STATUS` is the one map, and StatusTag, StatusBar, UnitGrid, UnitStrip and the run header all read it, so "Running" is the same colour on the header, the lens, the legend and the grid. A spinning state keeps its dot at full strength with a pulsing halo behind it; a dot is never washed out by opacity.' },
  { id: 'type', title: 'What a thing is, is not what state it is in', body: 'TypeTag is for a type, a protocol, a role. StatusTag is for a state. A screen that uses one for the other has two vocabularies.' },
];

/** The button vocabulary. */
export const BUTTON_RULES: Rule[] = [
  { id: 'primary', title: 'Primary is the one action on the page', body: 'It is ink, not the accent: the accent is the product identity (links, focus, selection) and an action is not an identity.' },
  { id: 'secondary', title: 'Secondary is everything else you can do here', body: 'A panel fill and one border. It is the default, because most buttons are not the point of the page.' },
  { id: 'ghost', title: 'Ghost is an action that belongs to the thing beside it', body: 'A toolbar glyph, a row affordance, a crumb. No fill until you point at it.' },
  { id: 'danger', title: 'Danger is outlined, and a filled tone is for a confirm', body: '`variant="danger"` is the right default: the secondary button\'s panel fill and strong border with danger-coloured words, at the same weight as its neighbours (not a faded tint, not a red fill), tinting red only on hover. tone="danger" fills it, and that is for the dialog where you are asked to be sure. An accent text action ("Use a repository instead") is a link, not a pill: no fill at rest or on hover, underlined on hover.' },
  { id: 'icon', title: 'An icon button is square, and it carries its own name', body: 'size="icon" (32px) and size="icon-sm" (28px) match the two button heights. TypeScript refuses either without an aria-label.' },
  { id: 'pill', title: 'A button is a pill; a field is not', body: 'Every labelled button is rounded-full, as the public site draws them, and a segmented or button group is one pill holding its segments, never pills butted together. A bordered or filled glyph button is a circle; a bare ghost glyph in a row, a toolbar or a menu keeps 6px. Inputs, selects and comboboxes stay 6px: a pill is something you press, never something you type into.' },
  { id: 'tone', title: 'A tone is not an action fill', body: 'On a solid button, tone="danger" fills it red for a destructive confirm; every other tone is the action fill. Colour is spent on state, and an action is not a state.' },
  { id: 'reveal', title: 'reveal is the only way to hide an affordance until hover', body: 'It carries focus-visible and group-focus-within too. A hand-written reveal forgets the focus half, and the control is then reachable by keyboard and invisible while focused.' },
  { id: 'disabled', title: 'A disabled primary says why', body: 'disabledReason keeps the button in the tab order, swallows the press and shows the reason on hover and focus; FormActions note puts the same words beside it. The primary keeps its fill and shape at 0.45 opacity, never grey, so the page still shows its one primary, just unavailable: no hover, a not-allowed cursor, the reason beside it (as in Material 3, Apple HIG and Primer). A filled confirm (`tone`) dims the same way.' },
  { id: 'pressed', title: 'A toggle says so', body: 'pressed sets aria-pressed and draws the selection tint together, so the state reaches the accessibility tree and the screen at once. A selected segment is filled with ink, the primary\'s colour, on the group\'s canvas well.' },
];

/** The chart rules. */
export const CHART_RULES: Rule[] = [
  { id: 'figure', title: 'A chart is a figure with a name, a description and a table', body: 'The title names it, a sentence generated from its data describes it, and a table only screen readers reach holds every number. A chart a screen reader cannot read is a picture of data, not data.' },
  { id: 'keys', title: 'The plot is one tab stop, and the arrow keys read it', body: 'Left and right move bucket by bucket (up and down in a ranked list), Home and End jump, Escape hides. The focused values are in the tooltip and in one polite live region.' },
  { id: 'colour', title: 'Colour comes from the chart palette, and never alone', body: 'One series is the accent, which is neutral ink, never a brand hue. Several take --chart-1 onwards in order; a line also has its own dash and marker, and stacked parts are parted by surface and listed in stack order. Bar textures appear only for prefers-contrast: more, forced colours, or a patterns prop. A limit or a request is --chart-reference, neutral and dashed. A ninth series is not a new hue.' },
  { id: 'quiet', title: 'The data is the only loud thing', body: 'Hairline gridlines in the edge token, no axis lines, no border inside the chart\'s frame, axis text in the muted ink at the small step with tabular figures. The unit is in the title or on the axis, never both.' },
  { id: 'bars', title: 'Bars start at zero and part with a gap', body: 'Solid fills, 2px radius on the free end only, 1px of surface between stacked parts and 2px between grouped bars. Parts of one quantity stack, and the legend lists them top first; measures in different units sit side by side.' },
  { id: 'pie', title: 'There is no pie', body: 'Comparing slices is comparing angles. A share of a whole is a ranked horizontal bar with the share in its label.' },
];

/** The foundations: what the frame owns, so no screen has to. */
export const FOUNDATION_RULES: Rule[] = [
  { id: 'A1', title: 'The app frame owns the landmarks and the focus', body: 'Your app renders one main, with the page gutter, and every screen is a PageShell section inside it with exactly one h1. A skip link is the first Tab stop, focus moves to the page h1 after a navigation the person caused, and the document title is the page, the surface and the product.' },
  { id: 'A2', title: 'Navigation is links', body: 'A rail item, a section row and a table name cell are an a href with aria-current, so a page can be opened in a new tab and its link copied. Every rail glyph is unique and its label shows on hover and focus.' },
  { id: 'A3', title: 'Error, loading, empty and data are exclusive', body: 'A failed read renders the failure with Retry and nothing else; "there are none" only follows a read that succeeded. A catch never sets a list to an empty array.' },
  { id: 'A4', title: 'A panel opens on its first field', body: 'Never on Close, so a typed space cannot dismiss it; Close is the last Tab stop and Escape still closes. A `Drawer` holds at most six controls.' },
  { id: 'A5', title: 'A failure is said once, where the person is looking', body: 'A failed action toasts bottom-right on a desktop, left of an open panel; on a phone, at the top over the app bar. A failed load is ErrorState in the region, with Retry, and does not also toast. A form error is InlineError and does not toast. A JavaScript exception is never the sentence.' },
  { id: 'A6', title: 'A status is a state, and its word and tone come from one map', body: 'StatusTag takes state, not a tone. Disabled, archived and cancelled are neutral; the tone is what the reader should do. A clean security result requires completed checks; failed or incomplete scanning stays explicit even when no findings were returned.' },
  { id: 'A7', title: 'One way to write a date', body: 'formatDate, formatDateTime, formatTime and formatRelative, and formatNumber for a number. A calendar date is written in UTC, so a billing period never starts a day early.' },
  { id: 'A8', title: 'One footer, one stepper, one field alignment', body: 'FormActions puts Cancel then the primary, right-aligned and last, on a page and in a panel. Stepper is the one step indicator. A field value is left-aligned.' },
  { id: 'A9', title: 'An identifier is never the primary text', body: 'Resolve it to a name. If it must show, it is IdMeta — small, tabular, with Copy — or it is behind Details.' },
  { id: 'A10', title: 'Copy is about the reader\'s object, not our system', body: 'No service codenames, environment variable names, "this deployment" or "unbuilt" in what a person reads. One sentence under a heading; a limitation goes behind a Disclosure.' },
  { id: 'A11', title: 'Responsive by contract', body: 'Below md a secondary band is a Browse control, a deep link shows its content, a tab row never shrinks below one tab, header actions fold into a menu and a wide table scrolls inside its frame with a visible rail, a sticky name column and its cut end faded (`data-overflow`), and a menu flips and shifts to stay on screen (`Popover`).' },
  { id: 'A12', title: 'Native controls only through the kit', body: 'Select and Checkbox wear the kit; a bare row box carries an aria-label. Somebody else\'s mark falls back to their initial, never to ours.' },
  { id: 'A13', title: 'The task leads and optional detail waits', body: 'Order task detail as outcome, next action, then the work. Keep the outcome and its next action visible; lazily disclose optional diagnostics, never turn errors into empty states, and keep destructive management secondary. SectionDisclosure mounts optional content only while open; required inputs and known failures stay visible. A `Toolbar` keeps occasional actions in its ⋯ menu.' },
];

/** The recipes the kit replaces, and the `TASTE.md` rule that catches each (`guard`). */
export interface DoDont { dont: string; instead: string; guard: string }
export const DO_DONT: DoDont[] = [
  { dont: 'A failure rendered as your own line of red text', instead: 'ErrorState for a region that failed to load, InlineError where its box will not fit — each says it once, in place', guard: 'T-18' },
  { dont: 'An icon in a tinted rounded square, or a per-app colour', instead: 'A monochrome glyph in the muted ink beside the name', guard: 'T-01, T-15' },
  { dont: 'A table or a list in a box, or a rule under a heading', instead: 'Rows on the page with hairlines between them; whitespace between sections', guard: 'T-25' },
  { dont: 'rounded-xl, rounded-2xl or rounded-3xl', instead: 'rounded-sm / rounded-md / rounded-lg (3 / 6 / 8 px)', guard: 'T-10' },
  { dont: 'A centred glyph over two grey lines for an empty list', instead: 'StateMessage kind="empty": one left-aligned sentence and the one action', guard: 'T-38' },
  { dont: 'A hairline ring around a status tag', instead: 'StatusTag: a dot and the word, in the tone', guard: 'T-04' },
  { dont: 'An uppercase, letter-spaced micro-label above everything', instead: 'Section, or nothing', guard: 'T-06' },
  { dont: 'A card inside a card inside a card', instead: 'A section is a heading and its content on the canvas; Surface is for a thing with an edge', guard: 'T-25' },
  { dont: 'A per-app accent used as an action colour', instead: '--action for the primary button, --accent for identity', guard: 'T-01' },
  // The one place allowed to spell a retired recipe, because naming what is
  // forbidden is the whole job of this row.
  // eslint-disable-next-line no-restricted-syntax
  { dont: 'An arbitrary px type size (text-[13px])', instead: 'text-xl / text-base / text-sm / text-xs, by role', guard: 'T-05' },
  { dont: 'A raw palette class (text-gray-400, bg-surface-800)', instead: 'The role: ink / ink-muted / ink-faint, canvas / panel / raised, edge / edge-strong', guard: 'T-01' },
  { dont: 'A hand-rolled fixed inset-0 overlay', instead: 'Dialog or Drawer, which share one focus contract', guard: 'T-14' },
  { dont: 'A native <dialog>', instead: 'Dialog', guard: 'T-14' },
  { dont: 'A chart drawn in the screen that needed it (divs with inline colours, a conic-gradient pie)', instead: 'TimeSeriesChart or BarChart from the kit', guard: 'T-14, T-48' },
  { dont: 'A second spelling of the button shape (a radius and a padding and a fill)', instead: 'Button', guard: 'T-14' },
  { dont: 'opacity-0 group-hover:opacity-100 written on a button', instead: '<Button reveal>', guard: 'T-14' },
  { dont: 'A new StatusBadge / MiniCard / FancySelect in the screen that needed one', instead: 'The kit, or a new primitive in your own kit folder', guard: 'T-14' },
  { dont: 'A ring and a border at the same width on the same element', instead: 'One border', guard: 'T-13' },
  { dont: 'A second main inside the app\'s main, and a page with no h1 or two', instead: 'PageShell, with one PageHeading or an srTitle', guard: 'T-20' },
  { dont: 'catch(() => setItems([])), and an empty state under an error state', instead: 'useResource and AsyncRegion, or DataTable error', guard: 'T-17, T-18' },
  { dont: 'StatusTag tone="danger" around the word Disabled', instead: 'StatusTag state="disabled"', guard: 'T-04' },
  { dont: 'date.toLocaleString() in a component', instead: 'formatDate / formatDateTime / formatRelative / formatNumber', guard: 'T-19' },
  { dont: 'A primary left of Cancel, or a fourth stepper', instead: 'FormActions and Stepper', guard: 'T-34' },
  { dont: 'A native select or checkbox in a screen', instead: 'Select and Checkbox from the kit', guard: 'T-23' },
];

// ---------------------------------------------------------------------------
// The tokens, as roles.
// ---------------------------------------------------------------------------

/**
 * `min` is the contrast the pair must clear: 4.5:1 for text (the default), 3:1
 * for a mark that is not text — a chart line or bar (WCAG 1.4.11).
 */
export interface TokenSpec { name: string; role: string; on?: string; min?: number }
export interface TokenGroup { title: string; blurb: string; tokens: TokenSpec[] }

export const TOKEN_GROUPS: TokenGroup[] = [
  {
    title: 'Surfaces',
    blurb: 'Paper and a frame. The page is the canvas and content sits on it; the rail, the app bar and the section nav are the frame around it. A surface is an input or something that floats.',
    tokens: [
      { name: '--bg-canvas', role: 'The page: paper' },
      { name: '--bg-frame', role: 'The rail, the app bar, the section nav' },
      { name: '--bg-sunken', role: 'A table header band, a row hover, inline code' },
      { name: '--bg-surface', role: 'An input, a control' },
      { name: '--bg-raised', role: 'A popover, a flyout, a dialog — the only plane with a shadow' },
      { name: '--scrim', role: 'The veil behind a dialog or a drawer' },
    ],
  },
  {
    title: 'Edges',
    blurb: 'Two. A hairline, and the one you can see without looking for it.',
    tokens: [
      { name: '--border-subtle', role: 'A row hairline; the edge of a floating thing' },
      { name: '--border-strong', role: 'A table header rule, a section rule, a form control' },
    ],
  },
  {
    title: 'Ink',
    blurb: 'Three ranks, and all three pass AA on every surface and tint the kit can put them on.',
    tokens: [
      { name: '--fg', role: 'The data', on: '--bg-canvas' },
      { name: '--fg-muted', role: 'The sentence about the data', on: '--bg-canvas' },
      { name: '--fg-faint', role: 'Metadata: an id, a count, a timestamp', on: '--bg-canvas' },
    ],
  },
  {
    title: 'Identity and action',
    blurb: 'Two neutrals that are deliberately not the same one. The accent marks links, focus and selection — ink in light, silver in dark, no hue; the action is what you press.',
    tokens: [
      { name: '--accent', role: 'Links, focus rings, the selected row', on: '--bg-canvas' },
      { name: '--accent-weak', role: 'The selection tint' },
      { name: '--focus-halo', role: 'The halo around a focused control, outside its accent border' },
      { name: '--action', role: 'The primary button fill' },
      { name: '--action-fg', role: 'Text on the primary button', on: '--action' },
    ],
  },
  {
    title: 'Tones',
    blurb: 'Six states. Each has a foreground, a tint its foreground passes AA on, and the hairline of a tinted block.',
    tokens: [
      { name: '--tone-success-fg', role: 'It worked, it is healthy, it is on', on: '--tone-success-bg' },
      { name: '--tone-warning-fg', role: 'It needs attention but nothing is broken', on: '--tone-warning-bg' },
      { name: '--tone-danger-fg', role: 'It failed, or it is about to be destroyed', on: '--tone-danger-bg' },
      { name: '--tone-info-fg', role: 'A fact you should know', on: '--tone-info-bg' },
      { name: '--tone-neutral-fg', role: 'No state at all', on: '--tone-neutral-bg' },
      { name: '--tone-violet-fg', role: 'On its way: joining, checking, provisioning', on: '--tone-violet-bg' },
    ],
  },
  {
    title: 'Charts',
    blurb: 'Eight categorical slots in a fixed order, each at least 3:1 on every chart surface and apart from its neighbours for a colour-blind reader. One series is the accent, so a single series reads as ink, not as a brand colour.',
    tokens: [
      { name: '--chart-1', role: 'The first series', on: '--bg-surface', min: 3 },
      { name: '--chart-2', role: 'The second series', on: '--bg-surface', min: 3 },
      { name: '--chart-3', role: 'The third series', on: '--bg-surface', min: 3 },
      { name: '--chart-4', role: 'The fourth series', on: '--bg-surface', min: 3 },
      { name: '--chart-5', role: 'The fifth series', on: '--bg-surface', min: 3 },
      { name: '--chart-6', role: 'The sixth series', on: '--bg-surface', min: 3 },
      { name: '--chart-7', role: 'The seventh series', on: '--bg-surface', min: 3 },
      { name: '--chart-8', role: 'The eighth series', on: '--bg-surface', min: 3 },
      { name: '--chart-reference', role: 'A limit, a request, a threshold', on: '--bg-surface', min: 3 },
    ],
  },
  {
    title: 'The terminal surface',
    blurb: 'A block that is dark in both themes, because a terminal is a terminal. Its foregrounds do not follow the theme either.',
    tokens: [
      { name: '--fg-console', role: 'Log output', on: '--bg-console' },
      { name: '--fg-console-dim', role: 'A timestamp in the gutter', on: '--bg-console' },
      { name: '--fg-console-faint', role: 'A line number', on: '--bg-console' },
    ],
  },
];

export interface ScaleStep { cls: string; role: string; spec: string }
export const TYPE_SCALE: ScaleStep[] = [
  { cls: 'text-display font-semibold', role: 'Display — the sign-in screen, Home\'s greeting', spec: '28 / 34, 600' },
  { cls: 'text-lg font-semibold', role: 'Title — a page h1', spec: '18 / 26, 600' },
  { cls: 'text-lg font-semibold', role: 'Overlay — a dialog or drawer title', spec: '18 / 26, 600' },
  { cls: 'text-sm font-semibold', role: 'Section — a section heading', spec: '14 / 20, 600' },
  { cls: 'text-sm font-semibold', role: 'Legend — a group of fields in a form', spec: '14 / 20, 600' },
  { cls: 'text-sm', role: 'Body — a cell, prose, an input', spec: '14 / 20' },
  { cls: 'text-small text-ink-muted', role: 'Small — a description, a menu item, a second line', spec: '13 / 18' },
  { cls: 'text-small font-medium', role: 'Field label — the name of an input, in ink', spec: '13 / 18, 500' },
  { cls: 'text-xs font-medium text-ink-muted', role: 'Label — a table header, a group', spec: '12 / 16, 500' },
  { cls: 'text-meta text-ink-muted', role: 'Meta — 2026-10-03 14:05 · 4 minutes ago · 1,284 · v0.1.220 · 7f3a9c2', spec: '12 / 16, tabular figures' },
  { cls: 'font-mono text-xs', role: 'Code — inline code, an id, a command, a log line', spec: '12 / 16, mono' },
];

export const SPACING_STEPS = [
  { name: '--space-section', value: '2rem', role: 'Between one section of a page and the next' },
  { name: '--space-block', value: '.75rem', role: 'Between a heading and its content' },
  { name: '--space-inline', value: '.5rem', role: 'Between two things on one line' },
  { name: '--row-h', value: '2.25rem', role: 'A table or list row' },
];

export const RADII = [
  { name: '--radius-sm', value: '3px', role: 'A tag, a chip, a checkbox, a kbd, inline code' },
  { name: '--radius-md', value: '6px', role: 'A field (input, select, combobox), a bare glyph button, a row, a menu item, a code block' },
  { name: '--radius-lg', value: '8px', role: 'A card, a panel, a task group, a popover, a flyout, a dialog, a toast' },
  { name: 'rounded-full', value: 'pill', role: 'An action: a labelled button, a button or segmented group (one pill holding its segments), a bordered glyph button (a circle)' },
];

// ---------------------------------------------------------------------------
// The components, every variant and state.
// ---------------------------------------------------------------------------

export interface Specimen { label: string; node: ReactNode }
export interface Entry {
  name: string;
  /** One sentence: when to reach for it. */
  when: string;
  specimens: Specimen[];
}

const TONES: Tone[] = ['success', 'warning', 'danger', 'info', 'neutral', 'violet'];

/**
 * A specimen logo for `FileInput`'s preview — an inline SVG data URI rather
 * than a file, because the gallery must draw the same thing on a machine with
 * no network, and the control is for logos that are bytes rather than URLs.
 */
const GALLERY_LOGO =
  'data:image/svg+xml;base64,'
  + btoa('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">'
    + '<rect width="24" height="24" rx="5" fill="#26272d"/>'
    + '<path d="M7 16 L12 7 L17 16 Z" fill="#ffffff"/></svg>');

function TabsDemo() {
  const [v, setV] = useState('code');
  return (
    <div className="w-full max-w-md">
      <Tabs
        label="Gallery tabs"
        idPrefix="gallery"
        value={v}
        onChange={setV}
        tabs={[
          { value: 'code', label: 'Code', icon: <GitBranch className="w-3.5 h-3.5" /> },
          { value: 'pulls', label: 'Pull requests', count: 3 },
          { value: 'off', label: 'Archived', disabled: true },
        ]}
      />
      <TabPanel value="code" active={v} idPrefix="gallery" className="pt-3 text-sm text-ink-muted">The files.</TabPanel>
      <TabPanel value="pulls" active={v} idPrefix="gallery" className="pt-3 text-sm text-ink-muted">Three open.</TabPanel>
    </div>
  );
}

function Stateful<T>({ initial, children }: { initial: T; children: (v: T, set: (n: T) => void) => ReactNode }) {
  const [v, setV] = useState<T>(initial);
  return <>{children(v, setV)}</>;
}

/** Specimen data for the chart entries: deterministic, so the gallery and its screenshots do not change between runs. */
const G_T0 = Date.UTC(2026, 8, 30, 12, 0);
const G_TIMES = Array.from({ length: 48 }, (_, i) => G_T0 + i * 60_000);
const wave = (base: number, amp: number, phase: number) => G_TIMES.map((_, i) => Math.round(base + amp * Math.sin(i / 6 + phase) + ((i * 7) % 5)));
const G_ONE: ChartSeries[] = [{ id: 'rpm', label: 'Requests', values: wave(120, 30, 0) }];
const G_THREE: ChartSeries[] = [
  { id: 'api', label: 'api', values: wave(180, 25, 0) },
  { id: 'worker', label: 'worker', values: wave(110, 20, 2) },
  { id: 'hooks', label: 'webhooks', values: wave(45, 10, 4) },
];
const G_REF: ChartSeries[] = [
  { id: 'avg', label: 'Average', values: wave(40, 12, 1).map((v) => v / 100) },
  { id: 'max', label: 'Peak', values: wave(62, 16, 1).map((v) => v / 100) },
  { id: 'req', label: 'Request', reference: true, values: G_TIMES.map(() => 0.5) },
];
const G_DAYS = Array.from({ length: 21 }, (_, i) => Date.UTC(2026, 8, 9 + i));
const G_STACK: ChartSeries[] = [
  { id: 'in', label: 'Input', values: G_DAYS.map((_, i) => (i % 7 > 4 ? 4 : 20 + ((i * 13) % 17))) },
  { id: 'cached', label: 'Cached input', values: G_DAYS.map((_, i) => (i % 7 > 4 ? 6 : 30 + ((i * 11) % 23))) },
  { id: 'out', label: 'Output', values: G_DAYS.map((_, i) => (i % 7 > 4 ? 1 : 3 + ((i * 5) % 4))) },
];

/** Specimen units for the instrument entries: 17 training, 2 joining, 1 not yet; a switch group of 16. */
const G_NODES: Unit[] = Array.from({ length: 20 }, (_, i) => ({
  id: `n${i + 1}`, name: `Node ${i + 1}`, state: i < 17 ? 'running' : i < 19 ? 'joining' : 'empty',
}));
const G_RACK: Unit[] = Array.from({ length: 16 }, (_, i) => ({
  id: `n${i + 1}`, label: String(i + 1), name: `Node ${i + 1}`,
  state: i === 6 ? 'failed' : i === 4 ? 'checking' : i < 12 ? 'ready' : i === 12 ? 'empty' : 'other',
}));
type CostRow = { source: string; nodes: number; hours: number; cost: number };
const G_COST: CostRow[] = [
  { source: 'AWS us-east-1, on demand', nodes: 17, hours: 95.2, cost: 10690 },
  { source: 'Same group, joined 1 h 22', nodes: 2, hours: 8.9, cost: 1000 },
  { source: 'Same group, joined 2 h 42', nodes: 1, hours: 2.9, cost: 326 },
];

export const ENTRIES: Entry[] = [
  {
    name: 'Mark',
    when: 'The brand: the same artwork everywhere, and the only place the product draws its identity.',
    specimens: [
      { label: 'the mark takes the ink of the surface it sits on', node: (
        <div className="flex flex-wrap items-end gap-6">
          <Mark className="w-6 h-6 text-ink" />
          <Mark className="w-10 h-10 text-ink" />
          <span className="inline-flex items-center gap-2 text-base font-semibold text-ink tracking-tight">
            <Mark className="w-5 h-5 text-ink" />
            Iluisa
          </span>
          <span className="inline-flex items-center rounded-lg bg-console px-4 py-3 text-console-fg">
            <Mark className="w-8 h-8" />
          </span>
        </div>
      ) },
    ],
  },
  {
    name: 'BrandMark',
    when: 'The mark of a system that is not ours — a connector type, a connection row, an identity provider.',
    specimens: [
      { label: 'a vendor’s own artwork, in the ink of the surface', node: (
        <div className="flex flex-wrap items-center gap-4">
          {BRANDS.map((b) => (
            <span key={b} className="inline-flex items-center gap-1.5 text-xs text-ink-muted">
              <BrandMark brand={b} size={24} />
              {b}
            </span>
          ))}
        </div>
      ) },
      { label: 'an uploaded logo wins; an unknown brand draws its initial, or a plug with no name', node: (
        <div className="flex flex-wrap items-center gap-4">
          <BrandMark src={GALLERY_LOGO} size={24} />
          <BrandMark brand="not-a-brand" name="Acme" size={24} />
          <BrandMark size={24} />
        </div>
      ) },
    ],
  },
  {
    name: 'ProviderMark',
    when: 'An AI provider\'s or model developer\'s mark beside its name; a neutral initial when we have no sourced mark. Ships with the AI screens only.',
    specimens: [
      { label: 'sourced marks, then initials for the rest', node: (
        <div className="flex flex-wrap items-center gap-4">
          {[['anthropic', 'Anthropic'], ['openai', 'OpenAI'], ['google', 'Google'], ['meta', 'Meta'], ['qwen', 'Qwen'], ['ollama', 'Ollama'], ['mistral', 'Mistral'], ['deepseek', 'DeepSeek'], ['xai', 'xAI']].map(([k, n]) => (
            <span key={k} className="inline-flex items-center gap-1.5 text-xs text-ink-muted">
              <ProviderMark who={k} name={n} size={20} />
              {n}
            </span>
          ))}
        </div>
      ) },
    ],
  },
  {
    name: 'Button',
    when: 'Anything a person presses to make something happen.',
    specimens: [
      { label: 'variants', node: (
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="primary">Primary</Button>
          <Button variant="secondary">Secondary</Button>
          <Button variant="ghost">Ghost</Button>
          <Button variant="danger">Danger</Button>
          <LinkButton href="#design-buttons">Link</LinkButton>
        </div>
      ) },
      { label: 'sizes', node: (
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm">Small</Button>
          <Button size="md">Medium</Button>
          <Button size="icon" aria-label="Refresh" icon={<RefreshCw className="w-4 h-4" />} />
          <Button size="icon-sm" aria-label="Refresh" icon={<RefreshCw className="w-3.5 h-3.5" />} />
        </div>
      ) },
      { label: 'tone as a fill (a destructive confirm)', node: (
        <div className="flex flex-wrap items-center gap-2">
          {TONES.map((t) => <Button key={t} tone={t}>{t}</Button>)}
        </div>
      ) },
      { label: 'tone as a tint (an icon affordance)', node: (
        <div className="flex flex-wrap items-center gap-2">
          {(['neutral', 'accent', 'success', 'warning', 'danger', 'info'] as const).map((t) => (
            <Button key={t} variant="ghost" size="icon-sm" tone={t} aria-label={`${t} action`} icon={<Trash2 className="w-3.5 h-3.5" />} />
          ))}
        </div>
      ) },
      { label: 'states', node: (
        <div className="flex flex-wrap items-center gap-2">
          <Button busy>Saving</Button>
          <Button disabled>Disabled</Button>
          <Button variant="primary" disabled>Disabled</Button>
          <Stateful<boolean> initial={false}>{(on, set) => (
            <Button pressed={on} onClick={() => set(!on)} icon={<Filter className="w-4 h-4" />}>Toggle</Button>
          )}</Stateful>
          <Stateful<boolean> initial>{(on, set) => (
            <Button pressed={on} tone="danger" onClick={() => set(!on)}>Errors only</Button>
          )}</Stateful>
        </div>
      ) },
      { label: 'reveal — hover or focus this row', node: (
        <div className="group flex items-center gap-2 rounded-lg border border-edge bg-panel px-3 py-2 text-sm">
          <span className="flex-1 text-ink">payments</span>
          <Button variant="ghost" size="icon-sm" reveal aria-label="Copy" icon={<Copy className="w-3.5 h-3.5" />} />
          <Button variant="ghost" size="icon-sm" tone="danger" reveal aria-label="Delete" icon={<Trash2 className="w-3.5 h-3.5" />} />
        </div>
      ) },
      { label: 'overlay — a control on top of an image', node: (
        <div className="relative w-40 h-20 rounded-lg overflow-hidden bg-console flex items-center justify-center gap-1">
          <Button variant="overlay" size="icon-sm" aria-label="Copy image" icon={<Copy className="w-3.5 h-3.5" />} />
          <Button variant="overlay" size="sm" icon={<Download className="w-3.5 h-3.5" />}>Save</Button>
        </div>
      ) },
    ],
  },
  {
    name: 'Tabs',
    when: 'A choice of view over the same object. One indicator, one height, real tabs.',
    specimens: [{ label: 'with a panel', node: <TabsDemo /> }],
  },
  {
    name: 'SplitPane',
    when: 'Two panes side by side, with a separator that can be dragged and pressed.',
    specimens: [
      { label: 'the separator has a name, a value and arrow keys', node: (
        <div className="h-32 w-full max-w-lg rounded-lg border border-edge overflow-hidden">
          <SplitPane
            label="Gallery pane width"
            min={80}
            max={260}
            defaultWidth={160}
            stackBelow={0}
            className="h-full"
            secondary={<div className="h-full bg-panel p-3 text-xs text-ink-muted">The pane</div>}
          >
            <div className="flex-1 min-w-0 p-3 text-xs text-ink-muted">The page</div>
          </SplitPane>
        </div>
      ) },
    ],
  },
  {
    name: 'SegmentedControl',
    when: 'Two to four ways of looking at the same list, in one control.',
    specimens: [{ label: 'default', node: (
      <Stateful<string> initial="edit">{(v, set) => (
        <SegmentedControl
          value={v}
          onChange={set}
          segments={[{ value: 'edit', label: 'Edit' }, { value: 'preview', label: 'Preview', count: 2 }]}
        />
      )}</Stateful>
    ) }, { label: 'three ways to buy, the chosen one in ink', node: (
      <Stateful<string> initial="min">{(v, set) => (
        <SegmentedControl
          label="Nodes"
          value={v}
          onChange={set}
          segments={[{ value: 'exact', label: 'Exactly 20' }, { value: 'min', label: 'At least 16, up to 20' }, { value: 'node', label: 'Node by node' }]}
        />
      )}</Stateful>
    ) }],
  },
  {
    name: 'Popover / MenuButton',
    when: 'A menu, or a small control surface that belongs to the button that opened it.',
    specimens: [
      { label: 'menu', node: (
        <MenuButton label="Auto-refresh">
          {(close) => (
            <>
              <MenuItem onSelect={close}>Every 30s</MenuItem>
              <MenuItem onSelect={close}>Every 5m</MenuItem>
              <MenuItem tone="danger" onSelect={close}>Off</MenuItem>
            </>
          )}
        </MenuButton>
      ) },
      { label: 'popover', node: (
        <Popover label="Time range" chevron panelClassName="w-56 p-3">
          {() => <p className="text-sm text-ink-muted">Anything at all goes in here.</p>}
        </Popover>
      ) },
    ],
  },
  {
    name: 'Card / ClickableCard / AddCard',
    when: 'A surface with an edge. Never inside another Card.',
    specimens: [
      { label: 'card', node: <Card padded className="max-w-sm"><p className="text-sm text-ink">A thing with an edge.</p></Card> },
      { label: 'clickable — card and row densities, unselected and selected', node: (
        <div className="max-w-sm space-y-2">
          <ClickableCard onClick={() => {}}>Unselected</ClickableCard>
          <ClickableCard selected onClick={() => {}}>Selected</ClickableCard>
          <ClickableCard density="row" onClick={() => {}}>A row in a dense list</ClickableCard>
        </div>
      ) },
      { label: 'add', node: <AddCard label="Add panel" onClick={() => {}} className="max-w-sm" /> },
    ],
  },
  {
    name: 'ResourceCard / Tooltip',
    when: 'A destination you open, with one anatomy; a short text on hover and keyboard focus.',
    specimens: [
      { label: 'an environment as a destination', node: (
        <div className="max-w-sm">
          <ResourceCard title="prod" href="#" where="Shared · us-east" status={<StatusTag state="healthy" />}
            facts={[{ label: 'Stage', value: 'Prod' }, { label: 'Products', value: '4' }]} meta="reported 2 min ago" />
        </div>
      ) },
      { label: 'a tooltip on a control', node: <Tooltip content="Copies the address"><Button>Copy link</Button></Tooltip> },
    ],
  },
  {
    name: 'StatusBar / Meter / UptimeBar',
    when: 'StatusBar counts a set by state in one bar with a dot-word-count legend; Meter is how much of a limit is used; UptimeBar is three periods of health beside an uptime figure.',
    specimens: [
      { label: 'a rollout under a heading — choosing a state filters the list below it', node: (
        <div className="max-w-xl">
          <StatusBar label="Rollout of 16 products" total={16} onSelect={() => {}} segments={[
            { state: 'up_to_date', count: 12, label: 'Up to date' }, { state: 'upgrading', count: 1, label: 'Upgrading' },
            { state: 'waiting', count: 0, label: 'Waiting' }, { state: 'blocked', count: 2, label: 'Blocked' },
            { state: 'failed', count: 0, label: 'Failed' }, { state: 'pinned', count: 1, label: 'Pinned' },
          ]} />
        </div>
      ) },
      { label: 'phone="compact": on a phone the legend keeps one line, a dot and a count each (the word on hover and for assistive technology)', node: (
        <div className="max-w-xl">
          <StatusBar label="Instances" phone="compact" segments={[
            { state: 'running', count: 14, label: 'Running' }, { state: 'starting', count: 2, label: 'Starting' },
            { state: 'failed', count: 1, label: 'Failed' }, { state: 'asleep', count: 0, label: 'Asleep' },
          ]} />
        </div>
      ) },
      { label: 'the bar alone, in a card', node: (
        <div className="max-w-xs">
          <StatusBar size="sm" legend={false} label="Rollout of 6 products"
            segments={[{ state: 'up_to_date', count: 4, label: 'Up to date' }, { state: 'blocked', count: 2, label: 'Blocked' }]} />
        </div>
      ) },
      { label: 'UptimeBar: three days of health beside the figure, each named in words', node: (
        <div className="flex flex-col gap-2 text-sm">
          <span className="inline-flex items-center gap-2 tabular-nums"><UptimeBar label="Anthropic, last 3 days" segments={[{ state: 'up', label: 'Oct 7: up' }, { state: 'up', label: 'Oct 8: up' }, { state: 'up', label: 'Oct 9: up' }]} />99.91%</span>
          <span className="inline-flex items-center gap-2 tabular-nums"><UptimeBar label="Amazon Bedrock, last 3 days" segments={[{ state: 'up', label: 'Oct 7: up' }, { state: 'degraded', label: 'Oct 8: degraded' }, { state: 'idle', label: 'Oct 9: no calls' }]} />98.6%</span>
        </div>
      ) },
      { label: 'a quota meter', node: (
        <div className="max-w-xs space-y-3">
          <Meter label="CPU" value={2.5} max={8} valueText="2.5 of 8 cores" />
          <Meter label="Memory" value={14} max={16} valueText="14Gi of 16Gi" />
        </div>
      ) },
      { label: 'a share past its guarantee: the borrowed stretch is hatched', node: (
        <div className="max-w-xs space-y-4">
          <Meter label="GPUs in use" value={72} max={90} guaranteed={64} formatValue={(n) => `${n} GPUs`} valueText="72 of 64 guaranteed · 8 borrowed" />
          <Meter label="L4 GPUs in use" value={3} max={8} guaranteed={8} lent={5} formatValue={(n) => `${n} GPUs`} valueText="3 of 8 guaranteed · 5 lent" />
        </div>
      ) },
      { label: 'spend against a limit, with alert marks', node: (
        <div className="max-w-sm">
          <Meter label="Spend this month" value={286} max={560} formatValue={(n) => `$${n}`} valueText="$286 of $500" marks={[
            { value: 250, label: '50%' }, { value: 375, label: '75%' }, { value: 500, label: 'Limit $500', kind: 'limit' },
          ]} />
        </div>
      ) },
    ],
  },
  {
    name: 'Slider / OptionCards / ConfigSummary',
    when: 'A configurator: choose a type from cards with their facts, size it with a slider and an exact number, and keep the result and its verdict in view.',
    specimens: [
      { label: 'a slider with its number, on discrete steps', node: (
        <div className="max-w-sm">
          <Stateful initial={8}>{(v, set) => <SliderField label="GPUs per node" value={v} onChange={set} min={1} max={8} steps={[1, 2, 4, 8]} unit={(n) => `${n} GPUs per node`} />}</Stateful>
        </div>
      ) },
      { label: 'compact, inside an instrument panel', node: (
        <div className="max-w-sm">
          <Stateful initial={42}>{(v, set) => <SliderField variant="compact" label="One failure per node every" value={v} onChange={set} min={1} max={365} unit={(n) => `${n} days`} />}</Stateful>
        </div>
      ) },
      { label: 'option cards with their facts', node: (
        <div className="max-w-xl">
          <Stateful initial="h100">{(v, set) => (
            <OptionCards label="GPU type" value={v} onChange={set} options={[
              { value: 'h100', title: 'H100', detail: '80 GB', facts: ['6 free of 16'] },
              { value: 'a100', title: 'A100', detail: '40 GB', facts: ['4 free of 4'] },
              { value: 'l4', title: 'L4', detail: '24 GB', facts: ['0 free of 2'], disabled: true, disabledReason: 'None free; runs wait' },
            ]} />
          )}</Stateful>
        </div>
      ) },
      { label: 'the summary, in flow', node: (
        <div className="max-w-xl">
          <ConfigSummary sticky={false} headline="16 H100s" detail="2 nodes × 8 GPUs" status={{ tone: 'success', text: 'Can start now' }}
            aside={<span className="text-ink-muted">No price set</span>} />
        </div>
      ) },
    ],
  },
  {
    name: 'StatusTag / TypeTag',
    when: 'StatusTag is what state a thing is in. TypeTag is what it is.',
    specimens: [
      { label: 'a state names its word and its tone — the six tones', node: (
        <div className="flex flex-wrap items-center gap-3">
          {(['ready', 'pending', 'failed', 'deploying', 'disabled', 'joining'] as const).map((st) => <StatusTag key={st} state={st} />)}
          <StatusTag state="running" spinning />
          <StatusTag state="degraded" label="2 of 3 running" />
        </div>
      ) },
      { label: 'StatusDot: the dot alone, where the word is already beside it (a peer row, a grid cell); a label makes it an image with a name', node: (
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <span className="inline-flex items-center gap-1.5"><StatusDot state="running" />wg-edge-1</span>
          <span className="inline-flex items-center gap-1.5"><StatusDot state="failed" />wg-edge-2</span>
          <StatusDot state="degraded" size="md" label="Degraded" />
        </div>
      ) },
      { label: 'type tags, one removable', node: (
        <div className="flex flex-wrap items-center gap-2">
          <TypeTag>repository</TypeTag>
          <TypeTag>SAML</TypeTag>
          <TypeTag onRemove={() => {}} removeLabel="Remove scope repos:read">repos:read</TypeTag>
        </div>
      ) },
    ],
  },
  {
    name: 'Form family',
    when: 'One label / help / error layout, and controls that are still the platform’s controls.',
    specimens: [
      { label: 'field states', node: (
        <div className="grid gap-4 sm:grid-cols-2 max-w-2xl">
          <Field label="Name" required help="How it appears in the list."><Input placeholder="payments" /></Field>
          <Field label="Name" error="A repository with this name already exists."><Input defaultValue="payments" /></Field>
          <Field label="Search"><Input prefix={<Search className="w-4 h-4" />} placeholder="Filter…" /></Field>
          <Field label="Visibility"><Select defaultValue="private"><option value="private">Private</option><option value="internal">Internal</option></Select></Field>
          <Field label="Description" className="sm:col-span-2"><Textarea rows={2} placeholder="One line." /></Field>
          <TextField label="Convenience" value="" onChange={() => {}} help="Field + Input in one element." />
        </div>
      ) },
      { label: 'choices', node: (
        <div className="space-y-3 max-w-sm">
          <Stateful<boolean> initial>{(v, set) => <Checkbox checked={v} onChange={set} label="Require a review" help="Before a branch can merge." />}</Stateful>
          <Stateful<string> initial="a">{(v, set) => (
            <>
              <Radio name="gallery-vis" checked={v === 'a'} onChange={() => set('a')} label="Private" />
              <Radio name="gallery-vis" checked={v === 'b'} onChange={() => set('b')} label="Internal" help="Everyone in the organization." />
            </>
          )}</Stateful>
          <Stateful<boolean> initial={false}>{(v, set) => <Switch checked={v} onChange={set} label="Dark mode" help="Takes effect immediately." />}</Stateful>
        </div>
      ) },
      { label: 'a file, with a preview of what was chosen', node: (
        <div className="grid gap-4 sm:grid-cols-2 max-w-2xl">
          <FileInput
            label="Logo"
            help="PNG or SVG, 64 KB or smaller."
            accept="image/svg+xml,image/png"
            onSelect={() => {}}
          />
          <FileInput
            label="Logo"
            fileName="acme-mark.svg"
            previewSrc={GALLERY_LOGO}
            onSelect={() => {}}
            onClear={() => {}}
          />
          <FileInput
            label="Logo"
            error="A logo must be a PNG or an SVG."
            onSelect={() => {}}
          />
          <FileInput label="Logo" disabled onSelect={() => {}} />
        </div>
      ) },
      { label: 'pickers', node: (
        <div className="grid gap-3 sm:grid-cols-2 max-w-xl">
          <Listbox
            value="owner"
            onChange={() => {}}
            ariaLabel="Roleset"
            options={[{ value: 'owner', label: 'Owner', hint: '4 roles' }, { value: 'viewer', label: 'Viewer' }]}
          />
          <SearchSelect
            value=""
            onChange={() => {}}
            options={[{ value: 'a', label: 'payments' }, { value: 'b', label: 'invoices' }]}
            placeholder="Find a repository…"
          />
        </div>
      ) },
    ],
  },
  {
    name: 'NavItem',
    when: 'A row in a vertical navigation: a link to the section, and active means current page.',
    specimens: [{ label: 'a nav', node: (
      <Stateful<string> initial="a">{(v, set) => (
        <nav className="w-52 space-y-0.5" aria-label="Gallery nav">
          <NavItem active={v === 'a'} href="/service-accounts" icon={<Bot className="w-4 h-4" />} onClick={() => set('a')}>Service accounts</NavItem>
          <NavItem active={v === 'b'} href="/repositories" icon={<GitBranch className="w-4 h-4" />} onClick={() => set('b')}>Repositories</NavItem>
        </nav>
      )}</Stateful>
    ) }],
  },
  {
    name: 'PageHeading / SectionTitle',
    when: 'The one page header, and the one heading inside a page.',
    specimens: [
      { label: 'page heading with meta and an action', node: (
        <PageHeading
          as="h2"
          title="payments"
          meta={<><StatusTag state="healthy" /><IdMeta value="ri.code.main.repository.payments" /></>}
          description="One line. If it needs two, it is content."
          action={<Button variant="primary" icon={<Plus className="w-4 h-4" />}>New release</Button>}
        />
      ) },
      { label: 'section title', node: <SectionTitle title="Branch protection" description="Rules that apply before a branch can merge." action={<Button size="sm">Add rule</Button>} /> },
    ],
  },
  {
    name: 'DataTable',
    when: 'Comparing aligned values across records. Activity, destinations and delivery progression use layouts that follow those tasks.',
    specimens: [{ label: 'rows, a selected row, the name as a link', node: (
      <DataTable
        columns={[
          { key: 'name', header: 'Name', flex: true, render: (row) => row.name },
          { key: 'state', header: 'State', width: '8rem', render: (row) => <StatusTag state={row.state} /> },
        ]}
        rows={[{ name: 'payments', state: 'ready' as StatusState }, { name: 'invoices', state: 'pending' as StatusState }]}
        rowKey={(row) => row.name}
        rowHref={(row) => `/repositories/${row.name}`}
        selectedKey="payments"
        onRowClick={() => {}}
      />
    ) }, { label: 'sortable headers, by cost first; the estimate as a money range', node: (
      <div className="grid max-w-xl gap-2">
        <DataTable<CostRow>
          caption="Cost by source"
          defaultSort={{ key: 'cost', dir: 'desc' }}
          columns={[
            { key: 'source', header: 'Source', flex: true, sort: (a, b) => a.source.localeCompare(b.source), render: (r) => r.source },
            { key: 'nodes', header: 'Nodes', width: '5rem', align: 'right', sort: (a, b) => a.nodes - b.nodes, sortFirst: 'desc', render: (r) => r.nodes },
            { key: 'hours', header: 'Node-hours', width: '7rem', align: 'right', sort: (a, b) => a.hours - b.hours, sortFirst: 'desc', render: (r) => r.hours.toFixed(1) },
            { key: 'cost', header: 'Cost', width: '6rem', align: 'right', sort: (a, b) => a.cost - b.cost, sortFirst: 'desc', render: (r) => `$${r.cost.toLocaleString('en-US')}` },
          ]}
          rows={G_COST}
          rowKey={(r) => r.source}
        />
        <p className="text-small tabular-nums text-ink-muted">Cap $14,000 · estimate {formatMoneyRange(11200, 12600)}</p>
      </div>
    ) }],
  },
  {
    name: 'KeyValues / DetailGrid',
    when: 'The facts about one object, paired with their labels and laid out by width.',
    specimens: [{ label: 'a detail', node: (
      <DetailGrid>
        <section>
          <SectionTitle title="Overview" />
          <KeyValues>
            <KeyValue label="Cluster">cluster-a</KeyValue>
            <KeyValue label="Region">eu-west-1</KeyValue>
          </KeyValues>
        </section>
        <DetailGridFull>
          <Callout tone="info">A section that wants the whole width says so.</Callout>
        </DetailGridFull>
      </DetailGrid>
    ) }, { label: 'rows: one fact per ruled row, the value right-aligned', node: (
      <div className="max-w-sm">
        <KeyValues variant="rows">
          <KeyValue label="Code">acme/pretrain @ 4e1c9a2</KeyValue>
          <KeyValue label="GPUs">17 × 8 B300</KeyValue>
          <KeyValue label="Billed">$2,975</KeyValue>
          <KeyValue label="Cap">$14,000</KeyValue>
        </KeyValues>
      </div>
    ) }],
  },
  {
    name: 'StatTile',
    when: 'One number that matters, with what it counts under it.',
    specimens: [{ label: 'a row of tiles', node: (
      <div className="grid gap-3 sm:grid-cols-3 max-w-xl">
        <StatTile label="Repositories" value="12" />
        <StatTile label="Open pulls" value="3" subtext="waiting on review" />
        <StatTile label="Failing checks" value={0} muted />
      </div>
    ) }, { label: 'small, in a row of facts: a unit, a health tone, and glyphs instead of a number', node: (
      <div className="grid gap-3 sm:grid-cols-4 max-w-3xl">
        <StatTile size="sm" label="Modalities"><span className="flex items-center gap-1.5 text-ink-muted" role="img" aria-label="Takes text; returns text"><Search className="h-4 w-4" />→<Copy className="h-4 w-4" /></span></StatTile>
        <StatTile size="sm" label="In / out price" value="$10.00 / $50.00" unit="per 1M" />
        <StatTile size="sm" label="Uptime, 3 days" value="99.91%" tone="success" />
        <StatTile size="sm" label="Without routing" value="93.4%" tone="danger" subtext="Every attempt on its own" />
      </div>
    ) }],
  },
  {
    name: 'SectionCard / ChartCard',
    when: 'A reference page\'s section: a glyph, a title, one muted line and its content in one bordered 4px card; inside it, small charts each in a ChartCard with an expand.',
    specimens: [{ label: 'a section with two facts and two small charts', node: (
      <div className="max-w-4xl">
        <SectionCard id="gallery-section-card" icon={<RefreshCw className="h-4 w-4" />} title="Performance" description="Throughput is how fast the model writes after the first token.">
          <div className="grid gap-3 sm:grid-cols-2">
            <StatTile size="sm" label="Throughput" value="61.8" unit="tok/s" subtext="P50, best across providers" />
            <StatTile size="sm" label="Latency" value="1.2 s" subtext="P50 to the first token" />
          </div>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            {[G_THREE.slice(0, 2), G_THREE.slice(1)].map((ss, k) => (
              <ChartCard key={k} title={k ? 'Latency' : 'Throughput'}>
                {({ expanded, toggleHost }) => (
                  <TimeSeriesChart title={k ? 'Latency' : 'Throughput'} hideTitle={!expanded} x={G_TIMES} series={ss} timeZone="UTC" curve="smooth"
                    axes={expanded ? 'full' : 'minimal'} height={expanded ? 'lg' : 'sm'} toggleHost={expanded ? undefined : toggleHost}
                    legendValues={Object.fromEntries(ss.map((x) => [x.id, { label: 'P50', value: String(x.values[0]) }]))} />
                )}
              </ChartCard>
            ))}
          </div>
        </SectionCard>
      </div>
    ) }],
  },
  {
    name: 'Callout',
    when: 'One sentence about the whole surface, in a tone.',
    specimens: [{ label: 'the five tones', node: (
      <div className="space-y-2 max-w-xl">
        {TONES.map((t) => <Callout key={t} tone={t}>This is the {t} banner.</Callout>)}
        <Callout tone="info" onDismiss={() => {}}>And this one can be dismissed.</Callout>
      </div>
    ) }],
  },
  {
    name: 'NotAvailable',
    when: 'A feature that is off: what it needs, who can do it, and where, as a link when this viewer can act.',
    specimens: [
      { label: 'viewer can act', node: <div className="max-w-xl"><NotAvailable feature="Health" canAct gate={{ reason: 'Health needs a compute connection.', needs: [{ what: 'A compute connection', who: 'platform admin', where: '/settings/compute' }] }} /></div> },
      { label: 'viewer cannot act', node: <div className="max-w-xl"><NotAvailable feature="Artifact signing" gate={{ reason: 'signing_off', needs: [{ what: 'Artifact signing', who: 'platform admin', where: 'Control panel › Supply chain' }] }} /></div> },
      { label: 'compact', node: <div className="max-w-xl"><NotAvailable compact feature="Blocked calls" gate={{ reason: null, needs: [{ what: 'The network service', who: 'platform admin' }] }} /></div> },
    ],
  },
  {
    name: 'Sheet',
    when: 'A phone menu that would cover the work it acts on: a bottom sheet headed by its subject, 44 px rows. Desktop keeps the anchored menu.',
    specimens: [
      { label: 'MenuButton phone="sheet" (a sheet at 640 px and under, anchored above)', node: (
        <MenuButton phone="sheet" sheetTitle="Set up the onboarding workspace" label="Card actions" size="sm">
          {(close) => (
            <>
              <MenuItem onSelect={close}>Open chat</MenuItem>
              <MenuItem onSelect={close}>Edit task</MenuItem>
              <MenuSeparator />
              <MenuItem onSelect={close}>Move to Ready</MenuItem>
              <MenuItem onSelect={close}>Move to Done</MenuItem>
              <MenuSeparator />
              <MenuItem onSelect={close} tone="danger">Archive</MenuItem>
            </>
          )}
        </MenuButton>
      ) },
      { label: 'the primitive, at any width', node: (
        <Stateful initial={false}>
          {(open, set) => (
            <>
              <Button size="sm" onClick={() => set(true)}>Open a sheet</Button>
              <Sheet open={open} title="Board actions" onClose={() => set(false)}>
                <div role="menu" className="py-1">
                  <MenuItem onSelect={() => set(false)}>Automations</MenuItem>
                  <MenuItem onSelect={() => set(false)}>Sections</MenuItem>
                  <MenuItem onSelect={() => set(false)} disabled reason="Only the board's owner can change this.">Archive board</MenuItem>
                </div>
              </Sheet>
            </>
          )}
        </Stateful>
      ) },
    ],
  },
  {
    name: 'TransferProgress',
    when: 'An upload in flight: the bytes sent and how fast, then the wait while the server stores it.',
    specimens: [
      { label: 'sending', node: <div className="max-w-xl"><TransferProgress name="orders.csv" state={{ phase: 'uploading', loaded: 44_145_049, total: 157_286_400, bytesPerSecond: 3_355_443 }} /></div> },
      { label: 'storing', node: <div className="max-w-xl"><TransferProgress state={{ phase: 'storing', loaded: 157_286_400, total: 157_286_400, bytesPerSecond: null }} /></div> },
      { label: 'no byte count (cookie-only session)', node: <div className="max-w-xl"><TransferProgress name="orders.csv" state={{ phase: 'uploading', loaded: 0, total: 0, bytesPerSecond: null }} /></div> },
    ],
  },
  {
    name: 'TimeSeriesChart / BarChart / Sparkline',
    when: 'Numbers over time or across categories. A figure with a name, a generated description, a keyboard and a table.',
    specimens: [
      { label: 'one series is the accent, with a wash', node: <Card padded className="max-w-xl"><TimeSeriesChart as="h4" title="Requests per minute" x={G_TIMES} series={G_ONE} area timeZone="UTC" /></Card> },
      { label: 'several series: colour, dash and marker, named at the line end', node: <Card padded className="max-w-xl"><TimeSeriesChart as="h4" title="Latency by service (ms)" x={G_TIMES} series={G_THREE} timeZone="UTC" /></Card> },
      { label: 'a reference line is neutral and dashed', node: <Card padded className="max-w-xl"><TimeSeriesChart as="h4" title="CPU (cores)" x={G_TIMES} series={G_REF} timeZone="UTC" /></Card> },
      { label: 'daily bars, stacked by part — the legend reads top first', node: <Card padded className="max-w-xl"><BarChart as="h4" title="Usage by day" x={{ kind: 'time', values: G_DAYS, timeZone: 'UTC', granularity: 'day' }} series={G_STACK} /></Card> },
      { label: 'textured, as under prefers-contrast: more or forced colours (the patterns prop)', node: <Card padded className="max-w-xl"><BarChart as="h4" title="Usage by day, textured" patterns x={{ kind: 'time', values: G_DAYS, timeZone: 'UTC', granularity: 'day' }} series={G_STACK} /></Card> },
      { label: 'grouped bars, side by side', node: <Card padded className="max-w-xl"><BarChart as="h4" title="Compute" layout="grouped" x={{ kind: 'time', values: G_DAYS.slice(-7), timeZone: 'UTC', granularity: 'day' }} series={G_STACK.slice(0, 2).map((s) => ({ ...s, values: s.values.slice(-7) }))} /></Card> },
      { label: 'ranked categories — what a pie becomes', node: <Card padded className="max-w-xl"><BarChart as="h4" title="Sources by type" orientation="horizontal" x={{ kind: 'category', values: ['web', 'filing', 'interview', 'other'] }} series={[{ id: 'n', label: 'Sources', values: [30, 12, 5, 2] }]} /></Card> },
      { label: 'a sparkline beside a number', node: <Card padded className="max-w-xs"><Sparkline title="Error rate, trend" x={G_TIMES} values={G_ONE[0].values} /></Card> },
      // The failed state is `ErrorState`, shown under its own entry; a
      // specimen of it here would raise a real toast on every gallery visit.
      { label: 'loading and empty', node: (
        <div className="grid gap-4 sm:grid-cols-2 max-w-2xl">
          <Card padded><TimeSeriesChart as="h4" title="Loading" x={[]} series={[]} loading /></Card>
          <Card padded><TimeSeriesChart as="h4" title="Empty" x={[]} series={[]} emptyMessage="No samples in this range." /></Card>
        </div>
      ) },
    ],
  },
  {
    name: 'EmptyState / Skeleton / Pager',
    when: 'The three states a list has that are not "here are the rows".',
    specimens: [
      { label: 'empty', node: <Card><EmptyState message="No repositories yet" hint="A repository is where code lives." action={<Button variant="primary" size="sm">Create one</Button>} /></Card> },
      { label: 'loading', node: <Card><Skeleton rows={3} /></Card> },
      { label: 'paging', node: <Pager page={2} totalPages={5} onChange={() => {}} /> },
    ],
  },
  {
    name: 'PageShell / StandalonePage / HeadingLevel',
    when: 'One routed screen inside the app\'s one main, the main of a page drawn without the app frame, and the heading level a frame decides for its pages.',
    specimens: [{ label: 'a page is a section with one h1, inside the app\'s one main', node: (
      <PageShell className="rounded-lg border border-edge bg-panel p-4" label="Specimen page">
        <PageHeading as="h2" title="Users" description="Everyone who can sign in." />
        <p className="text-sm text-ink-muted">The app bar names the surface and is chrome; this heading is the page.</p>
      </PageShell>
    ) }],
  },
  {
    name: 'AsyncRegion',
    when: 'A read with four exclusive states — failed, loading, empty, data — fed by useResource.',
    specimens: [{ label: 'empty only after a read that succeeded', node: (
      <div className="grid gap-3 sm:grid-cols-2">
        <AsyncRegion resource={{ data: undefined, error: null, loading: true }}>{() => null}</AsyncRegion>
        <AsyncRegion resource={{ data: [] as string[], error: null, loading: false }} empty={<EmptyState message="No users yet." />}>{() => null}</AsyncRegion>
      </div>
    ) }],
  },
  {
    name: 'FormActions / Stepper',
    when: 'The one form footer (Cancel, then the primary, last) and the one step indicator.',
    specimens: [
      { label: 'a footer', node: <FormActions note="Nothing is created until you press Create." cancel={<Button>Cancel</Button>} primary={<Button variant="primary">Create</Button>} /> },
      { label: 'a stepper; below md it reads "Step 2 of 3 · Details"', node: (
        <Stepper label="Gallery progress" current="details" steps={[{ id: 'source', label: 'Source' }, { id: 'details', label: 'Details' }, { id: 'review', label: 'Review' }]} />
      ) },
      { label: 'segments: a run\'s eight stages, every one choosable, four to a line on a phone', node: (
        <Stateful<string> initial="running">{(v, set) => (
          <Stepper variant="segments" label="Run stages" current={v} onSelect={set} steps={[
            { id: 'new', label: 'New run' }, { id: 'plan', label: 'Plan' }, { id: 'waiting', label: 'Waiting' }, { id: 'checks', label: 'Checks' },
            { id: 'running', label: 'Running' }, { id: 'recovered', label: 'Recovered' }, { id: 'scores', label: 'Scores' }, { id: 'done', label: 'Done' },
          ]} />
        )}</Stateful>
      ) },
    ],
  },
  {
    name: 'PageActions / BrowseBand',
    when: 'A heading\'s actions fold below md, or at every viewport with compact; a secondary band becomes a Browse control below md.',
    specimens: [{ label: 'the primary stays; the rest fold on a phone', node: (
      <PageActions
        primary={<Button variant="primary">Trigger run</Button>}
        secondary={[{ label: 'Refresh', onSelect: () => {} }, { label: 'Re-scan workflows', onSelect: () => {} }]}
      />
    ) }, { label: 'compact: the task stays visible; management is in More actions', node: (
      <PageActions compact
        primary={<Button variant="primary">Deploy</Button>}
        secondary={[{ label: 'Refresh', onSelect: () => {} }, { label: 'Delete environment', tone: 'danger', onSelect: () => {} }]}
      />
    ) }],
  },
  {
    name: 'SectionDisclosure',
    when: 'Optional diagnostics and management after the task; closed content is unmounted and does not start its own reads.',
    specimens: [
      { label: 'optional detail, closed until requested', node: (
        <SectionDisclosure title="Build diagnostics">
          <KeyValues><KeyValue label="Runner">Shared runner</KeyValue><KeyValue label="Queue time">12 seconds</KeyValue></KeyValues>
        </SectionDisclosure>
      ) },
      { label: 'open detail; required inputs and known failures belong outside', node: (
        <SectionDisclosure title="Environment details" defaultOpen>
          <KeyValues><KeyValue label="Region">US East</KeyValue><KeyValue label="Network">Private</KeyValue></KeyValues>
        </SectionDisclosure>
      ) },
    ],
  },
  {
    name: 'IdMeta / Disclosure',
    when: 'An identifier shown as meta with Copy, and the paragraph behind a page\'s one sentence.',
    specimens: [{ label: 'meta, and more about this', node: (
      <div className="space-y-3">
        <IdMeta value="okta-acme" />
        <Disclosure summary="About identity providers"><p>Each provider decides who can sign in and how.</p></Disclosure>
      </div>
    ) }],
  },
  {
    name: 'Panel / Well / RunHeader',
    when: 'An instrument: a live run or a figure with its own controls, in one bordered plane, its readouts in a well. A list, a form or a detail page stays on the page.',
    specimens: [
      { label: 'a run: header, nodes and fact rows', node: (
        <div className="grid max-w-4xl gap-4">
          <RunHeader crumbs={['Compute', 'Jobs']} title="pretrain-7b" state="running" elapsed="1 h 31 min" status="Running on 17 of 20 · 2 join in 15 min" />
          <div className="grid gap-3 md:grid-cols-[1.6fr_1fr]">
            <Panel label="Progress">
              <UnitGrid label="Nodes in this run" units={G_NODES} words={{ running: 'Training' }} />
              <KeyValues variant="rows">
                <KeyValue label="Step"><span className="inline-flex items-center gap-3"><span className="hidden h-1 w-36 overflow-hidden rounded-full bg-sunken sm:block"><span className="block h-full w-1/5 bg-info" /></span><span>2,720 <span className="text-ink-muted">of 12,800</span></span></span></KeyValue>
                <KeyValue label="MFU">41%</KeyValue>
                <KeyValue label="Tokens/s">2.54 M</KeyValue>
                <KeyValue label="Checkpoint">every 30 min <span className="text-ink-muted">· next in 15 min</span></KeyValue>
                <KeyValue label="Finish">est. 6 h 20 min</KeyValue>
              </KeyValues>
            </Panel>
            <Panel title="Run">
              <KeyValues variant="rows">
                <KeyValue label="Code">acme/pretrain @ 4e1c9a2</KeyValue>
                <KeyValue label="GPUs">17 × 8 B300</KeyValue>
                <KeyValue label="Where">us-central1-b</KeyValue>
                <KeyValue label="Billed">$2,975</KeyValue>
                <KeyValue label="Cap">$14,000</KeyValue>
              </KeyValues>
            </Panel>
          </div>
        </div>
      ) },
      { label: 'run headers in transition, waiting and failed', node: (
        <div className="grid max-w-xl gap-4">
          <RunHeader title="cluster-gpu-a" state="provisioning" elapsed="4 min" status="Buying 4 nodes in us-east-1" />
          <RunHeader title="pretrain-7b" state="pending" stateLabel="Waiting for GPUs" elapsed="6 min" status="Nothing billed while it waits" />
          <RunHeader title="eval-mmlu" state="failed" elapsed="12 min" status="Node 3 lost its GPUs at step 410" />
        </div>
      ) },
      { label: 'a panel with a control, a compact slider and its readout well', node: (
        <Stateful initial={20}>{(n, set) => (
          <Panel title="Checkpoint interval" className="max-w-md" actions={
            <Stateful<string> initial="async">{(v, setV) => (
              <SegmentedControl label="Save mode" value={v} onChange={setV} segments={[{ value: 'async', label: 'Async · 6 s' }, { value: 'block', label: 'Blocking · 60 s' }]} />
            )}</Stateful>
          }>
            <SliderField variant="compact" label="Nodes (8 GPUs each)" value={n} onChange={set} min={1} max={64} unit={(v) => `${v} nodes · ${v * 8} GPUs`} />
            <Well>
              <KeyValues variant="rows">
                <KeyValue label="Whole run fails about">one every {(42 / n).toFixed(1)} days</KeyValue>
                <KeyValue label="Time lost overall">1.0%</KeyValue>
              </KeyValues>
            </Well>
          </Panel>
        )}</Stateful>
      ) },
    ],
  },
  {
    name: 'UnitGrid',
    when: 'Every node, GPU or slot of a set, each in its state\'s tone, with a legend that counts them.',
    specimens: [
      { label: 'a strip: a run\'s nodes, two joining (violet), one not yet', node: <div className="max-w-xl"><UnitGrid label="Nodes in this run" units={G_NODES} words={{ running: 'Training' }} /></div> },
      { label: 'cells: a switch group, with a spare, someone else\'s slots and one chosen', node: (
        <Stateful<string | undefined> initial="n7">{(v, set) => (
          <div className="max-w-xs">
            <UnitGrid label="Group A" size="cell" units={G_RACK} onSelect={set} selectedId={v} />
          </div>
        )}</Stateful>
      ) },
    ],
  },
  {
    name: 'CheckList / OfferList',
    when: 'What ran before a start, with what each check measured; and what a wait found, with the choices under it.',
    specimens: [
      { label: 'getting ready', node: (
        <div className="max-w-xl">
          <CheckList label="Pre-run checks" items={[
            { id: 'gpu', label: '20 nodes · GPU health (DCGM level 2)', state: 'passed', detail: 'node 13 failed → spare 21' },
            { id: 'fab', label: 'Fabric · all-reduce', state: 'passed', detail: <><span className="text-ink">3.1 TB/s</span> expected ≥ 2.9</> },
            { id: 'one', label: '1-node test run', state: 'failed', detail: 'out of memory at step 12' },
            { id: 'data', label: 'Weights and data', state: 'checking', progress: 0.68, detail: '412 of 610 GB · from peers' },
            { id: 'img', label: 'Image', state: 'waiting', detail: 'after the data' },
          ]} />
        </div>
      ) },
      { label: 'waiting for GPUs: what was found, then the choices', node: (
        <div className="max-w-xl">
          <OfferList label="Capacity found" heading="9 sources · US · up to $15/GPU-h" offers={[
            { id: 'a', source: 'AWS us-east-1 · one group', amount: '17 free', verdict: 'too few' },
            { id: 'b', source: 'GCP us-central1-b', amount: '12 free', verdict: 'too few' },
            { id: 'c', source: 'Shared queue, us-central1', amount: '20 together', verdict: 'est. 2–9 h · free while queued' },
            { id: 'd', source: 'AWS Capacity Block', amount: '20 · Thu 09:00', verdict: '$14.04 · prepaid, no refunds' },
          ]} actions={<><Button size="sm">Reserve Thu 09:00</Button><Button size="sm" variant="primary">Start on 17 now, grow to 20</Button></>} />
        </div>
      ) },
    ],
  },
  {
    name: 'ToggleChips',
    when: 'A filter where any of several options can be on: "show these suites".',
    specimens: [{ label: 'four on, one off, and an add chip', node: (
      <Stateful<string[]> initial={['tb', 'swe', 'mmlu', 'gsm']}>{(v, set) => (
        <ToggleChips label="Benchmarks" value={v} onChange={set} onAdd={() => {}} addLabel="Add suite" options={[
          { value: 'tb', label: 'Terminal-Bench 2.1' }, { value: 'swe', label: 'SWE-bench Verified' }, { value: 'mmlu', label: 'MMLU-Pro' },
          { value: 'gsm', label: 'GSM8K' }, { value: 'own', label: 'Your suite: support-v3' },
        ]} />
      )}</Stateful>
    ) }],
  },
  // Charts with bands and markers, and the scrubber.
  ...CHART_STORY_ENTRIES,
  // Environment and run pieces: stages, variables, diffs, logs, confirms.
  ...ENV_ENTRIES,
];

/** Used by the gallery to measure a token pair in the browser it is rendered in. */
export function useMeasuredContrast(pairs: { fg: string; bg: string }[]): number[] {
  const [ratios, setRatios] = useState<number[]>([]);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const style = getComputedStyle(document.documentElement);
    setRatios(pairs.map(({ fg, bg }) => ratio(style.getPropertyValue(fg), style.getPropertyValue(bg))));
    // The theme is a class on <html>, so a toggle changes every value here.
  }, [pairs.map((p) => `${p.fg}|${p.bg}`).join(','), ref]);
  return ratios;
}

function srgb(c: number) {
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

/** Contrast of two CSS colour strings, as the browser resolved them. */
export function ratio(a: string, b: string): number {
  const lum = (v: string) => {
    const hex = v.trim().replace('#', '');
    if (hex.length !== 6) return NaN;
    const [r, g, bl] = (hex.match(/../g) as string[]).map((h) => srgb(parseInt(h, 16) / 255));
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return Number(((hi + 0.05) / (lo + 0.05)).toFixed(2));
}
