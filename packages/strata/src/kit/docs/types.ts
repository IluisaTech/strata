/**
 * The shape of a kit component's documentation.
 *
 * Each component family has one `<Component>.docs.ts` beside its source in
 * the kit, exporting `doc: ComponentDoc`. The API table is not written
 * here: `scripts/kit-api.mjs` extracts it from the TypeScript into
 * `docs/api.generated.json`, so it cannot drift from the code. What is written
 * by hand is what the types cannot say: when to use it, its variants and
 * states, do and don't, and its accessibility contract.
 *
 * The standalone gallery renders these with the specimens in `gallery.tsx`; `docs/docs.test.ts` fails when a barrel component has no
 * doc, a doc names a component that is not exported, or a field is empty.
 * Docs are never imported by an app, so none of this is in its bundle.
 */
export interface VariantDoc {
  /** The prop value or the named shape, e.g. `variant="primary"`. */
  name: string;
  /** When to use it, one sentence. */
  use: string;
}

export interface ComponentDoc {
  /** The gallery entry this doc belongs to (`ENTRIES[].name` in gallery.tsx). */
  entry: string;
  /** Every barrel export this doc covers, e.g. `['Button', 'LinkButton']`. */
  components: string[];
  /** One or two sentences: what it is for. */
  summary: string;
  variants: VariantDoc[];
  /** States it renders: default, hover, focus-visible, disabled, busy, empty, error … */
  states: string[];
  /** Sentence case, imperative. */
  do: string[];
  dont: string[];
  /** Keyboard, roles, names, focus, contrast — the contract a screen-reader user relies on. */
  a11y: string[];
  /** Tests of your own that enforce it, by file name. */
  guards?: string[];
}
