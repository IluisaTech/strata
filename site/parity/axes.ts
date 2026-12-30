/**
 * The parity matrix: every value of every variant-like prop of the components a styling change moves, drawn on
 * one route per component (`#/parity/<slug>`) so `verify:pixels` sees each one at rest and in every forced state.
 *
 * The routes exist only in a build made with `VITE_STRATA_PARITY=1` (`scripts/build-against.mjs` sets it); the
 * public site never ships them. `src/parity.test.ts` holds this list to the package: every literal-union or
 * boolean prop of a listed component is either an axis here (with every value the type allows) or in `skip` with
 * the reason, so a variant the kit adds fails the site's tests until the matrix draws it.
 */

export const TONES = ['success', 'warning', 'danger', 'info', 'neutral', 'violet'] as const;
export const KIT_STATES = ['ready', 'loading', 'refreshing', 'empty', 'error', 'denied', 'stale'] as const;

export const BUTTON_VARIANTS = ['primary', 'secondary', 'ghost', 'danger', 'overlay', 'link', 'bare'] as const;
export const BUTTON_SIZES = ['md', 'sm', 'icon', 'icon-sm'] as const;
export const BUTTON_TONES = [...TONES, 'accent'] as const;

export const SURFACE_FRAMES = ['none', 'bordered', 'sunken'] as const;
export const SURFACE_DENSITIES = ['card', 'row'] as const;
export const SURFACE_AS = ['div', 'section', 'article', 'li'] as const;

export const SECTION_WEIGHTS = ['page-section', 'group', 'legend'] as const;
export const SECTION_AS = ['h2', 'h3', 'h4', 'h5', 'h6'] as const;
export const EXPLAIN = ['toggle', 'inline'] as const;

export const LIST_PRESETS = ['attention', 'checks', 'diff', 'feed'] as const;
export const LIST_CHECKS = ['passed', 'failed', 'waived', 'checking', 'waiting'] as const;
export const LIST_CHANGES = ['added', 'changed', 'removed'] as const;

export const POPOVER_ALIGN = ['start', 'end'] as const;
export const POPOVER_SIDE = ['bottom', 'top', 'right'] as const;
export const POPOVER_PHONE = ['anchored', 'sheet'] as const;
export const POPOVER_HASPOPUP = ['menu', 'listbox', 'dialog', 'true'] as const;

export const TABLE_VALIGN = ['top', 'middle'] as const;
export const TABLE_DENSITY = ['compact', 'default', 'comfortable'] as const;
export const TABLE_RULES = ['rows', 'grid', 'none'] as const;
export const TABLE_HEADER = ['plain', 'tinted'] as const;
export const TABLE_ROW_TARGET = ['row', 'inner'] as const;
export const TABLE_HEIGHT = ['bounded', 'fill', 'auto'] as const;
export const COLUMN_ALIGN = ['left', 'right'] as const;
export const COLUMN_PHONE = ['title', 'status', 'fact', 'action', 'hide'] as const;
export const SORT_DIRS = ['asc', 'desc'] as const;

const B = [true, false] as const;

export interface ParityComponent {
  /** The component's export name, as in `api.generated.json`. */
  name: string;
  /** Props drawn with each listed value somewhere on the route. */
  axes: Record<string, readonly (string | boolean)[]>;
  /** Variant-like props deliberately not drawn, each with the reason. */
  skip?: Record<string, string>;
}

export interface ParityRoute {
  slug: string;
  title: string;
  components: ParityComponent[];
}

export const PARITY: ParityRoute[] = [
  {
    slug: 'button',
    title: 'Button',
    components: [
      {
        name: 'Button',
        axes: {
          variant: BUTTON_VARIANTS, size: BUTTON_SIZES, tone: BUTTON_TONES, pressed: B, reveal: B, busy: B,
          reasonShown: B, reasonDescribed: B, reasonOnScreen: B, inlineLabel: B,
        },
        skip: { tipSide: 'the disabled-reason tip is drawn only on hover after a delay; its side moves no box at rest', tipAlign: 'as tipSide', reasonAs: 'where the disabled reason is drawn: inline text or the hover tip; the tip moves no box at rest' },
      },
      { name: 'LinkButton', axes: { variant: BUTTON_VARIANTS, size: BUTTON_SIZES, inlineLabel: B } },
    ],
  },
  {
    slug: 'segmented-control',
    title: 'SegmentedControl',
    components: [{ name: 'SegmentedControl', axes: {} }],
  },
  {
    slug: 'menu',
    title: 'Popover and Menu',
    components: [
      {
        name: 'Menu',
        axes: { trigger: ['button', 'context'], variant: BUTTON_VARIANTS, size: BUTTON_SIZES, disabled: B, align: POPOVER_ALIGN, side: POPOVER_SIDE },
      },
      { name: 'MenuItem', axes: { tone: ['danger'], disabled: B } },
      {
        name: 'Popover',
        axes: {
          chevron: B, variant: BUTTON_VARIANTS, size: BUTTON_SIZES, tone: BUTTON_TONES, disabled: B, align: POPOVER_ALIGN,
          side: POPOVER_SIDE, block: B, phone: POPOVER_PHONE, haspopup: POPOVER_HASPOPUP,
        },
        skip: {
          open: 'controlled open is the same panel the trigger opens; the harness opens every trigger',
          menuOwn: 'set by Menu (drawn on this route in every variant), which supplies its own list; callers leave it unset',
        },
      },
    ],
  },
  {
    slug: 'surface',
    title: 'Surface',
    components: [
      { name: 'Surface', axes: { frame: SURFACE_FRAMES, density: SURFACE_DENSITIES, selected: B, disabled: B, flush: B, state: KIT_STATES, as: SURFACE_AS } },
    ],
  },
  {
    slug: 'section',
    title: 'Section',
    components: [
      { name: 'Section', axes: { weight: SECTION_WEIGHTS, ruled: B, wide: B, explain: EXPLAIN, state: KIT_STATES, as: SECTION_AS }, skip: { flush: 'removes the space under the header row; drawn on the Section page, not the matrix', errorSize: 'only the error state\'s message size (body or small); drawn on the Section page',  labelled: 'aria only: names the section region by its heading; no visual change' } },
    ],
  },
  {
    slug: 'list',
    title: 'List',
    components: [
      { name: 'List', axes: { preset: LIST_PRESETS, grouped: B, reorderable: B, dense: B, state: KIT_STATES } },
    ],
  },
  {
    slug: 'data-table',
    title: 'DataTable',
    components: [
      {
        name: 'DataTable',
        axes: {
          valign: TABLE_VALIGN, rowTarget: TABLE_ROW_TARGET, dense: B, state: KIT_STATES, headless: B, arrowKeys: B,
          boxed: B, height: TABLE_HEIGHT, loading: B, density: TABLE_DENSITY, rules: TABLE_RULES, striped: B,
          header: TABLE_HEADER,
        },
      },
    ],
  },
];

export const PARITY_SLUGS = PARITY.map((r) => r.slug);
