/**
 * `GeoMap`'s style, generated from the kit's tokens.
 *
 * MapLibre takes colours as values, not CSS variables, so the canvas reads the
 * tokens off the page (`readMapTokens`, which resolves whatever a token is
 * written as through the browser) and this module turns them into a style
 * document. The same tokens drive light, dark and forced colours: the canvas
 * reads them again when the theme changes and sets the new style.
 *
 * Nothing here imports the map engine; the style is plain JSON, which keeps
 * it testable and keeps the engine in the canvas chunk only.
 *
 * Rules it keeps:
 *  - the basemap is muted: land is the surface, water is sunken, lines are
 *    edges (never a vibrant basemap, never pure grey);
 *  - a choropleth class has a fill **and a pattern**, so a class never reads by
 *    colour alone, and the pattern's ink is whichever of ink and surface stands
 *    out more against that class's fill;
 *  - the ramp is one series colour mixed toward the surface, never a status
 *    red or green;
 *  - every source is same-origin, and the style names no glyph or sprite URL
 *    (patterns are drawn in memory, counts are written in buttons).
 */
import { COLOR_STEPS, DASHES, NO_DATA_PATTERN, PATTERNS, type CanvasLayer, type PatternKind, type PointMode } from './model';

export interface MapTokens {
  /** Page canvas (the halo and the plain background). */
  canvas: string;
  surface: string;
  sunken: string;
  edge: string;
  edgeStrong: string;
  ink: string;
  inkMuted: string;
  /** The categorical series, `--chart-1…8`. */
  series: string[];
  /** Kit tones' foregrounds, by tone name. */
  tones: Record<string, string>;
  /** The selected feature's ring. */
  selected: string;
  /** Forced colours: patterns carry the classes, fills go flat. */
  forced?: boolean;
}

/** The CSS custom property each token is read from. */
export const TOKEN_VARS = {
  canvas: '--bg-canvas',
  surface: '--bg-surface',
  sunken: '--bg-sunken',
  edge: '--border-subtle',
  edgeStrong: '--border-strong',
  ink: '--fg',
  inkMuted: '--fg-muted',
  selected: '--fg',
} as const;

export const TONES = ['success', 'warning', 'danger', 'info', 'violet', 'neutral'] as const;

/** System colours used under `forced-colors: active` (the canvas is not adjusted by the browser). */
export const FORCED = { canvas: 'Canvas', ink: 'CanvasText', selected: 'Highlight', muted: 'GrayText' } as const;

// ---------------------------------------------------------------- colour

export type RGB = [number, number, number];

/** Parse `#rgb`, `#rrggbb`, `rgb()`/`rgba()` or `color(srgb …)` into 0–255 channels. */
export function parseColor(c: string): RGB | null {
  const s = c.trim().toLowerCase();
  let m = /^#([0-9a-f]{3})$/.exec(s);
  if (m) return [0, 1, 2].map((i) => parseInt(m![1][i] + m![1][i], 16)) as RGB;
  m = /^#([0-9a-f]{6})([0-9a-f]{2})?$/.exec(s);
  if (m) return [0, 2, 4].map((i) => parseInt(m![1].slice(i, i + 2), 16)) as RGB;
  m = /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)/.exec(s);
  if (m) return [Number(m[1]), Number(m[2]), Number(m[3])].map((v) => Math.round(v)) as RGB;
  m = /^color\(srgb\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)/.exec(s);
  if (m) return [m[1], m[2], m[3]].map((v) => Math.round(Number(v) * 255)) as RGB;
  return null;
}

export const hex = ([r, g, b]: RGB) => `#${[r, g, b].map((v) => Math.max(0, Math.min(255, v)).toString(16).padStart(2, '0')).join('')}`;

/** `color-mix(in srgb, a p, b)`: the same mix the legend's CSS swatches use. */
export function mix(a: string, b: string, p: number): string {
  const x = parseColor(a); const y = parseColor(b);
  if (!x || !y) return a;
  return hex([0, 1, 2].map((i) => Math.round(x[i] * p + y[i] * (1 - p))) as RGB);
}

function luminance(c: string): number {
  const v = parseColor(c);
  if (!v) return 0;
  const [r, g, b] = v.map((x) => { const s = x / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG contrast ratio of two colours. */
export function contrast(a: string, b: string): number {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

/** The least contrast between land (the surface) and sea on a basemap. */
export const SEA_CONTRAST = 1.1;

/**
 * The sea's colour on a basemap: always darker than the land (the surface),
 * by at least `SEA_CONTRAST`, in light and dark alike. The sunken token when
 * it already does that (light); otherwise the canvas, then the canvas taken
 * toward black (dark, where surface and sunken are a shade apart and sunken
 * is the lighter). Under forced colours the tokens are system colours, so
 * the sea stays the sunken token and the coastline carries the edge.
 */
export function seaOf(t: MapTokens): string {
  if (t.forced || !parseColor(t.surface) || !parseColor(t.sunken)) return t.sunken;
  const land = luminance(t.surface);
  const fits = (c: string) => parseColor(c) !== null && luminance(c) < land && contrast(t.surface, c) >= SEA_CONTRAST;
  const candidates = [t.sunken, t.canvas, ...[0.9, 0.8, 0.7, 0.6].map((p) => mix(t.canvas, '#000000', p))];
  return candidates.find(fits) ?? mix(t.surface, '#000000', 0.5);
}

/** The share of the series colour in class `i` of `k`: the legend's CSS uses the same numbers. */
export function rampShare(i: number, k: number): number {
  return k <= 1 ? 0.5 : Math.round((0.14 + (0.8 * i) / (k - 1)) * 100) / 100;
}

/** A sequential ramp: series 1 mixed toward the surface, lightest first. */
export function sequentialRamp(t: MapTokens, k: number): string[] {
  return Array.from({ length: k }, (_, i) => (t.forced ? t.canvas : mix(t.series[0], t.surface, rampShare(i, k))));
}

/** The pattern ink for a fill: ink or surface, whichever stands out more. */
export function patternInk(t: MapTokens, fill: string): string {
  if (t.forced) return t.ink;
  return contrast(t.ink, fill) >= contrast(t.surface, fill) ? t.ink : t.surface;
}

// ---------------------------------------------------------------- patterns

export const PATTERN_SIZE = 8;

/** Whether pixel (x, y) of an 8 × 8 tile is inked for a pattern. */
export function inked(kind: PatternKind, x: number, y: number): boolean {
  switch (kind) {
    case 'plain': return false;
    case 'dots': return x % 8 === 1 && y % 8 === 1;
    case 'hatch': return (x + y) % 8 === 0;
    case 'cross': return (x + y) % 8 === 0 || (x - y + 8) % 8 === 0;
    case 'dense-dots': return x % 4 === 1 && y % 4 === 1;
    case 'dense-hatch': return (x + y) % 4 === 0;
    case 'no-data': return y % 8 === 3 && x % 8 >= 2 && x % 8 <= 5;
    default: return false;
  }
}

/**
 * An RGBA tile for `map.addImage`: inked pixels in `ink`, the rest transparent,
 * or `fill` when given (an extrusion's sides take the pattern as their only
 * paint, so its tile is opaque).
 */
export function patternPixels(kind: PatternKind, ink: string, fill?: string): { width: number; height: number; data: Uint8Array } {
  const n = PATTERN_SIZE;
  const data = new Uint8Array(n * n * 4);
  const rgb = parseColor(ink) ?? [0, 0, 0];
  const bg = fill ? parseColor(fill) : null;
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const o = (y * n + x) * 4;
      const c = inked(kind, x, y) ? rgb : bg;
      if (!c) continue;
      data[o] = c[0]; data[o + 1] = c[1]; data[o + 2] = c[2]; data[o + 3] = 255;
    }
  }
  return { width: n, height: n, data };
}

const hex6 = (c: string) => c.replace('#', '').toLowerCase();

/** The image name a pattern is registered under: kind, ink (and fill), so a theme change asks for a new one. */
export const patternName = (kind: PatternKind, ink: string, fill?: string) => `geomap:${kind}:${hex6(ink)}${fill ? `:${hex6(fill)}` : ''}`;

/** Read a pattern name back (`styleimagemissing` hands the canvas only the name). */
export function parsePatternName(name: string): { kind: PatternKind; ink: string; fill?: string } | null {
  const m = /^geomap:([a-z-]+):([0-9a-f]{6})(?::([0-9a-f]{6}))?$/.exec(name);
  if (!m || !((PATTERNS as readonly string[]).includes(m[1]) || m[1] === NO_DATA_PATTERN)) return null;
  return { kind: m[1] as PatternKind, ink: `#${m[2]}`, ...(m[3] ? { fill: `#${m[3]}` } : {}) };
}

/**
 * The heat ramp, lowest density first: the series colour from light to full,
 * then toward the ink. Each step stands further from the surface than the last,
 * so the density reads as lightness (and in greyscale), not as hue.
 */
export function heatRamp(t: MapTokens): string[] {
  if (t.forced) return [t.canvas, mix(t.ink, t.canvas, 0.35), mix(t.ink, t.canvas, 0.6), mix(t.ink, t.canvas, 0.8), t.ink];
  return [mix(t.series[0], t.surface, 0.25), mix(t.series[0], t.surface, 0.5), mix(t.series[0], t.surface, 0.8), t.series[0], mix(t.series[0], t.ink, 0.45)];
}

/** The line colour per category: the series colours in order (forced colours: the ink; the dash still tells them apart). */
export function lineColours(t: MapTokens, k: number): string[] {
  if (t.forced) return Array.from({ length: Math.max(1, k) }, () => t.ink);
  // Green means status only: series colours near the success tone's hue are skipped.
  const ok = hueOf(t.tones.success ?? '');
  const usable = t.series.filter((c) => ok === null || hueOf(c) === null || hueGap(hueOf(c)!, ok) > 35);
  const pool = usable.length ? usable : t.series;
  return Array.from({ length: Math.max(1, k) }, (_, i) => pool[i % pool.length]);
}

/** Hue in degrees, or null for a grey (or an unreadable colour). */
export function hueOf(c: string): number | null {
  const v = parseColor(c);
  if (!v) return null;
  const [r, g, b] = v.map((x) => x / 255);
  const max = Math.max(r, g, b); const min = Math.min(r, g, b); const d = max - min;
  if (d < 0.08) return null;
  const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return (h * 60 + 360) % 360;
}
const hueGap = (a: number, b: number) => { const d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d; };

// ---------------------------------------------------------------- the style

export type Basemap = 'none' | {
  pmtiles: string; type?: 'vector' | 'raster'; attribution?: string;
  /** The deepest zoom the archive holds. The map moves no closer than a little past it on its own (a find, a follow, a cluster). */
  maxZoom?: number;
};

/** How far past the basemap's deepest zoom the map's own moves may go (overzoomed tiles still read). */
export const OVERZOOM = 2;

/** The closest zoom the map moves to on its own: past it the basemap is blank. */
export const detailCap = (b: Basemap): number => (b !== 'none' && b.maxZoom !== undefined ? b.maxZoom + OVERZOOM : Infinity);

/**
 * Where a move the map makes on its own (a find, a follow, a cluster) ends:
 * the current zoom when that is already close enough, else `want`, never
 * past what the basemap can show (`cap`; a layer that is only drawn closer
 * passes its own `minZoom` as the cap's floor).
 */
export const targetZoom = (current: number, want: number, cap: number): number => Math.min(Math.max(current, want), cap);

/** The deepest zoom the basemap draws itself (no overzoom); `Infinity` without a stated `maxZoom`. */
export const detailZoom = (b: Basemap): number => (b !== 'none' && b.maxZoom !== undefined ? b.maxZoom : Infinity);

/**
 * Where Find and Follow land: the current zoom when it is already at least
 * `want` (the person's own zoom is kept, however close), else `want` held to
 * the basemap's own detail (`detail`), so a jump never lands on overzoomed,
 * empty tiles. A layer drawn only from `minZoom` lifts the floor to it.
 */
export function landingZoom(current: number, want: number, detail: number, minZoom = 0): number {
  const to = Math.max(Math.min(want, detail), minZoom);
  return current >= to ? current : to;
}

// ---------------------------------------------------------------- point strategy

/** Past how many points in view `auto` moves to each way of drawing them. */
export const POINT_MODE_AT = { density: 5000, cluster: 600, dot: 120 } as const;
/** How far past a threshold the count goes before the drawing changes back (no flicker at the line). */
export const POINT_MODE_SLACK = 0.15;
const MODE_RANK: Record<PointMode, number> = { icon: 0, dot: 1, cluster: 2, density: 3 };

function modeAt(n: number, k: number): PointMode {
  return n > POINT_MODE_AT.density * k ? 'density' : n > POINT_MODE_AT.cluster * k ? 'cluster' : n > POINT_MODE_AT.dot * k ? 'dot' : 'icon';
}

/** How `auto` draws `n` points in view, given how it draws them now. */
export function pointMode(n: number, prev?: PointMode): PointMode {
  if (!prev) return modeAt(n, 1);
  const up = modeAt(n, 1 + POINT_MODE_SLACK);
  if (MODE_RANK[up] > MODE_RANK[prev]) return up;
  const down = modeAt(n, 1 - POINT_MODE_SLACK);
  if (MODE_RANK[down] < MODE_RANK[prev]) return down;
  return prev;
}

/** How a points layer is drawn now: its fixed strategy, or what `auto` resolved (`modes`), or `auto` from its own count. */
export function pointModeOf(l: CanvasLayer, modes?: Record<string, PointMode>): PointMode {
  const s = l.points ?? (l.cluster ? 'cluster' : 'icon');
  if (s !== 'auto') return s;
  return modes?.[l.id] ?? pointMode(l.collection.features.length);
}

/** The count in view a density layer is drawn for at full weight; each doubling past it halves the weight. */
export const DENSITY_BASE = 2000;

/**
 * How many halvings a density layer's weight takes for `n` points in view, so
 * 10 000 points read as a gradient and not as one saturated block. A step,
 * not a curve: the style changes only when the count doubles or halves.
 */
export const densityStep = (n: number) => Math.max(0, Math.round(Math.log2(Math.max(1, n) / DENSITY_BASE)));

export interface MapStyleInput {
  tokens: MapTokens;
  basemap: Basemap;
  layers: CanvasLayer[];
  selected?: { layer: string; key: string } | null;
  /** `flat` (default), `globe`, or `auto`: the globe below zoom 3, flat above. */
  projection?: Projection;
  /** The point being followed: drawn on top, the rest of its layer dimmed. */
  follow?: { layer: string; key: string } | null;
  /** Each `auto` points layer's resolved drawing (the canvas counts what is in view). */
  modes?: Record<string, PointMode>;
  /** Each density layer's `densityStep` for what is in view. */
  heat?: Record<string, number>;
}

export type Projection = 'flat' | 'globe' | 'auto';

/** The zoom below which `auto` draws the globe. */
export const GLOBE_BELOW_ZOOM = 3;

/** The style's projection for a `projection` prop. */
export function projectionSpec(p: Projection = 'flat'): Json {
  if (p === 'globe') return { type: 'globe' };
  if (p === 'auto') return { type: ['interpolate', ['linear'], ['zoom'], GLOBE_BELOW_ZOOM - 0.5, 'vertical-perspective', GLOBE_BELOW_ZOOM, 'mercator'] };
  return { type: 'mercator' };
}

/** Whether the tokens are a dark theme (the land darker than mid grey). */
export const isDark = (t: MapTokens) => !t.forced && parseColor(t.surface) !== null && luminance(t.surface) < 0.2;

// ---------------------------------------------------------------- markers (moving and raised points)

export type MarkerKind = 'dot' | 'arrow' | 'ring' | 'halo';
/** The image a marker is registered under. */
export const markerName = (k: MarkerKind) => `geomap-marker-${k}`;
export const MARKERS: readonly MarkerKind[] = ['dot', 'arrow', 'ring', 'halo'];
/** The chosen point's halo: a thin ring this far out (at `icon-size` 1), clear of the heading arrow's tip (`MARKER_RADIUS` + 3). */
export const HALO_RADIUS = 11;
/** A marker image's side, and the radius its `icon-size` 1 draws (a point of radius 6 is size 1). */
export const MARKER_SIZE = 32;
export const MARKER_RADIUS = 6;

function polygonDistance(x: number, y: number, poly: [number, number][]): number {
  let d = Infinity; let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i]; const [xj, yj] = poly[j];
    const dx = xj - xi; const dy = yj - yi;
    const t = Math.max(0, Math.min(1, ((x - xi) * dx + (y - yi) * dy) / (dx * dx + dy * dy || 1)));
    d = Math.min(d, Math.hypot(x - (xi + t * dx), y - (yi + t * dy)));
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside ? -d : d;
}

/**
 * A marker as a signed distance field (alpha 0.75 at the edge, an eighth per
 * pixel), so the engine colours it by tone, draws a halo, and scales it
 * without blur. The arrow points north; the engine turns it by the heading.
 */
export function markerPixels(kind: MarkerKind): { width: number; height: number; data: Uint8Array } {
  const n = MARKER_SIZE; const c = n / 2; const r = MARKER_RADIUS;
  const data = new Uint8Array(n * n * 4);
  const arrow: [number, number][] = [[c, c - r - 3], [c + r, c + r], [c, c + r - 3], [c - r, c + r]];
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const px = x + 0.5; const py = y + 0.5;
      const dist = Math.hypot(px - c, py - c);
      const d = kind === 'dot' ? dist - r
        : kind === 'ring' ? Math.abs(dist - (r - 1.5)) - 1.5
          : kind === 'halo' ? Math.abs(dist - HALO_RADIUS) - 1
            : polygonDistance(px, py, arrow);
      const a = Math.max(0, Math.min(1, 0.75 - d / 8));
      const o = (y * n + x) * 4;
      data[o] = 255; data[o + 1] = 255; data[o + 2] = 255; data[o + 3] = Math.round(a * 255);
    }
  }
  return { width: n, height: n, data };
}

// A MapLibre style document, typed only as far as this module writes it.
type Json = Record<string, unknown>;
export interface StyleDoc {
  version: 8;
  name: string;
  projection?: Json;
  sources: Record<string, Json>;
  layers: (Json & { id: string; type: string })[];
}

/** The URL MapLibre reads a PMTiles archive through (the `pmtiles://` protocol). */
export const pmtilesUrl = (url: string, base?: string) => `pmtiles://${new URL(url, base ?? (typeof location !== 'undefined' ? location.href : 'http://localhost/')).href}`;

const toneExpr = (t: MapTokens) => ['match', ['get', '_t'], ...TONES.flatMap((n) => [n, t.tones[n] ?? t.inkMuted]), t.series[0]];

/** An area's class, from the feature state the canvas writes (`-1`, or none yet: no data). */
export const AREA_CLASS = ['coalesce', ['feature-state', 'c'], -1] as const;
const AREA_HOVER = ['boolean', ['feature-state', 'hover'], false] as const;

/**
 * An areas layer: the class is the feature state `c`, never a property, so a
 * new value is a state change, not new geometry. A pattern cannot follow the
 * feature state in the engine, so each class's pattern is its own layer, shown
 * only where the state is that class; "No data" takes its own pattern too.
 * Outlines only: borders, and an unseen fill that hover and clicks read.
 */
export function areasLayers(t: MapTokens, l: CanvasLayer, src: string, sel: string, sources: StyleDoc['sources'], out: StyleDoc['layers']) {
  const a = l.areas!;
  const tl = a.tiles;
  sources[src] = tl
    ? { type: 'vector', url: pmtilesUrl(tl.url), promoteId: { [tl.sourceLayer]: tl.idProperty } }
    : { type: 'geojson', data: l.collection, promoteId: '_k' };
  const on = { source: src, ...(tl ? { 'source-layer': tl.sourceLayer } : {}) };
  const idOf = ['to-string', ['get', tl ? tl.idProperty : '_k']];
  if (a.outline) {
    out.push(
      { id: `${l.id}-fill`, type: 'fill', ...on, paint: { 'fill-color': t.surface, 'fill-opacity': 0 } },
      { id: `${l.id}-line`, type: 'line', ...on, layout: { 'line-join': 'round' }, paint: { 'line-color': t.forced ? t.ink : t.inkMuted, 'line-width': 1.25 } },
    );
  } else {
    const k = l.classCount ?? 1;
    const ramp = sequentialRamp(t, k);
    out.push({ id: `${l.id}-fill`, type: 'fill', ...on, paint: { 'fill-color': ['match', AREA_CLASS, ...ramp.flatMap((c, i) => [i, c]), t.surface], 'fill-opacity': 1 } });
    ramp.forEach((c, i) => {
      if (PATTERNS[i] === 'plain') return;
      out.push({ id: `${l.id}-pattern-${i}`, type: 'fill', ...on, paint: { 'fill-pattern': patternName(PATTERNS[i], patternInk(t, c)), 'fill-opacity': ['case', ['==', AREA_CLASS, i], 1, 0] } });
    });
    out.push(
      { id: `${l.id}-pattern-none`, type: 'fill', ...on, paint: { 'fill-pattern': patternName(NO_DATA_PATTERN, t.forced ? t.ink : t.inkMuted), 'fill-opacity': ['case', ['<', AREA_CLASS, 0], 1, 0] } },
      // Thin borders in the surface colour, as a county map draws them: the areas read apart without a grid.
      { id: `${l.id}-line`, type: 'line', ...on, layout: { 'line-join': 'round' }, paint: { 'line-color': t.forced ? t.ink : t.surface, 'line-width': 0.5 } },
    );
  }
  out.push(
    { id: `${l.id}-hover`, type: 'line', ...on, layout: { 'line-join': 'round' }, paint: { 'line-color': t.ink, 'line-width': 2.5, 'line-opacity': ['case', AREA_HOVER, 1, 0] } },
    { id: `${l.id}-selected`, type: 'line', ...on, filter: ['==', idOf, sel], layout: { 'line-join': 'round' }, paint: { 'line-color': t.selected, 'line-width': 3 } },
  );
}

/** The whole style: basemap, then each layer in the order given (the first is drawn lowest). */
export function mapStyle({ tokens: t, basemap, layers, selected = null, projection = 'flat', follow = null, modes, heat }: MapStyleInput): StyleDoc {
  const dark = isDark(t);
  const sources: StyleDoc['sources'] = {};
  /** Drawn over every layer: the chosen and followed points. */
  const tops: StyleDoc['layers'] = [];
  const out: StyleDoc['layers'] = [{ id: 'background', type: 'background', paint: { 'background-color': basemap === 'none' ? t.surface : seaOf(t) } }];

  if (basemap !== 'none') {
    const url = pmtilesUrl(basemap.pmtiles);
    if (basemap.type === 'raster') {
      sources.basemap = { type: 'raster', url, tileSize: 256, ...(basemap.attribution ? { attribution: basemap.attribution } : {}) };
      out.push({ id: 'basemap-raster', type: 'raster', source: 'basemap', paint: { 'raster-saturation': -0.6, 'raster-opacity': 0.85 } });
    } else {
      sources.basemap = { type: 'vector', url, ...(basemap.attribution ? { attribution: basemap.attribution } : {}) };
      out.push(
        { id: 'basemap-earth', type: 'fill', source: 'basemap', 'source-layer': 'earth', paint: { 'fill-color': t.surface } },
        // Dark: the coast and the borders step back (a dark map's lines read busier than a light one's).
        { id: 'basemap-coast', type: 'line', source: 'basemap', 'source-layer': 'earth', paint: { 'line-color': t.edge, 'line-width': 0.75, ...(dark ? { 'line-opacity': 0.5 } : {}) } },
        { id: 'basemap-water', type: 'fill', source: 'basemap', 'source-layer': 'water', paint: { 'fill-color': seaOf(t), 'fill-outline-color': t.edge } },
        { id: 'basemap-roads', type: 'line', source: 'basemap', 'source-layer': 'roads', paint: { 'line-color': t.edge, 'line-width': 0.75 } },
        { id: 'basemap-boundaries', type: 'line', source: 'basemap', 'source-layer': 'boundaries', paint: { 'line-color': t.edgeStrong, 'line-width': 1, 'line-dasharray': [3, 2], ...(dark ? { 'line-opacity': 0.45 } : {}) } },
      );
    }
  }

  for (const l of layers) {
    const src = `layer-${l.id}`;
    const sel = selected && selected.layer === l.id ? selected.key : '';
    const zoom = { ...(l.minZoom !== undefined ? { minzoom: l.minZoom } : {}), ...(l.maxZoom !== undefined ? { maxzoom: l.maxZoom } : {}) };
    const first = out.length;
    if (l.kind === 'tiles' && l.tiles) {
      const tl = l.tiles;
      const pm = /\.pmtiles(\?|#|$)/.test(tl.url);
      const at = tl.attribution ? { attribution: tl.attribution } : {};
      sources[src] = pm
        ? { type: tl.type, url: pmtilesUrl(tl.url), ...(tl.type === 'raster' ? { tileSize: 256 } : {}), ...at }
        : { type: tl.type, tiles: [absoluteTemplate(tl.url)], ...(tl.type === 'raster' ? { tileSize: 256 } : {}), ...at };
      if (tl.type === 'raster') out.push({ id: `${l.id}-raster`, type: 'raster', source: src, paint: { 'raster-opacity': tl.opacity ?? 0.7 } });
      else {
        const sl = tl.sourceLayer ?? 'default';
        out.push(
          { id: `${l.id}-fill`, type: 'fill', source: src, 'source-layer': sl, paint: { 'fill-color': t.forced ? t.canvas : t.series[0], 'fill-opacity': t.forced ? 0 : 0.18 } },
          { id: `${l.id}-line`, type: 'line', source: src, 'source-layer': sl, paint: { 'line-color': t.forced ? t.ink : t.series[0], 'line-width': 1 } },
        );
      }
    } else if (l.kind === 'links') {
      sources[src] = { type: 'geojson', data: l.collection };
      // Raised links are drawn by the canvas's raised layer; flat ones here, a layer per dash (a constant).
      if (!l.raised) {
        const colour = t.forced ? t.ink : ['match', ['get', '_t'], ...TONES.flatMap((n) => [n, t.tones[n] ?? t.inkMuted]), t.series[0]];
        out.push({ id: `${l.id}-selected`, type: 'line', source: src, filter: ['==', ['get', '_k'], sel], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': t.selected, 'line-width': ['+', ['get', '_w'], 5] } });
        DASHES.forEach((dash, i) => {
          out.push({
            id: `${l.id}-links-${i}`, type: 'line', source: src, filter: ['==', ['get', '_d'], i],
            layout: { 'line-cap': dash ? 'butt' : 'round', 'line-join': 'round' },
            paint: { 'line-color': colour, 'line-width': ['get', '_w'], 'line-opacity': 0.9, ...(dash ? { 'line-dasharray': [...dash] } : {}) },
          });
        });
      }
    } else if (l.kind === 'points') {
      pointsLayers(t, l, src, sel, follow && follow.layer === l.id ? follow.key : '', pointModeOf(l, modes), sources, out, tops, zoom, heat?.[l.id] ?? 0);
    } else if (l.kind === 'choropleth') {
      sources[src] = { type: 'geojson', data: l.collection };
      const k = l.classCount ?? 1;
      const ramp = sequentialRamp(t, k);
      const fill = ['match', ['get', '_c'], ...ramp.flatMap((c, i) => [i, c]), t.surface];
      const pattern = ['match', ['get', '_c'], ...ramp.flatMap((c, i) => [i, patternName(PATTERNS[i], patternInk(t, c))]), patternName('plain', t.ink)];
      out.push(
        { id: `${l.id}-fill`, type: 'fill', source: src, paint: { 'fill-color': fill, 'fill-opacity': 1 } },
        { id: `${l.id}-pattern`, type: 'fill', source: src, filter: ['>', ['get', '_c'], 0], paint: { 'fill-pattern': pattern } },
        { id: `${l.id}-line`, type: 'line', source: src, paint: { 'line-color': t.edgeStrong, 'line-width': 1 } },
        { id: `${l.id}-selected`, type: 'line', source: src, filter: ['==', ['get', '_k'], sel], paint: { 'line-color': t.selected, 'line-width': 3 } },
      );
    } else if (l.kind === 'areas' && l.areas) {
      areasLayers(t, l, src, sel, sources, out);
    } else if (l.kind === 'extrusion') {
      sources[src] = { type: 'geojson', data: l.collection };
      const k = l.classCount ?? 1;
      const ramp = sequentialRamp(t, k);
      // The pattern is the extrusion's only paint (MapLibre draws a pattern instead of a colour), so each tile is opaque: fill and ink.
      const pattern = ['match', ['get', '_c'], ...ramp.flatMap((c, i) => [i, patternName(PATTERNS[i], patternInk(t, c), c)]), patternName('plain', t.ink, t.surface)];
      out.push(
        { id: `${l.id}-line`, type: 'line', source: src, paint: { 'line-color': t.edgeStrong, 'line-width': 1 } },
        { id: `${l.id}-extrusion`, type: 'fill-extrusion', source: src, paint: { 'fill-extrusion-pattern': pattern, 'fill-extrusion-height': ['get', '_h'], 'fill-extrusion-base': 0, 'fill-extrusion-opacity': 0.95, 'fill-extrusion-vertical-gradient': true } },
        { id: `${l.id}-selected`, type: 'line', source: src, filter: ['==', ['get', '_k'], sel], paint: { 'line-color': t.selected, 'line-width': 3 } },
      );
    } else if (l.kind === 'lines') {
      sources[src] = { type: 'geojson', data: l.collection };
      const cats = l.categories ?? [];
      const colours = lineColours(t, cats.length);
      out.push({ id: `${l.id}-selected`, type: 'line', source: src, filter: ['==', ['get', '_k'], sel], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': t.selected, 'line-width': ['+', ['get', '_w'], 5] } });
      // One engine layer per category: its own dash (a constant), so the dash never depends on data-driven support.
      (cats.length ? cats : ['']).forEach((_, i) => {
        const dash = DASHES[i];
        out.push({
          id: `${l.id}-lines-${i}`, type: 'line', source: src, filter: ['==', ['get', '_d'], i],
          layout: { 'line-cap': dash ? 'butt' : 'round', 'line-join': 'round' },
          paint: { 'line-color': colours[i], 'line-width': ['get', '_w'], ...(dash ? { 'line-dasharray': [...dash] } : {}) },
        });
      });
    } else if (l.kind === 'heatmap') {
      sources[src] = { type: 'geojson', data: l.collection };
      const ramp = heatRamp(t);
      // The floor is the first stop's own colour at zero alpha, so the edges fade without a grey fringe.
      const [r0, g0, b0] = parseColor(ramp[0]) ?? [0, 0, 0];
      const transparent = `rgba(${r0},${g0},${b0},0)`;
      out.push(
        {
          id: `${l.id}-heat`, type: 'heatmap', source: src, maxzoom: 10,
          paint: {
            'heatmap-weight': ['get', '_w'],
            'heatmap-intensity': ['interpolate', ['linear'], ['zoom'], 0, 1, 9, 3],
            'heatmap-radius': ['interpolate', ['linear'], ['zoom'], 0, 8, 9, 28],
            'heatmap-color': ['interpolate', ['linear'], ['heatmap-density'], 0, transparent, 0.15, ramp[0], 0.35, ramp[1], 0.55, ramp[2], 0.8, ramp[3], 1, ramp[4]],
            'heatmap-opacity': ['interpolate', ['linear'], ['zoom'], 8, 0.9, 10, 0.25],
          },
        },
        {
          id: `${l.id}-points`, type: 'circle', source: src, minzoom: 8,
          paint: { 'circle-color': t.forced ? t.ink : ramp[4], 'circle-radius': 4, 'circle-stroke-color': t.forced ? t.canvas : t.surface, 'circle-stroke-width': 1.5 },
        },
        { id: `${l.id}-selected`, type: 'circle', source: src, minzoom: 8, filter: ['==', ['get', '_k'], sel], paint: { 'circle-color': 'rgba(0,0,0,0)', 'circle-radius': 8, 'circle-stroke-color': t.selected, 'circle-stroke-width': 2.5 } },
      );
    }
    // A layer's zoom range: the engine draws nothing outside it (the shell says which way to zoom).
    if (Object.keys(zoom).length) for (let i = first; i < out.length; i++) Object.assign(out[i], zoom);
  }
  return { version: 8, name: 'geomap', projection: projectionSpec(projection), sources, layers: [...out, ...tops] };
}

/** The steps of a points layer shaded by value, in the kit's sequential ramp. */
export const shadeRamp = (t: MapTokens) => sequentialRamp(t, COLOR_STEPS);

/**
 * A points layer, every way it can be drawn: the drawing in use is visible,
 * the others are kept (hidden) so moving between them is a visibility change,
 * never a new source.
 *  - `icon`: markers (a heading arrow, a hollow ring for no signal; circles for
 *    points that stay put);
 *  - `dot`: small dots, no heading;
 *  - `cluster`: count bubbles from a second, clustered copy of the data
 *    (`overview-<id>`), so the main source stays unclustered for live moves;
 *  - `density`: a heatmap of the main source.
 * The chosen and followed points go into `tops`, over every layer.
 */
function pointsLayers(
  t: MapTokens, l: CanvasLayer, src: string, sel: string, fol: string, mode: PointMode,
  sources: StyleDoc['sources'], out: StyleDoc['layers'], tops: StyleDoc['layers'], zoom: Record<string, number>, heatStep = 0,
) {
  // A recorded track is drawn like a moving point: an arrow on its heading, dimmed across a gap.
  const moving = !!(l.motion || l.raised || l.timeline?.kind === 'track');
  const strategy = l.points ?? (l.cluster ? 'cluster' : 'icon');
  sources[src] = { type: 'geojson', data: l.collection, ...(moving || l.live ? { promoteId: '_k' } : {}) };
  const vis = (on: boolean) => ({ visibility: on ? 'visible' : 'none' });
  const base = t.forced ? t.ink : toneExpr(t);
  const ramp = shadeRamp(t);
  // Shaded by value: the step's colour; a point with no value keeps its tone.
  const tone = l.shaded && !t.forced ? ['match', ['coalesce', ['get', '_cv'], -1], ...ramp.flatMap((c, i) => [i, c]), base] : base;
  const ground = t.forced ? t.canvas : t.surface;
  // Shaded points have a rim in the ramp's strongest step: the lightest steps are close to the land, the rim is not (3:1).
  const rim = l.shaded && !t.forced ? ramp[ramp.length - 1] : ground;
  const open = ['==', ['get', '_o'], 1];
  // Held and dimmed (past the cap, across a gap); a point event fades with age (`_fa`).
  const stale = ['case', ['==', ['get', '_st'], 1], 0.35, ['coalesce', ['get', '_fa'], 1]];
  // While following, the rest of the layer steps back.
  const fade = fol ? ['*', stale, ['case', ['==', ['get', '_k'], fol], 1, 0.35]] : stale;
  const drawn = mode === 'icon' || mode === 'dot';

  if (l.trail && !l.raised) {
    sources[`trail-${l.id}`] = { type: 'geojson', data: { type: 'FeatureCollection', features: [] } };
    out.push({ id: `${l.id}-trail`, type: 'line', source: `trail-${l.id}`, layout: vis(drawn), paint: { 'line-color': t.forced ? t.ink : t.inkMuted, 'line-width': 1.5, 'line-opacity': 0.55 } });
  }
  if (strategy === 'auto' || strategy === 'density') {
    const heat = heatRamp(t);
    const [r0, g0, b0] = parseColor(heat[0]) ?? [0, 0, 0];
    out.push({
      id: `${l.id}-density`, type: 'heatmap', source: src, layout: vis(mode === 'density'),
      paint: {
        'heatmap-weight': 2 ** -heatStep,
        'heatmap-intensity': ['interpolate', ['linear'], ['zoom'], 0, 0.5, 9, 2],
        'heatmap-radius': ['interpolate', ['linear'], ['zoom'], 0, 6, 9, 22],
        'heatmap-color': ['interpolate', ['linear'], ['heatmap-density'], 0, `rgba(${r0},${g0},${b0},0)`, 0.15, heat[0], 0.35, heat[1], 0.55, heat[2], 0.8, heat[3], 1, heat[4]],
        'heatmap-opacity': 0.9,
      },
    });
  }
  if (strategy === 'auto' || strategy === 'cluster') {
    const ov = `overview-${l.id}`;
    // The chosen and followed are drawn on their own (in `tops`), never counted into a bubble.
    const apart = [sel, fol].filter(Boolean);
    const data = apart.length ? { ...l.collection, features: l.collection.features.filter((f) => !apart.includes(f.properties._k)) } : l.collection;
    sources[ov] = { type: 'geojson', data, cluster: true, clusterRadius: 40, clusterMaxZoom: 14 };
    out.push(
      {
        id: `${l.id}-clusters`, type: 'circle', source: ov, filter: ['has', 'point_count'], layout: vis(mode === 'cluster'),
        paint: {
          'circle-color': t.forced ? t.canvas : mix(t.series[0], t.surface, 0.22),
          'circle-stroke-color': t.forced ? t.ink : t.series[0],
          'circle-stroke-width': 1.5,
          'circle-radius': ['step', ['get', 'point_count'], 12, 10, 15, 50, 19, 500, 23],
        },
      },
      {
        // A point on its own between the bubbles: a small dot.
        id: `${l.id}-singles`, type: 'circle', source: ov, filter: ['!', ['has', 'point_count']], layout: vis(mode === 'cluster'),
        paint: { 'circle-color': tone, 'circle-radius': 3.5, 'circle-stroke-color': ground, 'circle-stroke-width': 1 },
      },
    );
  }
  let focus: Json & { type: string };
  if (moving) {
    const height = l.raised ? { 'symbol-height-offset': ['coalesce', ['get', '_a'], 0] } : {};
    const icon = ['case', open, markerName('ring'), ['has', '_hd'], markerName('arrow'), markerName('dot')];
    const layout = {
      'icon-image': icon, 'icon-size': ['/', ['get', '_r'], MARKER_RADIUS], 'icon-rotate': ['coalesce', ['get', '_hd'], 0],
      'icon-rotation-alignment': 'map', 'icon-pitch-alignment': 'viewport', 'icon-allow-overlap': true, 'icon-ignore-placement': true, ...height,
    };
    const dotLayout = { ...layout, 'icon-image': ['case', open, markerName('ring'), markerName('dot')], 'icon-size': 0.55, 'icon-rotate': 0 };
    out.push({
      // Past the cap a point is held and dimmed: a guess is never drawn as fact for long.
      id: `${l.id}-points`, type: 'symbol', source: src, layout: { ...(mode === 'dot' ? dotLayout : layout), ...vis(drawn) },
      paint: { 'icon-color': tone, 'icon-halo-color': rim, 'icon-halo-width': mode === 'dot' ? 1 : 1.5, 'icon-opacity': fade },
    });
    focus = { type: 'symbol', layout, paint: { 'icon-color': tone, 'icon-halo-color': ground, 'icon-halo-width': 1.5, 'icon-opacity': ['case', ['==', ['get', '_st'], 1], 0.35, 1] } };
    // The chosen point's halo: a thin ring well clear of the marker, so the heading arrow still reads inside it,
    // with a rim in the ground colour so it holds over land, sea and other points alike.
    if (sel) tops.push({ id: `${l.id}-selected`, type: 'symbol', source: src, filter: ['==', ['get', '_k'], sel], layout: { ...layout, 'icon-image': markerName('halo'), 'icon-size': ['/', ['max', ['get', '_r'], MARKER_RADIUS], MARKER_RADIUS], 'icon-rotate': 0 }, paint: { 'icon-color': t.selected, 'icon-halo-color': ground, 'icon-halo-width': 1.5, 'icon-opacity': 1 }, ...zoom });
  } else {
    // No signal is a hollow ring in the tone: a shape, so it reads without colour.
    const iconPaint = {
      'circle-color': ['case', open, ground, tone],
      'circle-radius': ['case', open, ['max', ['-', ['get', '_r'], 1], 4], ['get', '_r']],
      'circle-stroke-color': ['case', open, tone, rim],
      'circle-stroke-width': ['case', open, 3, 1.5],
      'circle-opacity': ['*', 0.9, fade],
      'circle-stroke-opacity': fade,
    };
    const dotPaint = { 'circle-color': ['case', open, ground, tone], 'circle-radius': 3, 'circle-stroke-color': ['case', open, tone, rim], 'circle-stroke-width': ['case', open, 1.5, 1], 'circle-opacity': fade, 'circle-stroke-opacity': fade };
    out.push({ id: `${l.id}-points`, type: 'circle', source: src, layout: vis(drawn), paint: mode === 'dot' ? dotPaint : iconPaint });
    focus = { type: 'circle', paint: { ...iconPaint, 'circle-opacity': 1, 'circle-stroke-opacity': 1 } };
    if (sel) tops.push({ id: `${l.id}-selected`, type: 'circle', source: src, filter: ['==', ['get', '_k'], sel], paint: { 'circle-color': 'rgba(0,0,0,0)', 'circle-radius': ['+', ['get', '_r'], 4], 'circle-stroke-color': t.selected, 'circle-stroke-width': 2.5 }, ...zoom });
  }
  // The chosen and followed points, at full strength over everything, whatever the drawing.
  // A moving point's marker goes over its halo (the arrow never sits under the ring); a still point's ring goes over it.
  const keys = [...new Set([fol, sel].filter(Boolean))];
  if (keys.length) tops.splice(tops.length - (sel && !moving ? 1 : 0), 0, { id: `${l.id}-focus`, source: src, filter: ['in', ['get', '_k'], ['literal', keys]], ...focus, ...zoom });
}

/**
 * A `{z}/{x}/{y}` template made absolute against the page (the engine reads
 * tile URLs as given, and a style has no URL of its own to resolve them by).
 * The braces survive (`new URL` would escape them).
 */
export function absoluteTemplate(url: string, base: string = typeof location !== 'undefined' ? location.href : 'http://localhost/'): string {
  const marks = ['{z}', '{x}', '{y}'] as const;
  let u = url;
  marks.forEach((m, i) => { u = u.split(m).join(`__geomap${i}__`); });
  let abs = new URL(u, base).href;
  marks.forEach((m, i) => { abs = abs.split(`__geomap${i}__`).join(m); });
  return abs;
}

/** The pattern images a style names, to register before its tiles are laid out. */
export function patternIds(style: StyleDoc | null): string[] {
  if (!style) return [];
  return [...new Set(JSON.stringify(style.layers).match(/geomap:[a-z-]+:[0-9a-f]{6}(?::[0-9a-f]{6})?/g) ?? [])];
}

/** Every URL the style would fetch: its sources' `url`/`tiles`, glyphs and sprite. */
export function styleUrls(style: StyleDoc & { glyphs?: string; sprite?: string }): string[] {
  const urls: string[] = [];
  for (const s of Object.values(style.sources)) {
    if (typeof s.url === 'string') urls.push(s.url.replace(/^pmtiles:\/\//, ''));
    if (Array.isArray(s.tiles)) urls.push(...(s.tiles as string[]));
    if (typeof s.data === 'string') urls.push(s.data);
  }
  if (style.glyphs) urls.push(style.glyphs);
  if (style.sprite) urls.push(style.sprite);
  return urls;
}

// ---------------------------------------------------------------- tokens off the page

/**
 * Read the tokens through the browser: a probe element inside `host` takes
 * each token as its `color`, and the computed colour is the resolved value
 * (a token written as `var()` or `color-mix()` resolves too). Under forced
 * colours the system colours are read instead.
 */
export function readMapTokens(host: Element, forced = false): MapTokens {
  const doc = host.ownerDocument;
  const probe = doc.createElement('span');
  probe.setAttribute('aria-hidden', 'true');
  probe.style.position = 'absolute';
  probe.style.visibility = 'hidden';
  // No transition on the probe: under reduced motion the kit sets a tiny
  // `transition-duration` on every element, and with the default
  // `transition-property: all` the computed colour would still be the old one.
  probe.style.transition = 'none';
  host.appendChild(probe);
  const view = doc.defaultView;
  const read = (value: string, fallback: string) => {
    probe.style.color = '';
    probe.style.color = value;
    const c = view ? view.getComputedStyle(probe).color : '';
    const rgb = parseColor(c);
    return rgb ? hex(rgb) : fallback;
  };
  const v = (name: string, fallback: string) => read(`var(${name}, ${fallback})`, fallback);
  try {
    if (forced) {
      const canvas = read(FORCED.canvas, '#ffffff'); const ink = read(FORCED.ink, '#000000');
      const muted = read(FORCED.muted, '#808080'); const sel = read(FORCED.selected, '#0000ff');
      return {
        canvas, surface: canvas, sunken: canvas, edge: muted, edgeStrong: ink, ink, inkMuted: muted,
        series: Array(8).fill(ink), tones: Object.fromEntries(TONES.map((n) => [n, ink])), selected: sel, forced: true,
      };
    }
    return {
      canvas: v(TOKEN_VARS.canvas, '#fafafa'),
      surface: v(TOKEN_VARS.surface, '#ffffff'),
      sunken: v(TOKEN_VARS.sunken, '#f2f2f3'),
      edge: v(TOKEN_VARS.edge, '#e4e4e7'),
      edgeStrong: v(TOKEN_VARS.edgeStrong, '#a1a1aa'),
      ink: v(TOKEN_VARS.ink, '#18181b'),
      inkMuted: v(TOKEN_VARS.inkMuted, '#52525b'),
      selected: v(TOKEN_VARS.selected, '#18181b'),
      series: Array.from({ length: 8 }, (_, i) => v(`--chart-${i + 1}`, '#2a6fc9')),
      tones: Object.fromEntries(TONES.map((n) => [n, v(`--tone-${n}-fg`, '#52525b')])),
    };
  } finally {
    probe.remove();
  }
}
