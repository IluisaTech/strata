/**
 * `iluisa.design/v1`: a design made of the real library, so a design turns
 * into real app code easily and agents can work with it.
 *
 * A design is not pixels and not copied CSS. It is a tree of kit components by
 * name and props, a handful of layout primitives, token references and fixture
 * bindings, so a design is already near-production markup: it renders with the
 * kit's own components, it is validated against the kit's machine-readable
 * catalog (`catalog.ts`), and an implementation can be diffed against it with
 * the same fixtures.
 *
 * Storage: one JSON file per design, `designs/<uuid>.design.json`, in a
 * repository; ids are UUIDs and names are labels.
 */

export const DESIGN_FORMAT = 'iluisa.design/v1' as const;

/** A literal prop value. */
export type Literal = string | number | boolean | null | Literal[] | { [k: string]: Literal };

/** `{ "$bind": "fixtures.invoice.lines" }` — a value from the frame's fixtures, or `row.x` inside a table cell. */
export interface Bind { $bind: string; format?: 'money' | 'percent' | 'date' | 'datetime' | 'number'; currency?: string }
/** `{ "$token": "--fg-muted" }` — a design token, resolved to `var(--fg-muted)`. */
export interface TokenRef { $token: string }
/** `{ "$node": {...} }` — a prop that takes a rendered node (an icon slot, an action). */
export interface NodeRef { $node: DesignNode | DesignNode[] }
/** `{ "$icon": "Plus" }` — a glyph from the app's icon set. */
export interface IconRef { $icon: string }

export type PropValue = Literal | Bind | TokenRef | NodeRef | IconRef | PropValue[] | { [k: string]: PropValue };

/**
 * One node. `component` is a kit export (`Button`, `DataTable`, `StatusTag` …)
 * or a layout primitive (`Stack`, `Row`, `Grid`, `Text`). Children are nodes
 * or text; text may hold `{{fixtures.x}}` interpolations.
 */
export interface DesignNode {
  /** Stable id within the design (agents edit by id). */
  id?: string;
  component: string;
  props?: Record<string, PropValue>;
  children?: (DesignNode | string)[];
  /** Render only when the binding is truthy (`fixtures.tax.reverseCharge`). */
  when?: string;
  /** Repeat this node for each item of a fixture array; the item is `item`. */
  each?: string;
}

export interface DesignFrame {
  id: string;
  name: string;
  viewport: 'desktop' | 'phone';
  theme?: 'light' | 'dark';
  /** Sample data, ideally the API's own fixture shape (contract types), so the implementation can be fed the same. */
  fixtures?: Record<string, unknown>;
  root: DesignNode;
}

export interface DesignDoc {
  format: typeof DESIGN_FORMAT;
  id: string;
  title: string;
  /** What screen or component this design is for, e.g. `src/pages/Invoice.tsx#InvoiceBody`. */
  implements?: string;
  frames: DesignFrame[];
}

/** Layout primitives: the only non-kit components a design may use. */
export const LAYOUT_PRIMITIVES = {
  Stack: { gap: ['inline', 'block', 'section'] },
  Row: { gap: ['inline', 'block', 'section'], align: ['start', 'center', 'end', 'between'] },
  Grid: { columns: [1, 2, 3, 4] },
  Text: {
    variant: ['title', 'section', 'body', 'small', 'label', 'meta'],
    tone: ['default', 'muted', 'faint', 'success', 'warning', 'danger', 'info'],
    as: ['p', 'span', 'h2', 'h3', 'dt', 'dd'],
  },
} as const;
export type LayoutPrimitive = keyof typeof LAYOUT_PRIMITIVES;
