/**
 * The diagram scene, schema v1. One `Y.Doc` per diagram:
 *
 *   meta    Y.Map   { schema, background, grid, defaultPage }
 *   pages   Y.Map   pageId  → Y.Map { id, name, index }
 *   shapes  Y.Map   shapeId → Y.Map { id, type, page, parent, index, x, y, w, h, rot, locked, text: Y.Text, … }
 *
 * Every style property is its own key on the shape map (not one `style` object),
 * so two people changing the fill and the stroke of one shape both win: last
 * writer wins *per key*, the Figma rule the design cites. Colours are token
 * names, never hex; the renderer maps them to the theme.
 */

export const SCHEMA_VERSION = 1;
export const ROOTS = ['meta', 'pages', 'shapes'] as const;
export type RootName = (typeof ROOTS)[number];

export const SHAPE_TYPES = ['sticky', 'geo', 'text', 'connector', 'frame', 'draw'] as const;
export type ShapeType = (typeof SHAPE_TYPES)[number];

export const GEO_KINDS = ['rect', 'ellipse', 'diamond', 'triangle', 'hexagon', 'cylinder', 'parallelogram'] as const;
export type GeoKind = (typeof GEO_KINDS)[number];

/** Content colours (token names). Green is left out: in the house language green means status. */
export const COLORS = ['yellow', 'orange', 'pink', 'violet', 'blue', 'teal', 'grey', 'white', 'ink'] as const;
export type ColorName = (typeof COLORS)[number];
export const STICKY_COLORS: readonly ColorName[] = ['yellow', 'orange', 'pink', 'violet', 'blue', 'teal', 'grey'];

export const SIZES = ['s', 'm', 'l', 'xl'] as const;
export type SizeName = (typeof SIZES)[number];
export const FONT_PX: Record<SizeName, number> = { s: 14, m: 18, l: 24, xl: 36 };

export const ALIGNS = ['start', 'middle', 'end'] as const;
export type Align = (typeof ALIGNS)[number];

export const ROUTES = ['straight', 'elbow', 'curve'] as const;
export type Route = (typeof ROUTES)[number];

export const ARROWS = ['none', 'arrow', 'dot'] as const;
export type ArrowHead = (typeof ARROWS)[number];

export const DASHES = ['solid', 'dashed', 'dotted'] as const;
export type Dash = (typeof DASHES)[number];

/** A connector end: bound to a shape (anchor `auto` = the boundary towards the other end) or a free point. */
export type Endpoint = { shape: string; anchor: 'auto' | [number, number] } | { x: number; y: number };
export const isBound = (e: Endpoint | undefined): e is { shape: string; anchor: 'auto' | [number, number] } =>
  !!e && typeof (e as { shape?: unknown }).shape === 'string';

/** A shape as the renderer, the validator and export read it (a plain snapshot of its Y.Map). */
export interface Shape {
  id: string;
  type: ShapeType;
  page: string;
  /** A frame's id, or null (the page root). */
  parent: string | null;
  index: string;
  x: number;
  y: number;
  w: number;
  h: number;
  /** Radians, clockwise, about the box centre. */
  rot: number;
  locked: boolean;
  text: string;
  color?: ColorName;
  size?: SizeName;
  align?: Align;
  /** `iluisa:` or `https:` link. */
  ref?: string;
  kind?: GeoKind;
  from?: Endpoint;
  to?: Endpoint;
  route?: Route;
  arrowStart?: ArrowHead;
  arrowEnd?: ArrowHead;
  dash?: Dash;
  /** Last resolved [x1, y1, x2, y2] of a connector: drawn when a bound shape is gone. */
  fallback?: [number, number, number, number];
  /** Freehand points, `encodePoints` (relative to x, y). Immutable after the stroke. */
  pts?: string;
  strokeW?: number;
  clip?: boolean;
  /** Shapes that share a group id select and move as one (Mod+G); the id names nothing else. */
  group?: string;
}

/** What a caller passes to create a shape; the scene fills in id, index, page and defaults. */
export type ShapeInput = Partial<Omit<Shape, 'type'>> & { type: ShapeType };

export const LIMITS = {
  /** The editor suggests splitting into pages above this. */
  softShapes: 10_000,
  /** Updates that add shapes beyond this are refused (`doc_too_large`); deletions still pass. */
  hardShapes: 20_000,
  idLength: 64,
  textLength: 10_000,
  refLength: 2_048,
  pagesMax: 100,
  pageName: 200,
  coord: 10_000_000,
  size: 1_000_000,
  points: 4_000,
  strokeW: 64,
} as const;

/** Keys every shape map may hold. */
const COMMON = ['id', 'type', 'page', 'parent', 'index', 'x', 'y', 'w', 'h', 'rot', 'locked', 'text', 'ref', 'color', 'size', 'align', 'group'] as const;
export const SHAPE_KEYS: Record<ShapeType, ReadonlySet<string>> = {
  sticky: new Set([...COMMON]),
  geo: new Set([...COMMON, 'kind', 'dash', 'strokeW']),
  text: new Set([...COMMON]),
  connector: new Set([...COMMON, 'from', 'to', 'route', 'arrowStart', 'arrowEnd', 'dash', 'fallback', 'strokeW']),
  frame: new Set([...COMMON, 'clip']),
  draw: new Set([...COMMON, 'pts', 'strokeW', 'dash']),
};
export const REQUIRED_KEYS = ['id', 'type', 'page', 'index', 'x', 'y', 'w', 'h'] as const;
export const META_KEYS = new Set(['schema', 'background', 'grid', 'defaultPage', 'title']);
export const PAGE_KEYS = new Set(['id', 'name', 'index']);

/** Per-type defaults the scene applies on create (sizes in world px). */
export const DEFAULTS: Record<ShapeType, Partial<Shape>> = {
  // New notes centre their text (Miro, FigJam's short notes); `start` keeps it top-left.
  sticky: { w: 200, h: 200, color: 'yellow', size: 'm', align: 'middle' },
  geo: { w: 160, h: 96, color: 'white', size: 'm', align: 'middle', kind: 'rect', dash: 'solid', strokeW: 2 },
  text: { w: 240, h: 32, color: 'ink', size: 'm', align: 'start' },
  connector: { w: 0, h: 0, color: 'ink', route: 'elbow', arrowStart: 'none', arrowEnd: 'arrow', dash: 'solid', strokeW: 2 },
  frame: { w: 640, h: 400, color: 'white', clip: false },
  draw: { color: 'ink', strokeW: 3, dash: 'solid' },
};

export const DEFAULT_PAGE = 'page-1';

/** True for `iluisa:` and `https:` links (and the media path); everything else is refused (no `javascript:`). */
export function isAllowedRef(ref: string): boolean {
  if (ref.length > LIMITS.refLength) return false;
  return /^iluisa:[A-Za-z0-9]/.test(ref) || /^https:\/\/[^\s]+$/.test(ref) || /^\/api\/media\/[A-Za-z0-9._/-]+$/.test(ref);
}

/** Freehand points, relative to the shape origin, half-pixel quantised, delta-encoded: `"x0 y0 dx dy dx dy …"` in half-px. */
export function encodePoints(points: ReadonlyArray<readonly [number, number]>): string {
  const out: number[] = [];
  let px = 0;
  let py = 0;
  for (const [x, y] of points.slice(0, LIMITS.points)) {
    const qx = Math.round(x * 2);
    const qy = Math.round(y * 2);
    out.push(qx - px, qy - py);
    px = qx;
    py = qy;
  }
  return out.join(' ');
}

export function decodePoints(s: string | undefined): [number, number][] {
  if (!s) return [];
  const n = s.split(' ').map(Number);
  const out: [number, number][] = [];
  let x = 0;
  let y = 0;
  for (let i = 0; i + 1 < n.length; i += 2) {
    x += n[i];
    y += n[i + 1];
    out.push([x / 2, y / 2]);
  }
  return out;
}

export const POINTS_PATTERN = /^-?\d+( -?\d+)*$/;
