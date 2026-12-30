/**
 * What 0.2.0 folds, and into what.
 *
 * Every name here still exports and renders exactly as it did in 0.1.0; each
 * carries `@deprecated` with the same pointer, for removal no sooner than six
 * months after 0.2.0. The drift rule `folded-component`
 * (`rails/drift`, opt-in) and the deprecation table in the CHANGELOG are
 * written from this map, so the three cannot disagree.
 */
export interface Deprecation {
  /** The replacement, as code and nothing else: `Surface frame="sunken"`. */
  use: string;
  /** What changes in the move, when it is more than a rename. */
  note?: string;
  since: '0.2.0';
}

const d = (use: string, note?: string): Deprecation => ({ use, note, since: '0.2.0' });

export const DEPRECATIONS: Readonly<Record<string, Deprecation>> = {
  // States.
  EmptyState: d('StateMessage kind="empty"', '`message` becomes `what` and `hint` becomes `why`; `action` and `compact` carry over. No results for a filter is `kind="empty-filtered"` with `onClear`; inside a kit component, its `state="empty"`.'),
  NotAvailable: d('StateMessage kind="unconfigured" gate={…}', 'Pass the same `gate`; what it needs is shown as the `who` line, as before.'),
  UnconfiguredState: d('StateMessage kind="unconfigured"', '`title` becomes `what`, the old `what` becomes `why`, and `who` stays. The bordered box goes: the region around the message draws the frame.'),
  Skeleton: d('AsyncRegion placeholder={…}', 'Or, for a kit component, its own `state="loading"`. `placeholder` is the data the kit components inside are drawn with while the read runs, so they draw their own loading shape; without it the region draws placeholder rows. `@iluisa/strata/rails/codemod-states` rewrites `loading ? <Skeleton/> : <X/>`.'),
  // Containers and headings.
  Card: d('Surface frame="none"', 'Add `frame="none"`: a Surface draws its frame unless told not to.'),
  Panel: d('Surface title=… status=… actions=…', '`tag` moves into `status`; `plain` is `frame="none"`.'),
  Well: d('Surface frame="sunken"', 'Add `frame="sunken"`; `label` carries over.'),
  SectionCard: d('Surface title=… description=… actions=…', '`action` → `actions`; `explain` goes (Surface decides when `description` shows or sits behind the "?", as Section does); `bare` is `frame="none"`. There is no `icon`: a section header has one look.'),
  ChartCard: d('Surface title=… actions=…', 'the expand view stays the caller\'s, in a Dialog.'),
  ClickableCard: d('Surface onClick=… selected=… density=…', '`onClick`, `selected` and `density` carry over unchanged.'),
  ResourceCard: d('Surface href=… title=… status=…', '`title`, `href` and `status` carry over; the facts and summary become the body.'),
  SectionTitle: d('Section title=… actions=…', '`action` → `actions`; the level comes from the context.'),
  DetailSection: d('Section title=… ruled', '`action` → `actions`.'),
  // Collections.
  AttentionList: d('List preset="attention"', '`items` carry over; `title` becomes `label`.'),
  CheckList: d('List preset="checks"', '`state` → `check`; `detail` → `meta`.'),
  OfferList: d('List', 'an offer\'s facts go in `meta`, its pick in `action`.'),
  DiffRows: d('List preset="diff"', '`new | edited | removed` → `change: added | changed | removed`.'),
  ReorderList: d('List reorderable onReorder=…', '`onChange(items)` becomes `onReorder(ids)`, called with the new order of ids.'),
  TableFrame: d('DataTable', 'DataTable draws the frame, so a hand-built `<table>` inside it becomes `columns` and `rows`.'),
  DetailGrid: d('KeyValues', 'a two-column page of sections is a layout, not a component: `grid gap-6 xl:grid-cols-2`.'),
  DetailGridFull: d('KeyValue span="full"', 'A full-width row inside KeyValues: give it a `label`.'),
  SentenceRows: d('KeyValues variant="sentence"', 'read-only rows only; the editable rule list stays until InlineEdit ships.'),
  Term: d('KeyValues variant="sentence"', 'Each term becomes a `KeyValue` row of the sentence list.'),
  TransferProgress: d('Progress value=… eta=…', 'kept for uploads until Progress draws the "Saving to storage…" phase.'),
  // Overlays and actions.
  Modal: d('Dialog kind="form"', '`open`, `title`, `onClose`, `size`, `footer`, `closeOnScrim`, `describedBy` and the children carry over.'),
  TypedConfirm: d('Dialog kind="confirm" requireText=…', '`name` → `requireText`, `fieldLabel` → `requireLabel`.'),
  SidePanel: d('Drawer', '`width` → `size`; `side="left"` is new.'),
  MenuButton: d('Menu', 'children as before, or `items` as data; `trigger="context"` for a right-click menu.'),
  PageActions: d('Toolbar', '`primary` + `secondary[]` → `actions[]` with one `primary: true`.'),
  CopyCommandButton: d('CopyButton variant="text"', '`text` → `value`.'),
};

/** The folded names, for the drift rule and the codemod. */
export const FOLDED_NAMES: readonly string[] = Object.keys(DEPRECATIONS);
