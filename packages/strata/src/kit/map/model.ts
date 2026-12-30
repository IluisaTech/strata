/**
 * `GeoMap`'s data model: the layer props, the classes of a choropleth, the
 * rows of each layer's table, the sentence that describes the map, and the
 * same-origin rule. Pure functions, no React and no map engine, so the shell,
 * the canvas chunk and the tests all read one source of truth.
 *
 * GeoJSON is typed here in the small shape the map reads, so a page needs no
 * GeoJSON type package to use it.
 */

import { distanceKm as distanceKmOf, greatCircle, segmentsFor, straightRoute } from './geodesy';
import type { GeoSource, TrailOptions } from './source-store';
import { toTrack, type GeoMapTrackSample, type Track, type TimelineData } from './timeline';

/** `[longitude, latitude]`, in degrees (GeoJSON order). */
export type LonLat = [number, number];

export interface GeoJsonGeometry {
  type: 'Point' | 'MultiPoint' | 'LineString' | 'MultiLineString' | 'Polygon' | 'MultiPolygon';
  coordinates: unknown;
}

export interface GeoJsonFeature<P = Record<string, unknown>> {
  type: 'Feature';
  id?: string | number;
  properties: P;
  geometry: GeoJsonGeometry | null;
}

export interface GeoJsonCollection<P = Record<string, unknown>> {
  type: 'FeatureCollection';
  features: GeoJsonFeature<P>[];
}

/** One extra column of a layer's table (the name is always the first). */
export interface GeoMapColumn<T> {
  key: string;
  header: string;
  value: (row: T) => string | number | null | undefined;
  /** `right` for numbers. Numbers are right-aligned by default. */
  align?: 'left' | 'right';
}

interface LayerBase<T> {
  /** Unique within the map. */
  id: string;
  /** What the layer is ("Sites", "Open incidents by region"): its table's heading and its legend's name. */
  label: string;
  /**
   * The accessible name of each feature, with its facts ("Ashford: 3 open
   * incidents"). Required: it is the feature's button name on the map and the
   * first column of its table.
   */
  name: (row: T) => string;
  /**
   * More words to find a feature by, beside its name (a callsign, a
   * registration, a code). The map's Find box and the list's filter match both.
   */
  search?: (row: T) => string | readonly string[] | null | undefined;
  /** A stable key per row. Default: the row's `id`, else its index. */
  rowKey?: (row: T) => string;
  /** More columns for the table, after the name. */
  columns?: GeoMapColumn<T>[];
  /**
   * With the map's `time`: the step a row belongs to (an index into
   * `time.steps`). Rows of other steps are left out of the map and the table
   * alike. `null`: the row shows at every step. Areas use `value(f, step)` instead.
   */
  at?: (row: T) => number | null | undefined;
  /**
   * Load the rows from your API as the map moves, instead of `data` (one or
   * the other). The kit calls it when the view settles, aborts stale calls,
   * caches tiles, polls or streams, and keeps the rows on screen until new
   * ones land; the table lists the same rows. See `GeoSource`.
   */
  source?: GeoSource<T>;
  /** Below this zoom the layer is not drawn or loaded; the map says "Zoom in to see …". */
  minZoom?: number;
  /** Above this zoom the layer is not drawn or loaded; the map says "Zoom out to see …". */
  maxZoom?: number;
}

/**
 * How a moving point moves between fixes: the map carries it on along its
 * heading at its speed (dead reckoning) for at most `maxExtrapolateMs`, then
 * holds it and dims it until the next fix. With reduced motion it jumps from
 * fix to fix.
 */
export interface GeoMapMotion<T> {
  /** Degrees true (0 north, 90 east); also turns the marker into an arrow on that heading. */
  heading?: (row: T) => number | null | undefined;
  /** Metres per second over the ground. */
  speed?: (row: T) => number | null | undefined;
  /** When the fix was taken (ms since the epoch). Default: when it arrived. */
  at?: (row: T) => number | null | undefined;
  /** The longest the map carries a point on without a new fix. Default: twice the source's `refreshMs`, at most 10 s. */
  maxExtrapolateMs?: number;
}

/** The fields a points layer reads by default: a `WorldMapPin` has them. */
export interface GeoMapPoint {
  id?: string;
  name?: string;
  lat: number | null;
  lon: number | null;
  weight?: number;
  state?: string;
}

/** Places as points, clustered or sized by a value (graduated). */
export interface GeoMapPointsLayer<T = GeoMapPoint> extends LayerBase<T> {
  kind: 'points';
  data?: readonly T[];
  /** Where a row is. Default: `[row.lon, row.lat]`. `null`: listed, not drawn. */
  position?: (row: T) => LonLat | null;
  /**
   * How the points are drawn. `auto` (default) chooses by how many are in view:
   * density (a heatmap) past 5000, count bubbles that zoom in past 600, small
   * dots past 120, and markers (headings, raised) with names beside them under
   * that. `icon`, `dot`, `cluster` and `density` keep one way at every zoom.
   * The chosen and followed points are always drawn on top as markers.
   */
  points?: PointStrategy;
  /** The same as `points: 'cluster'` (kept for older callers). */
  cluster?: boolean;
  /**
   * Shade each point by a number (altitude, age, load) in five steps of the
   * kit's sequential ramp, as tar1090 shades aircraft by altitude. The value
   * is also a column, and the key names each step, so colour never carries it
   * alone. Give `domain` so a step means the same as the data moves.
   */
  color?: PointColor<T>;
  /** Graduated symbols: a point's area follows this value (its radius the square root). */
  size?: (row: T) => number | null | undefined;
  /** The tone of a point, from a kit status state (`healthy`, `failed`). Its words belong in `name`. */
  state?: (row: T) => string | null | undefined;
  /** Moving things: heading, speed and fix time; see `GeoMapMotion`. */
  motion?: GeoMapMotion<T>;
  /** Metres above the ground: the point is drawn raised (tilt the map to see it), with a stem to the ground. */
  altitude?: (row: T) => number | null | undefined;
  /** Multiply the altitude when drawing it (low flights read better at 5–10×). Default 1. */
  altitudeScale?: number;
  /** Where each point has been: the last N positions or a time window. */
  trail?: TrailOptions;
  /**
   * A recorded track per row (a flight, a vessel, a vehicle): its samples, in
   * any order. The map then has a time bar, and each row is drawn where it
   * was at the time shown: interpolated between samples (an estimate, marked
   * so in its card), not drawn before its first sample or once it has been
   * silent past `trackGapMs`, held and dimmed across a longer gap. Wins over
   * `motion`. `position` (or `lon`/`lat`) is not needed. With `altitude`
   * (any accessor; it is not called for a track) the track is drawn raised at its samples' `alt`, times
   * `altitudeScale`.
   */
  track?: (row: T) => readonly GeoMapTrackSample[] | null | undefined;
  /** A gap between two samples longer than this is shown as uncertain, not bridged. Default: per track, the larger of a minute and four times its median interval. */
  trackGapMs?: number;
  /**
   * A point event's time (an incident, a reading): the map then has a time
   * bar, and the row shows from its time for the map's `timeWindow`, fading
   * with age.
   */
  time?: (row: T) => number | Date | null | undefined;
}

/** How a points layer is drawn; see `GeoMapPointsLayer.points`. */
export type PointStrategy = 'auto' | 'icon' | 'dot' | 'cluster' | 'density';
/** What a points layer actually draws at a moment (`auto` resolved). */
export type PointMode = Exclude<PointStrategy, 'auto'>;

/** A points layer's shade by value. */
export interface PointColor<T = GeoMapPoint> {
  /** The number a point is shaded by; `null` draws it in the layer's own tone. */
  value: (row: T) => number | null | undefined;
  /** What the number is ("Altitude"): the column's header and the key's title. */
  label: string;
  /** The lowest and highest values the steps span. Default: the data's own range. */
  domain?: [number, number];
  format?: (n: number) => string;
}

/** The steps a shade by value is drawn in. */
export const COLOR_STEPS = 5;

export type ChoroplethScale = 'quantile' | 'equal' | number[];

/** Areas filled by class, each class with its own pattern, so colour never carries the class alone. */
export interface GeoMapChoroplethLayer<P = Record<string, unknown>> extends LayerBase<GeoJsonFeature<P>> {
  kind: 'choropleth';
  data?: GeoJsonCollection<P>;
  /**
   * The number a feature is classed by. `null`: no data (drawn plain, listed as
   * "No data"). With the map's `time`, `step` is the step shown; the classes are
   * made over every step, so a class means the same as the slider moves.
   */
  value: (feature: GeoJsonFeature<P>, step?: number) => number | null | undefined;
  /** How many classes, 2–6 (default 5). Ignored when `scale` is a list of breaks. */
  classes?: number;
  /** `quantile` (default), `equal` intervals, or explicit ascending breaks. */
  scale?: ChoroplethScale;
  /** How a value reads in the legend and the table. */
  format?: (n: number) => string;
}

/**
 * Areas raised by a value: the height is the value and each class keeps its
 * pattern on the sides and top, so neither colour nor height carries it alone.
 * The map tilts (45°) when it has one; rotation stays off.
 */
export interface GeoMapExtrusionLayer<P = Record<string, unknown>> extends Omit<GeoMapChoroplethLayer<P>, 'kind'> {
  kind: 'extrusion';
  /** Metres for the highest value. Default: a third of the layer's smaller side. */
  maxHeight?: number;
}

/**
 * Lines: routes, links, pipes. A `category` gets its own dash as well as its
 * own colour (at most four); a `value` sets the width.
 */
export interface GeoMapLinesLayer<P = Record<string, unknown>> extends LayerBase<GeoJsonFeature<P>> {
  kind: 'lines';
  /** `LineString` or `MultiLineString` features. */
  data?: GeoJsonCollection<P>;
  /** A category per line ("Live", "Planned"): its dash, its colour and its words in the key. */
  category?: (feature: GeoJsonFeature<P>) => string | null | undefined;
  /** The line's width follows this value (1.5 to 6 px). */
  value?: (feature: GeoJsonFeature<P>) => number | null | undefined;
  format?: (n: number) => string;
}

/**
 * The density of many points, as lightness (light to dark), not hue. Zoomed in
 * (zoom 8 and closer) the points themselves are drawn and named; at every zoom
 * the table lists them all.
 */
export interface GeoMapHeatmapLayer<T = GeoMapPoint> extends LayerBase<T> {
  kind: 'heatmap';
  data?: readonly T[];
  position?: (row: T) => LonLat | null;
  /** How much a point counts (default 1). */
  weight?: (row: T) => number | null | undefined;
}

/** A connection between two points of another layer, by their keys. */
export interface GeoMapLink {
  id?: string | number;
  from: string | number;
  to: string | number;
}

/**
 * Connections between the points of another layer (`of`), by their keys:
 * network links, flight routes, supply lines. Drawn along the great circle
 * (or straight), raised into an arc with `height`, as wide as `weight`, and in
 * the tone and dash of a kit status `state`, so state never reads by colour
 * alone. A link whose end is not on the map is not drawn, and the map says
 * how many.
 */
export interface GeoMapLinksLayer<T = GeoMapLink> extends LayerBase<T> {
  kind: 'links';
  /** The id of the points layer whose keys `from` and `to` name. */
  of: string;
  data?: readonly T[];
  /** Default: `row.from`. */
  from?: (row: T) => string | number | null | undefined;
  /** Default: `row.to`. */
  to?: (row: T) => string | number | null | undefined;
  /** `great-circle` (default): the shortest way on the globe; `straight`: a straight line on the flat map. */
  route?: 'great-circle' | 'straight';
  /** The arc's height at its middle, in metres; 0 (default) lies flat. */
  height?: number | ((row: T) => number | null | undefined);
  /** The width follows this value (1 to 6 px). */
  weight?: (row: T) => number | null | undefined;
  /** A kit status state: the tone and the dash. */
  state?: (row: T) => string | null | undefined;
  format?: (n: number) => string;
}

/**
 * Tiles you already serve, as an overlay: raster or vector `{z}/{x}/{y}` URLs,
 * or a PMTiles archive, from this origin. Imagery has no rows, so it has no
 * table; say what it shows in `label`.
 */
export interface GeoMapTilesLayer {
  kind: 'tiles';
  id: string;
  label: string;
  /** A `{z}/{x}/{y}` template or a `.pmtiles` URL, on this origin. */
  url: string;
  type?: 'raster' | 'vector';
  /** Vector: the layer inside the tiles to draw (default: the first one the style is told about, `default`). */
  sourceLayer?: string;
  minZoom?: number;
  maxZoom?: number;
  attribution?: string;
  /** Raster opacity, 0 to 1 (default 0.7). */
  opacity?: number;
}

/** One shape of a tiled areas layer, as its index lists it. */
export interface GeoMapAreaEntry {
  /** The id the tiles carry in `idProperty` (a county's FIPS code). */
  id: string;
  /** The area's accessible name ("Cook County, IL"). */
  name: string;
  /** A point inside it: its button, and where Find moves to. */
  at: LonLat;
  /** More words to find it by (a state's postal code). */
  search?: string;
}

/** Area shapes as GeoJSON: polygons, each with a stable id and a name. */
export interface GeoMapAreaGeoJson<P = Record<string, unknown>> {
  geojson: GeoJsonCollection<P>;
  /** The shape's id, which rows join on (`f => f.properties.GEOID`). Ids, not names. */
  id: (feature: GeoJsonFeature<P>) => string | number | null | undefined;
  /** The shape's accessible name, with or without a row. */
  name: (feature: GeoJsonFeature<P>) => string;
}

/**
 * Area shapes as vector tiles: a `.pmtiles` archive on this origin, with the
 * id in a property the engine promotes, so values ride on the feature state
 * and a new value never loads geometry again.
 */
export interface GeoMapAreaTiles {
  /** A `.pmtiles` URL on this origin. */
  pmtiles: string;
  /** The layer inside the tiles ("counties"). */
  sourceLayer: string;
  /** The property holding the id rows join on ("GEOID"). */
  idProperty: string;
  /**
   * Every shape in the tiles. Required: tiles hold only what is in view, so
   * rows that match no shape are counted against this, and Find and the
   * keyboard reach every area through it.
   */
  index: readonly GeoMapAreaEntry[];
}

/**
 * Areas by id: shapes (GeoJSON or vector tiles) and rows come separately and
 * are joined on an id. Shapes with no row draw as "No data"; rows with no
 * shape are counted and said. With `value`, each area is filled by class with
 * the class's pattern (colour never carries the class alone); without it, the
 * areas are outlines only (borders over another layer).
 */
export interface GeoMapAreasLayer<T = Record<string, unknown>, P = Record<string, unknown>> extends Omit<LayerBase<T>, 'name' | 'source' | 'at' | 'rowKey'> {
  kind: 'areas';
  shapes: GeoMapAreaGeoJson<P> | GeoMapAreaTiles;
  /** The rows, joined to the shapes by `rowId`. */
  data?: readonly T[];
  /** A row's area id (the same id the shapes carry). Required with `data`. */
  rowId?: (row: T) => string | number | null | undefined;
  /**
   * The number an area is classed by. `null`: no data. With the map's `time`,
   * `step` is the step shown; the classes are made over every step, so a class
   * means the same as the slider moves. Leave it out for outlines only.
   */
  value?: (row: T, step?: number) => number | null | undefined;
  /** How many classes, 2–6 (default 5). Ignored when `scale` is a list of breaks. */
  classes?: number;
  /** `quantile` (default), `equal` intervals, or explicit ascending breaks. */
  scale?: ChoroplethScale;
  /** How a value reads in the key and the card. */
  format?: (n: number) => string;
  /** Not used: an area's name is its shape's. */
  name?: never;
  source?: never;
  at?: never;
  rowKey?: never;
}

// The layer kinds take their own row type; the map holds a mix.
export type GeoMapLayer =
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  | GeoMapPointsLayer<any> | GeoMapChoroplethLayer<any> | GeoMapExtrusionLayer<any> | GeoMapAreasLayer<any, any> | GeoMapLinesLayer<any> | GeoMapHeatmapLayer<any> | GeoMapLinksLayer<any> | GeoMapTilesLayer;

/** The layers with rows (everything but tile overlays). */
export type GeoMapRowLayer = Exclude<GeoMapLayer, GeoMapTilesLayer>;

/** The step of the map's time slider a layer is drawn at. */
export interface TimeState {
  step: number;
  count: number;
  /** `at` (default): rows of this step; `upTo`: rows of this step and every one before it. */
  mode?: 'at' | 'upTo';
}

/** Status states drawn as a hollow ring instead of a filled dot: no signal is a shape, not only a tone. */
export const NO_SIGNAL: ReadonlySet<string> = new Set(['not-reporting', 'unknown']);

/** The dash per line category, by index: solid, dashed, dotted, dash-dot. `null` is solid. */
export const DASHES: readonly (readonly number[] | null)[] = [null, [4, 2], [1, 1.5], [5, 1.5, 1, 1.5]];

/** A feature chosen on the map or in its table. */
export interface GeoMapSelection {
  layer: string;
  key: string;
}

/** The patterns a choropleth class takes, lightest class first. */
export const PATTERNS = ['plain', 'dots', 'hatch', 'cross', 'dense-dots', 'dense-hatch'] as const;
/** The pattern of an area with no data (short level dashes on the plain surface): no class's pattern, so "No data" never reads as the lowest class. */
export const NO_DATA_PATTERN = 'no-data' as const;
export type PatternKind = (typeof PATTERNS)[number] | typeof NO_DATA_PATTERN;
export const MAX_CLASSES = PATTERNS.length;

/** The class breaks: `breaks[i]` is the lowest value of class `i + 1`. */
export interface Classes {
  breaks: number[];
  count: number;
  min: number;
  max: number;
}

const finite = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/** Class breaks for a set of values. Equal values never make an empty class: duplicate breaks are dropped. */
export function classify(values: readonly (number | null | undefined)[], scale: ChoroplethScale = 'quantile', classes = 5): Classes {
  const v = values.filter(finite).sort((a, b) => a - b);
  const min = v.length ? v[0] : 0;
  const max = v.length ? v[v.length - 1] : 0;
  let breaks: number[];
  if (Array.isArray(scale)) {
    breaks = [...scale].filter(finite).sort((a, b) => a - b).slice(0, MAX_CLASSES - 1);
  } else {
    const k = Math.min(MAX_CLASSES, Math.max(2, Math.round(classes)));
    breaks = [];
    for (let i = 1; i < k; i++) {
      breaks.push(scale === 'equal' ? min + ((max - min) * i) / k : v[Math.min(v.length - 1, Math.floor((v.length * i) / k))] ?? 0);
    }
    breaks = breaks.filter((b, i) => b > min && (i === 0 || b !== breaks[i - 1]));
  }
  return { breaks, count: breaks.length + 1, min, max };
}

/** The class of a value, `-1` for no data. */
export function classOf(value: number | null | undefined, c: Classes): number {
  if (!finite(value)) return -1;
  let i = 0;
  while (i < c.breaks.length && value >= c.breaks[i]) i++;
  return i;
}

/** The words for a class's range ("4 to 10", "42 or more"). */
export function classLabel(i: number, c: Classes, format: (n: number) => string = String): string {
  if (i < 0) return 'No data';
  const lo = i === 0 ? c.min : c.breaks[i - 1];
  const hi = i < c.breaks.length ? c.breaks[i] : null;
  if (hi === null) return i === 0 ? `${format(lo)} to ${format(c.max)}` : `${format(lo)} or more`;
  return `${format(lo)} to under ${format(hi)}`;
}

/** The square-root radius of a graduated point, between `minR` and `maxR` px. */
export function graduatedRadius(value: number | null | undefined, max: number, minR = 4, maxR = 16): number {
  if (!finite(value) || value <= 0 || !(max > 0)) return minR;
  return minR + (maxR - minR) * Math.sqrt(Math.min(value, max) / max);
}

/** A row's key: `rowKey`, else its `id`, else its index. */
export function keyOf<T>(layer: { rowKey?: (row: T) => string }, row: T, index: number): string {
  if (layer.rowKey) return layer.rowKey(row);
  const r = row as { id?: unknown };
  if (r && (typeof r.id === 'string' || typeof r.id === 'number')) return String(r.id);
  const f = row as { properties?: { id?: unknown } };
  if (f && f.properties && (typeof f.properties.id === 'string' || typeof f.properties.id === 'number')) return String(f.properties.id);
  return String(index);
}

/** The default position: `[row.lon, row.lat]` when both are numbers. */
export function defaultPosition(row: unknown): LonLat | null {
  const r = row as { lat?: unknown; lon?: unknown };
  return finite(r?.lon) && finite(r?.lat) && Math.abs(r.lat) <= 90 && Math.abs(r.lon) <= 180 ? [r.lon, r.lat] : null;
}

// ---------------------------------------------------------------- geometry

function eachCoord(g: GeoJsonGeometry | null, fn: (p: LonLat) => void) {
  if (!g) return;
  const walk = (c: unknown): void => {
    if (Array.isArray(c) && c.length >= 2 && finite(c[0]) && finite(c[1])) { fn([c[0], c[1]]); return; }
    if (Array.isArray(c)) c.forEach(walk);
  };
  walk(g.coordinates);
}

export type Bounds = [[number, number], [number, number]];

/** `[[west, south], [east, north]]` around every coordinate, or `null` when there are none. */
export function boundsOf(points: Iterable<LonLat>): Bounds | null {
  let w = Infinity; let s = Infinity; let e = -Infinity; let n = -Infinity;
  for (const [x, y] of points) { w = Math.min(w, x); s = Math.min(s, y); e = Math.max(e, x); n = Math.max(n, y); }
  return w === Infinity ? null : [[w, s], [e, n]];
}

/** A point for a feature's button: the centre of the bounds of its largest ring. */
export function anchorOf(g: GeoJsonGeometry | null): LonLat | null {
  if (!g) return null;
  if (g.type === 'Point') return finite((g.coordinates as number[])[0]) ? [(g.coordinates as number[])[0], (g.coordinates as number[])[1]] : null;
  const rings: LonLat[][] = g.type === 'Polygon' ? [(g.coordinates as LonLat[][])[0]]
    : g.type === 'MultiPolygon' ? (g.coordinates as LonLat[][][]).map((p) => p[0]) : [];
  if (rings.length) {
    const area = (r: LonLat[]) => Math.abs(r.reduce((a, p, i) => { const q = r[(i + 1) % r.length]; return a + p[0] * q[1] - q[0] * p[1]; }, 0));
    const best = rings.reduce((a, b) => (area(b) > area(a) ? b : a));
    const b = boundsOf(best);
    return b ? [(b[0][0] + b[1][0]) / 2, (b[0][1] + b[1][1]) / 2] : null;
  }
  const pts: LonLat[] = [];
  eachCoord(g, (p) => pts.push(p));
  const b = boundsOf(pts);
  return b ? [(b[0][0] + b[1][0]) / 2, (b[0][1] + b[1][1]) / 2] : null;
}

// ---------------------------------------------------------------- the canvas's input

/** What every drawn feature carries, in its GeoJSON `properties`. */
export interface DrawnProps {
  /** The row key. */
  _k: string;
  /** The accessible name. */
  _n: string;
  /** Choropleth class, `-1` no data. */
  _c?: number;
  /** Point radius in px. */
  _r?: number;
  /** Point tone (a kit tone name: success, warning, danger, info, violet, neutral) or `series`. */
  _t?: string;
  /** Point: 1 for a hollow ring (no signal). */
  _o?: number;
  /** Extrusion: height in metres. */
  _h?: number;
  /** Line: category index (its dash and colour). Link: the dash of its state. */
  _d?: number;
  /** Line, link: width in px. Heatmap: weight, 0 to 1. */
  _w?: number;
  /** Moving point: heading, degrees true. */
  _hd?: number;
  /** Point shaded by value: its step, 0 to COLOR_STEPS − 1. */
  _cv?: number;
  /** Moving point: speed, m/s. */
  _sp?: number;
  /** Moving point: when the fix was taken (ms since the epoch); the canvas fills it in on arrival when the layer gives none. */
  _at?: number;
  /** Raised point: metres above the ground (already scaled). Link: the height of its `from` end. */
  _a?: number;
  /** Link: the height of its `to` end. */
  _ab?: number;
  /** Link: the arc's height at its middle, metres. */
  _ap?: number;
  /** Moving point: 1 when it is held and dimmed (past its cap, or across a gap in its track). */
  _st?: number;
  /** Point event: its strength as it ages, 1 (new) to 0.35. */
  _fa?: number;
}

export interface CanvasLayer {
  id: string;
  kind: GeoMapLayer['kind'];
  label: string;
  collection: GeoJsonCollection<DrawnProps>;
  cluster?: boolean;
  /** Points: how they are drawn (`cluster: true` is `cluster`). */
  points?: PointStrategy;
  /** Points: shaded by value (`_cv`). */
  shaded?: boolean;
  /** Choropleth only: how many classes. */
  classCount?: number;
  /** Button anchors per key (areas: the largest ring's centre; lines: the middle of the longest part). */
  anchors?: Record<string, LonLat>;
  /** Lines: the categories, in key order. */
  categories?: string[];
  minZoom?: number;
  maxZoom?: number;
  /** Rows come from a source, or move: the canvas updates the engine in place instead of setting its data again. */
  live?: boolean;
  /** Points: motion, with its cap. */
  motion?: { maxExtrapolateMs: number };
  /** Points: drawn raised (some have an altitude). Links: drawn as raised arcs (some have a height). */
  raised?: boolean;
  /** Points: where each has been. */
  trail?: TrailOptions;
  /** Points: recorded tracks or point events, drawn at the map's time (see `timeline.ts`). */
  timeline?: TimelineData;
  /** Tile overlays. */
  tiles?: { url: string; type: 'raster' | 'vector'; sourceLayer?: string; attribution?: string; opacity?: number };
  /**
   * Areas: the shapes are `collection` (GeoJSON, the same object while the
   * shapes are the same) or `tiles`; each area's class rides on the engine's
   * feature state (`state`, key to class, `-1` no data), so a new value never
   * loads geometry again. `outline`: borders only.
   */
  areas?: { outline: boolean; state: Readonly<Record<string, number>>; names: Readonly<Record<string, string>>; tiles?: { url: string; sourceLayer: string; idProperty: string } };
}

/** One row of a layer's table. */
export interface TableRow {
  key: string;
  name: string;
  cells: Record<string, string | number | null | undefined>;
  /** Choropleth: the class words. Points: whether it is drawn. */
  classLabel?: string;
  located: boolean;
  /** The layer's `search` words for the row, folded (see `fold`). */
  search?: string;
}

export interface PreparedLayer {
  layer: GeoMapLayer;
  canvas: CanvasLayer;
  rows: TableRow[];
  /** Choropleth classes. */
  classes?: Classes;
  /** Points without a position: listed, never dropped. */
  unplaced: TableRow[];
  /** Points drawn as hollow rings (no signal). */
  hollow?: number;
  /** Lines: rows per category, in key order. */
  categoryCounts?: number[];
  /** Points shaded by value: the steps' words, lowest first, and how many points are in each. */
  shades?: { title: string; steps: { label: string; count: number }[] };
  /** Points: each key's drawn position and altitude, for links to reach. */
  ends?: Map<string, { p: LonLat; h: number }>;
  /** Links: the states present, with their tone, dash and count. */
  states?: { state: string; tone: string; dash: number; count: number }[];
  /** Links: how many are not drawn because an end is not on the map. */
  missing?: number;
  /** Points with `track` or `time`: the same data the canvas draws from. */
  timeline?: TimelineData;
  /** Areas: areas per class (lowest first), and areas with no data. */
  classCounts?: number[];
  noData?: number;
  /** Areas: rows whose id matches no shape (counted and said, never dropped silently), with the first few ids. */
  unmatched?: { count: number; ids: string[] };
  /** One clause of the map's description. */
  summary: string;
}

/** Name order, numbers read as numbers ("Site 2" before "Site 10"): the tables and the buttons over the map. */
export const byName = (a: string, b: string) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });

/** Text as search compares it: lower case, accents off, spaces collapsed ("Zürich  Hbf" → "zurich hbf"). */
export const fold = (t: string) => t.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();

/** A layer's `search` accessor as a row's folded words (none when it has none). */
function searchWords(fn: ((row: unknown) => string | readonly string[] | null | undefined) | undefined): (row: unknown) => { search?: string } {
  if (!fn) return () => ({});
  return (row) => {
    const v = fn(row);
    const words = (Array.isArray(v) ? v : [v]).filter((w): w is string => typeof w === 'string' && !!w.trim()).map(fold);
    return words.length ? { search: words.join(' ') } : {};
  };
}

/**
 * How well a row matches a folded query: 3 a whole word of its name or search
 * words, 2 the start of one, 1 inside one, 0 not at all. Every word of the
 * query must match; the row's score is its weakest word's.
 */
export function matchScore(row: Pick<TableRow, 'name' | 'search'>, query: string): number {
  const q = fold(query);
  if (!q) return 0;
  const words = `${fold(row.name)} ${row.search ?? ''}`.split(/[\s,;:/()|·-]+/).filter(Boolean);
  const hay = `${fold(row.name)} ${row.search ?? ''}`;
  let worst = 3;
  for (const t of q.split(' ')) {
    let best = 0;
    if (words.includes(t)) best = 3;
    else if (words.some((w) => w.startsWith(t))) best = 2;
    else if (hay.includes(t)) best = 1;
    if (!best) return 0;
    worst = Math.min(worst, best);
  }
  return worst;
}

/** A Find result: the feature, its layer's label, and whether it can be shown on the map. */
export interface FoundFeature {
  layer: string;
  key: string;
  name: string;
  layerLabel: string;
  located: boolean;
}

/** The most results the Find box lists; more matches ask for a longer query. */
export const FIND_LIMIT = 50;

/**
 * The features matching a query across every layer with a table, best first
 * (whole word, then start of a word, then inside one; then located first,
 * then name order). An empty query finds nothing.
 */
export function findFeatures(prepared: readonly PreparedLayer[], query: string, limit = FIND_LIMIT): { found: FoundFeature[]; more: number } {
  const hits: (FoundFeature & { score: number })[] = [];
  for (const p of prepared) {
    if (p.layer.kind === 'tiles') continue;
    for (const r of p.rows) {
      const score = matchScore(r, query);
      if (score) hits.push({ layer: p.layer.id, key: r.key, name: r.name, layerLabel: p.layer.label, located: r.located, score });
    }
  }
  hits.sort((a, b) => b.score - a.score || Number(b.located) - Number(a.located) || byName(a.name, b.name));
  return { found: hits.slice(0, limit).map(({ score: _s, ...f }) => f), more: Math.max(0, hits.length - limit) };
}

/** A layer that cannot be drawn honestly: the shell shows this instead of the map. */
export class LayerError extends Error {}

/**
 * Tone of a kit status state, by the same reading as `status.ts`. The shell
 * passes the kit's map in (`toneOf`); the canvas chunk never imports it.
 */
export type ToneOf = (state: string) => string | undefined;

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** Kilometres along a line's coordinates (haversine). */
export function lineLengthKm(g: GeoJsonGeometry | null): number {
  if (!g) return 0;
  const parts: LonLat[][] = g.type === 'LineString' ? [g.coordinates as LonLat[]] : g.type === 'MultiLineString' ? (g.coordinates as LonLat[][]) : [];
  let km = 0;
  for (const p of parts) for (let i = 1; i < p.length; i++) km += haversine(p[i - 1], p[i]);
  return km;
}

function haversine([lon1, lat1]: LonLat, [lon2, lat2]: LonLat): number {
  const r = Math.PI / 180;
  const a = Math.sin(((lat2 - lat1) * r) / 2) ** 2 + Math.cos(lat1 * r) * Math.cos(lat2 * r) * Math.sin(((lon2 - lon1) * r) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(a)));
}

/** The point halfway along the longest part of a line: its button's anchor. */
export function lineMidpoint(g: GeoJsonGeometry | null): LonLat | null {
  if (!g) return null;
  const parts: LonLat[][] = g.type === 'LineString' ? [g.coordinates as LonLat[]] : g.type === 'MultiLineString' ? (g.coordinates as LonLat[][]) : [];
  const ok = parts.filter((p) => Array.isArray(p) && p.length >= 2);
  if (!ok.length) return null;
  const len = (p: LonLat[]) => lineLengthKm({ type: 'LineString', coordinates: p });
  const best = ok.reduce((a, b) => (len(b) > len(a) ? b : a));
  let left = len(best) / 2;
  for (let i = 1; i < best.length; i++) {
    const d = haversine(best[i - 1], best[i]);
    if (d >= left && d > 0) {
      const t = left / d;
      return [best[i - 1][0] + (best[i][0] - best[i - 1][0]) * t, best[i - 1][1] + (best[i][1] - best[i - 1][1]) * t];
    }
    left -= d;
  }
  return best[best.length - 1];
}

/** Whether a row shows at the map's time step. */
function inStep(at: ((row: never) => number | null | undefined) | undefined, row: unknown, time: TimeState | undefined): boolean {
  if (!time || !at) return true;
  const s = (at as (r: unknown) => number | null | undefined)(row);
  if (!finite(s)) return true;
  return time.mode === 'upTo' ? s <= time.step : s === time.step;
}

/** What `prepareLayer` reads besides the layer: rows a source loaded, and the ends links reach. */
export interface PrepareContext {
  /** A source layer's rows (from its store). */
  rows?: readonly unknown[];
  /** Points layers prepared so far, by id: the ends a links layer reaches. */
  ends?: ReadonlyMap<string, ReadonlyMap<string, { p: LonLat; h: number }>>;
}

/** The longest a point is carried on without a fix: twice the refresh, at most 10 s. */
export const MAX_EXTRAPOLATE_MS = 10_000;

/** The dash of a link's state: solid (fine, or no state), dashed (warning), dotted (danger), dash-dot (anything else). Indexes into `DASHES`. */
export function linkDashOf(tone: string | undefined, hasState: boolean): number {
  if (!hasState || tone === 'success') return 0;
  if (tone === 'warning') return 1;
  if (tone === 'danger') return 2;
  return 3;
}

/** The words for a link dash in the key. */
export const LINK_DASH_WORDS = ['Solid', 'Dashed', 'Dotted', 'Dash-dot'] as const;

function rowsFor(layer: GeoMapRowLayer, ctx: PrepareContext | undefined): unknown {
  if (layer.source && layer.data !== undefined) throw new LayerError(`Layer "${layer.id}" has both data and a source; give it one or the other.`);
  if (layer.source) {
    const rows = ctx?.rows ?? [];
    if (layer.kind === 'choropleth' || layer.kind === 'extrusion' || layer.kind === 'lines') return { type: 'FeatureCollection', features: rows };
    return rows;
  }
  if (layer.data === undefined) throw new LayerError(`Layer "${layer.id}" has neither data nor a source.`);
  return layer.data;
}

/** Prepare every layer: points first, so links can reach their ends; the result keeps the given order. */
export function prepareLayers(layers: readonly GeoMapLayer[], toneOf: ToneOf = () => undefined, time?: TimeState, rowsOfLayer: (id: string) => readonly unknown[] | undefined = () => undefined): PreparedLayer[] {
  const ids = new Set<string>();
  for (const l of layers) {
    if (!l || typeof l.id !== 'string' || !l.id) throw new LayerError('Every map layer needs an id.');
    if (ids.has(l.id)) throw new LayerError(`Two layers have the id "${l.id}"; each needs its own.`);
    ids.add(l.id);
  }
  const ends = new Map<string, ReadonlyMap<string, { p: LonLat; h: number }>>();
  const out = new Map<string, PreparedLayer>();
  for (const l of layers) {
    if (l.kind === 'links') continue;
    const p = prepareLayer(l, toneOf, time, { rows: rowsOfLayer(l.id) });
    if (p.ends) ends.set(l.id, p.ends);
    out.set(l.id, p);
  }
  for (const l of layers) if (l.kind === 'links') out.set(l.id, prepareLayer(l, toneOf, time, { rows: rowsOfLayer(l.id), ends }));
  return layers.map((l) => out.get(l.id)!);
}

/** Normalise one layer for the canvas and the table, and check the rules a caller can break. */
export function prepareLayer(layer: GeoMapLayer, toneOf: ToneOf = () => undefined, time?: TimeState, ctx?: PrepareContext): PreparedLayer {
  if (!layer || typeof layer.id !== 'string' || !layer.id) throw new LayerError('Every map layer needs an id.');
  if (layer.kind === 'tiles') return prepareTiles(layer);
  if (layer.kind === 'areas') return prepareAreas(layer, time);
  if (typeof layer.name !== 'function') throw new LayerError(`Layer "${(layer as { id: string }).id}" has no name function, so its features would have no accessible name.`);
  const cols = layer.columns ?? [];
  const cellsOf = (row: unknown) => Object.fromEntries(cols.map((c) => [c.key, (c.value as (r: unknown) => string | number | null | undefined)(row)]));
  const searchOf = searchWords(layer.search as ((row: unknown) => string | readonly string[] | null | undefined) | undefined);
  const at = layer.at as ((row: never) => number | null | undefined) | undefined;
  const rowsIn = rowsFor(layer, ctx);
  const zoomRange = { ...(finite(layer.minZoom) ? { minZoom: layer.minZoom } : {}), ...(finite(layer.maxZoom) ? { maxZoom: layer.maxZoom } : {}) };
  const live = !!layer.source;

  if (layer.kind === 'links') return prepareLinks(layer, rowsIn as readonly unknown[], toneOf, time, ctx, cellsOf, zoomRange, searchOf);

  if (layer.kind === 'points' || layer.kind === 'heatmap') {
    const data = (rowsIn as readonly unknown[]).filter((r) => inStep(at, r, time));
    const trackOf = layer.kind === 'points' ? layer.track as ((r: unknown) => readonly GeoMapTrackSample[] | null | undefined) | undefined : undefined;
    const timeOfRow = layer.kind === 'points' && !trackOf ? layer.time as ((r: unknown) => number | Date | null | undefined) | undefined : undefined;
    const tracks = trackOf ? new Map<string, Track>() : null;
    const times = timeOfRow ? new Map<string, number>() : null;
    // A recorded track wins over live motion: the map draws it at the time shown, not carried on from a fix.
    const motion = layer.kind === 'points' && !trackOf ? layer.motion : undefined;
    const altitude = layer.kind === 'points' ? layer.altitude : undefined;
    const color = layer.kind === 'points' ? layer.color as PointColor<unknown> | undefined : undefined;
    const cvs = color ? data.map((r) => color.value(r)) : [];
    const finiteCv = cvs.filter(finite);
    const dom: [number, number] | null = color
      ? (color.domain && finite(color.domain[0]) && finite(color.domain[1]) && color.domain[1] > color.domain[0] ? color.domain : finiteCv.length ? [Math.min(...finiteCv), Math.max(...finiteCv)] : null)
      : null;
    const stepOf = (v: unknown) => (dom && finite(v) ? (dom[1] > dom[0] ? Math.min(COLOR_STEPS - 1, Math.max(0, Math.floor(((v - dom[0]) / (dom[1] - dom[0])) * COLOR_STEPS))) : 0) : -1);
    const shadeCounts = Array.from({ length: COLOR_STEPS }, () => 0);
    const scale = layer.kind === 'points' && finite(layer.altitudeScale) && layer.altitudeScale > 0 ? layer.altitudeScale : 1;
    const ends = new Map<string, { p: LonLat; h: number }>();
    const pos = (layer.position ?? defaultPosition) as (r: unknown) => LonLat | null;
    const amount = layer.kind === 'points' ? layer.size : layer.weight;
    const sizes = amount ? data.map((r) => amount(r)) : [];
    const maxSize = Math.max(0, ...sizes.filter(finite));
    const rows: TableRow[] = [];
    const features: GeoJsonFeature<DrawnProps>[] = [];
    let hollow = 0;
    data.forEach((row, i) => {
      const key = keyOf(layer, row, i);
      const name = layer.name(row);
      let p = pos(row);
      const tr = trackOf ? toTrack(trackOf(row), layer.kind === 'points' && finite(layer.trackGapMs) && layer.trackGapMs > 0 ? layer.trackGapMs : undefined) : null;
      if (tr) { tracks!.set(key, tr); if (!p) p = [tr.x[tr.x.length - 1], tr.y[tr.y.length - 1]]; } else if (trackOf) p = null;
      if (times) {
        const v = timeOfRow!(row);
        const ms = v instanceof Date ? v.getTime() : v;
        if (finite(ms)) times.set(key, ms);
      }
      // A track's altitude is its samples' at the time shown (the card says it), not a value of the row.
      const hd = motion?.heading?.(row as never); const sp = motion?.speed?.(row as never); const alt = trackOf ? undefined : altitude?.(row as never);
      const moving = {
        ...(motion?.heading ? { heading: finite(hd) ? Math.round((((hd % 360) + 360) % 360)) : null } : {}),
        ...(motion?.speed ? { speed: finite(sp) ? sp : null } : {}),
        ...(altitude && !trackOf ? { altitude: finite(alt) ? alt : null } : {}),
      };
      rows.push({ key, name, cells: { ...(layer.kind === 'heatmap' && amount ? { weight: sizes[i] ?? null } : {}), ...moving, ...(color ? { shade: finite(cvs[i]) ? cvs[i] as number : null } : {}), ...cellsOf(row) }, located: !!p, ...searchOf(row) });
      if (!p) return;
      if (layer.kind === 'heatmap') {
        const w = amount ? (finite(sizes[i]) && maxSize > 0 ? Math.max(0, sizes[i] as number) / maxSize : 0) : 1;
        features.push({ type: 'Feature', properties: { _k: key, _n: name, _w: w }, geometry: { type: 'Point', coordinates: p } });
        return;
      }
      const state = layer.state ? layer.state(row as never) : (row as GeoMapPoint)?.state;
      const open = !!state && NO_SIGNAL.has(state);
      if (open) hollow++;
      const props: DrawnProps = { _k: key, _n: name, _r: layer.size ? graduatedRadius(sizes[i], maxSize) : 6, _t: (state && toneOf(state)) || 'series', _o: open ? 1 : 0 };
      if (color) { const st = stepOf(cvs[i]); props._cv = st; if (st >= 0) shadeCounts[st]++; }
      if (motion) {
        const t = motion.at?.(row as never);
        if (finite(hd)) props._hd = ((hd % 360) + 360) % 360;
        if (finite(sp) && sp >= 0) props._sp = sp;
        if (finite(t)) props._at = t;
      }
      let h = 0;
      if (finite(alt) && alt > 0) { h = alt * scale; props._a = h; }
      ends.set(key, { p, h });
      features.push({ type: 'Feature', properties: props, geometry: { type: 'Point', coordinates: p } });
    });
    const unplaced = rows.filter((r) => !r.located);
    const tail = unplaced.length ? `; ${unplaced.length} without a location, listed` : '';
    let summary: string;
    if (layer.kind === 'heatmap') {
      const densest = densestOf(features);
      summary = `${layer.label}: ${plural(rows.length, 'point')}${densest ? `; densest around ${densest}` : ''}${tail}`;
    } else if (tracks) {
      summary = `${layer.label}: ${plural(tracks.size, 'recorded track')}${tail}`;
    } else if (times) {
      summary = `${layer.label}: ${plural(times.size, 'event')}${tail}`;
    } else {
      summary = `${layer.label}: ${motion ? `${rows.length} tracked` : plural(rows.length, 'place')}${hollow ? `; ${hollow} not reporting` : ''}${tail}`;
    }
    // A raised track (with `altitude`) is drawn at its samples' altitudes, scaled; a flat one at the ground.
    const timeline: TimelineData | undefined = tracks ? { kind: 'track', tracks, altScale: altitude ? scale : 0 } : times ? { kind: 'event', times, windowMs: 0 } : undefined;
    const refresh = layer.source?.refreshMs;
    const cap = motion ? Math.max(0, finite(motion.maxExtrapolateMs) ? motion.maxExtrapolateMs : Math.min(MAX_EXTRAPOLATE_MS, finite(refresh) && refresh > 0 ? 2 * Math.max(1000, refresh) : MAX_EXTRAPOLATE_MS)) : 0;
    // A track's trail is drawn from its samples (the map's `trailLength`), so its source is always there.
    const trail = layer.kind === 'points' && layer.trail ? layer.trail : tracks ? {} : undefined;
    const strategy: PointStrategy | undefined = layer.kind === 'points' ? (layer.points ?? (layer.cluster ? 'cluster' : 'auto')) : undefined;
    const fmtCv = color?.format ?? ((n: number) => String(Math.round(n)));
    const shades = color && dom ? {
      title: color.label,
      steps: shadeCounts.map((count, i) => {
        const lo = dom[0] + ((dom[1] - dom[0]) * i) / COLOR_STEPS; const hi = dom[0] + ((dom[1] - dom[0]) * (i + 1)) / COLOR_STEPS;
        return { label: `${fmtCv(lo)} to ${fmtCv(hi)}`, count };
      }),
    } : undefined;
    return {
      layer, rows, unplaced, summary, hollow, ...(layer.kind === 'points' ? { ends } : {}), ...(shades ? { shades } : {}), ...(timeline ? { timeline } : {}),
      canvas: {
        id: layer.id, kind: layer.kind, label: layer.label, cluster: strategy === 'cluster', collection: { type: 'FeatureCollection', features },
        ...(strategy ? { points: strategy } : {}),
        ...(color ? { shaded: true } : {}),
        ...zoomRange,
        ...(live || motion || timeline ? { live: true } : {}),
        ...(motion ? { motion: { maxExtrapolateMs: cap } } : {}),
        ...(altitude ? { raised: true } : {}),
        ...(trail ? { trail } : {}),
        ...(timeline ? { timeline } : {}),
      },
    };
  }

  if (layer.kind === 'lines') {
    const every: GeoJsonFeature[] = (rowsIn as GeoJsonCollection | undefined)?.features ?? [];
    const feats = every.filter((f: GeoJsonFeature) => inStep(at, f, time));
    const catOf = (f: GeoJsonFeature) => (layer.category ? layer.category(f) ?? '' : '');
    // Categories (and so dashes) come from every step, so a category keeps its dash as the slider moves.
    const categories = layer.category ? [...new Set(every.map(catOf).filter((c: string) => c))].sort(byName) as string[] : [];
    if (categories.length > DASHES.length) throw new LayerError(`Layer "${layer.id}" has ${categories.length} categories; a line map tells at most ${DASHES.length} apart by dash.`);
    const values = layer.value ? feats.map((f: GeoJsonFeature) => layer.value!(f)) : [];
    const maxV = Math.max(0, ...values.filter(finite));
    const rows: TableRow[] = [];
    const anchors: Record<string, LonLat> = {};
    const counts = categories.map(() => 0);
    let longest: TableRow | null = null; let longestKm = -1;
    const features = feats.map((f: GeoJsonFeature, i: number) => {
      const key = keyOf(layer, f, i);
      const name = layer.name(f);
      const c = catOf(f);
      const d = c ? categories.indexOf(c) : -1;
      if (d >= 0) counts[d]++;
      const km = lineLengthKm(f.geometry);
      const v = layer.value ? values[i] : undefined;
      const row: TableRow = { key, name, cells: { ...(layer.category ? { category: c || null } : {}), ...(layer.value ? { value: v ?? null } : {}), length: km, ...cellsOf(f) }, located: !!f.geometry, ...searchOf(f) };
      rows.push(row);
      if (km > longestKm) { longestKm = km; longest = row; }
      const a = lineMidpoint(f.geometry);
      if (a) anchors[key] = a;
      const w = layer.value ? (finite(v) && maxV > 0 ? 1.5 + 4.5 * Math.sqrt(Math.max(0, v) / maxV) : 1.5) : 2.5;
      return { type: 'Feature' as const, properties: { _k: key, _n: name, _d: Math.max(0, d), _w: w }, geometry: f.geometry };
    });
    const lg = longest as TableRow | null;
    const byCat = categories.length ? `; ${categories.map((c, i) => `${counts[i]} ${c.toLowerCase()}`).filter((_, i) => counts[i] > 0).join(', ')}` : '';
    return {
      layer, rows, unplaced: rows.filter((r) => !r.located), categoryCounts: counts,
      summary: `${layer.label}: ${plural(rows.length, 'line')}${byCat}${lg ? `; longest ${lg.name}` : ''}`,
      canvas: { id: layer.id, kind: 'lines', label: layer.label, anchors, categories, collection: { type: 'FeatureCollection', features }, ...zoomRange, ...(live ? { live: true } : {}) },
    };
  }

  if (layer.kind === 'choropleth' || layer.kind === 'extrusion') {
    const feats: GeoJsonFeature[] = (rowsIn as GeoJsonCollection | undefined)?.features ?? [];
    const step = time?.step;
    const values = feats.map((f: GeoJsonFeature) => layer.value(f, step));
    // With time, the classes are made over every step, so a class means the same as the slider moves.
    const pool = time ? Array.from({ length: time.count }, (_, s) => feats.map((f: GeoJsonFeature) => layer.value(f, s))).flat() : values;
    const classes = classify(pool, layer.scale, layer.classes);
    const fmt = layer.format ?? ((n: number) => String(Math.round(n * 100) / 100));
    const rows: TableRow[] = [];
    const anchors: Record<string, LonLat> = {};
    let maxH = 0;
    if (layer.kind === 'extrusion') {
      const b = boundsOf((function* () { for (const f of feats) { const pts: LonLat[] = []; eachCoord(f.geometry, (p) => pts.push(p)); yield* pts; } })());
      const side = b ? Math.min((b[1][0] - b[0][0]) * 111_320 * Math.cos((((b[0][1] + b[1][1]) / 2) * Math.PI) / 180), (b[1][1] - b[0][1]) * 110_574) : 0;
      maxH = layer.maxHeight ?? Math.max(1000, side / 3);
    }
    const top = Math.max(0, ...pool.filter(finite));
    const features: GeoJsonFeature<DrawnProps>[] = feats.map((f: GeoJsonFeature, i: number) => {
      const key = keyOf(layer, f, i);
      const c = classOf(values[i], classes);
      const name = layer.name(f);
      rows.push({ key, name, cells: { value: values[i] ?? null, ...cellsOf(f) }, classLabel: classLabel(c, classes, fmt), located: !!f.geometry, ...searchOf(f) });
      const a = anchorOf(f.geometry);
      if (a) anchors[key] = a;
      const v = values[i];
      const props: DrawnProps = { _k: key, _n: name, _c: c };
      if (layer.kind === 'extrusion') props._h = finite(v) && top > 0 ? Math.max(0, v) / top * maxH : 0;
      return { type: 'Feature', properties: props, geometry: f.geometry };
    });
    let hi: TableRow | null = null;
    rows.forEach((r, i) => { if (finite(values[i]) && (!hi || (values[i] as number) > (hi.cells.value as number))) hi = r; });
    const t = hi as TableRow | null;
    const how = layer.kind === 'extrusion' ? ', height by value' : '';
    const summary = `${layer.label}: ${plural(rows.length, 'area')} in ${plural(classes.count, 'class', 'classes')}${how}${t ? `; highest ${t.name}` : ''}`;
    return {
      layer, rows, unplaced: rows.filter((r) => !r.located), classes, summary,
      canvas: { id: layer.id, kind: layer.kind, label: layer.label, classCount: classes.count, anchors, collection: { type: 'FeatureCollection', features }, ...zoomRange, ...(live ? { live: true } : {}) },
    };
  }
  throw new LayerError(`Layer "${(layer as { id: string }).id}" has a kind this map does not draw yet.`);
}

function prepareTiles(layer: GeoMapTilesLayer): PreparedLayer {
  if (typeof layer.label !== 'string' || !layer.label) throw new LayerError(`Tile layer "${layer.id}" needs a label: imagery has no rows, so the label is all it says.`);
  if (typeof layer.url !== 'string' || !layer.url) throw new LayerError(`Tile layer "${layer.id}" has no url.`);
  const opacity = finite(layer.opacity) ? Math.max(0, Math.min(1, layer.opacity)) : 0.7;
  return {
    layer, rows: [], unplaced: [], summary: `${layer.label}: tiles`,
    canvas: {
      id: layer.id, kind: 'tiles', label: layer.label, collection: { type: 'FeatureCollection', features: [] },
      ...(finite(layer.minZoom) ? { minZoom: layer.minZoom } : {}), ...(finite(layer.maxZoom) ? { maxZoom: layer.maxZoom } : {}),
      tiles: { url: layer.url, type: layer.type ?? 'raster', ...(layer.sourceLayer ? { sourceLayer: layer.sourceLayer } : {}), ...(layer.attribution ? { attribution: layer.attribution } : {}), opacity },
    },
  };
}

// ---------------------------------------------------------------- areas by id

/** An areas layer's shapes, normalised once per shapes object: the canvas keeps the same collection while they last. */
interface ShapeBook { keys: string[]; names: string[]; search: (string | undefined)[]; anchors: Record<string, LonLat>; collection: GeoJsonCollection<DrawnProps> }
const shapeBooks = new WeakMap<object, ShapeBook>();
const NO_SHAPES: GeoJsonCollection<DrawnProps> = { type: 'FeatureCollection', features: [] };
const same = (a: readonly unknown[], b: readonly unknown[]) => a.length === b.length && a.every((x, i) => x === b[i]);

/** The shapes' ids, names and button points; the same book (and collection) back while they have not changed. */
export function areaShapes<P>(layer: { id: string; shapes: GeoMapAreaGeoJson<P> | GeoMapAreaTiles }): ShapeBook {
  const sh = layer.shapes as GeoMapAreaGeoJson | GeoMapAreaTiles;
  const tiled = 'pmtiles' in sh;
  const owner: object = tiled ? sh.index : sh.geojson;
  if (!owner || (tiled ? !Array.isArray(sh.index) : !Array.isArray(sh.geojson?.features))) {
    throw new LayerError(tiled ? `Areas layer "${layer.id}" has tiles but no index: give every shape's id, name and a point inside it.` : `Areas layer "${layer.id}" has no GeoJSON features.`);
  }
  const keys: string[] = []; const names: string[] = []; const search: (string | undefined)[] = [];
  if (tiled) {
    for (const e of sh.index) { keys.push(e?.id === undefined || e?.id === null ? '' : String(e.id)); names.push(e?.name); search.push(e?.search ? fold(e.search) : undefined); }
  } else {
    if (typeof sh.id !== 'function' || typeof sh.name !== 'function') throw new LayerError(`Areas layer "${layer.id}": its shapes need an id and a name function.`);
    for (const f of sh.geojson.features) { const id = sh.id(f); keys.push(id === undefined || id === null ? '' : String(id)); names.push(sh.name(f)); search.push(undefined); }
  }
  const seen = new Set<string>();
  keys.forEach((k, i) => {
    if (!k) throw new LayerError(`Areas layer "${layer.id}": shape ${i + 1} has no id, so no row can join it.`);
    if (seen.has(k)) throw new LayerError(`Areas layer "${layer.id}": two shapes have the id "${k}"; each needs its own.`);
    if (typeof names[i] !== 'string' || !names[i]) throw new LayerError(`Areas layer "${layer.id}": shape "${k}" has no name, so it would have no accessible name.`);
    seen.add(k);
  });
  const had = shapeBooks.get(owner);
  if (had && same(had.keys, keys) && same(had.names, names) && same(had.search, search)) return had;
  const anchors: Record<string, LonLat> = {};
  let collection = NO_SHAPES;
  if (tiled) {
    sh.index.forEach((e, i) => { if (Array.isArray(e.at) && finite(e.at[0]) && finite(e.at[1])) anchors[keys[i]] = [e.at[0], e.at[1]]; });
  } else {
    const features = sh.geojson.features.map((f, i): GeoJsonFeature<DrawnProps> => {
      const a = anchorOf(f.geometry);
      if (a) anchors[keys[i]] = a;
      return { type: 'Feature', properties: { _k: keys[i], _n: names[i] }, geometry: f.geometry };
    });
    collection = { type: 'FeatureCollection', features };
  }
  const book: ShapeBook = { keys, names, search, anchors, collection };
  shapeBooks.set(owner, book);
  return book;
}

/** How many unmatched ids the map names before "and N more". */
export const UNMATCHED_NAMED = 5;

function prepareAreas(layer: GeoMapAreasLayer<unknown, unknown>, time: TimeState | undefined): PreparedLayer {
  if (typeof layer.label !== 'string' || !layer.label) throw new LayerError(`Areas layer "${layer.id}" needs a label.`);
  if (!layer.shapes || typeof layer.shapes !== 'object') throw new LayerError(`Areas layer "${layer.id}" has no shapes.`);
  const sh = layer.shapes as GeoMapAreaGeoJson | GeoMapAreaTiles;
  if ('pmtiles' in sh) {
    if (typeof sh.pmtiles !== 'string' || !/\.pmtiles(\?|#|$)/.test(sh.pmtiles)) throw new LayerError(`Areas layer "${layer.id}": its tiles must be a .pmtiles URL.`);
    if (!sh.sourceLayer || !sh.idProperty) throw new LayerError(`Areas layer "${layer.id}": its tiles need a sourceLayer and an idProperty.`);
  }
  const data = layer.data ?? [];
  if (data.length && typeof layer.rowId !== 'function') throw new LayerError(`Areas layer "${layer.id}" has rows but no rowId, so they cannot join the shapes.`);
  const book = areaShapes(layer as GeoMapAreasLayer);
  const keySet = new Set(book.keys);
  const byId = new Map<string, unknown>();
  const missed: string[] = []; let unmatched = 0;
  for (const row of data) {
    const id = layer.rowId!(row);
    const k = id === undefined || id === null ? '' : String(id);
    if (!k || !keySet.has(k)) { unmatched++; if (k && missed.length < UNMATCHED_NAMED) missed.push(k); continue; }
    if (byId.has(k)) throw new LayerError(`Areas layer "${layer.id}": two rows have the id "${k}"; give each area one row (time steps go through value(row, step)).`);
    byId.set(k, row);
  }
  const outline = typeof layer.value !== 'function';
  const step = time?.step;
  const valueOf = (k: string, s?: number) => { const r = byId.get(k); return r === undefined || outline ? null : layer.value!(r, s); };
  const values = book.keys.map((k) => valueOf(k, step));
  // With time, the classes are made over every step, so a class means the same as the slider moves.
  const pool = outline ? [] : time ? Array.from({ length: time.count }, (_, s) => book.keys.map((k) => valueOf(k, s))).flat() : values;
  const classes = outline ? undefined : classify(pool, layer.scale, layer.classes);
  const fmt = layer.format ?? ((n: number) => String(Math.round(n * 100) / 100));
  const cols = layer.columns ?? [];
  const searchOf = searchWords(layer.search as ((row: unknown) => string | readonly string[] | null | undefined) | undefined);
  const state: Record<string, number> = {};
  const counts = classes ? Array.from({ length: classes.count }, () => 0) : [];
  let noData = 0; let hi = -1;
  const rows: TableRow[] = book.keys.map((key, i) => {
    const row = byId.get(key);
    const v = values[i];
    const cells: TableRow['cells'] = { ...(outline ? {} : { value: finite(v) ? v : null }), ...Object.fromEntries(cols.map((c) => [c.key, row === undefined ? null : (c.value as (r: unknown) => string | number | null | undefined)(row)])) };
    const words = [book.search[i], row === undefined ? undefined : searchOf(row).search].filter(Boolean).join(' ');
    const out: TableRow = { key, name: book.names[i], cells, located: !!book.anchors[key], ...(words ? { search: words } : {}) };
    if (classes) {
      const c = classOf(v, classes);
      state[key] = c;
      if (c < 0) noData++; else counts[c]++;
      out.classLabel = classLabel(c, classes, fmt);
      if (finite(v) && (hi < 0 || v > (values[hi] as number))) hi = i;
    }
    return out;
  });
  const count = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString('en-US')} ${n === 1 ? one : many}`;
  const lost = unmatched ? `; ${count(unmatched, 'row')} ${unmatched === 1 ? 'matches' : 'match'} no area${missed.length ? ` (${missed.join(', ')}${unmatched > missed.length ? ', …' : ''})` : ''}` : '';
  const summary = classes
    ? `${layer.label}: ${count(rows.length, 'area')} in ${plural(classes.count, 'class', 'classes')}${hi >= 0 ? `; highest ${book.names[hi]}` : ''}${noData ? `; ${noData.toLocaleString('en-US')} with no data` : ''}${lost}`
    : `${layer.label}: ${count(rows.length, 'area')}, outlines${lost}`;
  const zoomRange = { ...(finite(layer.minZoom) ? { minZoom: layer.minZoom } : {}), ...(finite(layer.maxZoom) ? { maxZoom: layer.maxZoom } : {}) };
  const names = Object.fromEntries(book.keys.map((k, i) => [k, book.names[i]]));
  const tiles = 'pmtiles' in sh ? { url: sh.pmtiles, sourceLayer: sh.sourceLayer, idProperty: sh.idProperty } : undefined;
  return {
    layer, rows, unplaced: rows.filter((r) => !r.located), summary,
    ...(classes ? { classes, classCounts: counts, noData } : {}),
    ...(unmatched ? { unmatched: { count: unmatched, ids: missed } } : {}),
    canvas: {
      id: layer.id, kind: 'areas', label: layer.label, collection: book.collection, anchors: book.anchors,
      ...(classes ? { classCount: classes.count } : {}), ...zoomRange,
      areas: { outline, state, names, ...(tiles ? { tiles } : {}) },
    },
  };
}

/** The most segments a raised arc is cut into (and the fewest, so its dash reads). */
const ARC_SEGMENTS = { min: 24, max: 64 } as const;

function prepareLinks(
  layer: GeoMapLinksLayer<unknown>, data: readonly unknown[], toneOf: ToneOf, time: TimeState | undefined, ctx: PrepareContext | undefined,
  cellsOf: (row: unknown) => Record<string, string | number | null | undefined>, zoomRange: { minZoom?: number; maxZoom?: number },
  searchOf: (row: unknown) => { search?: string } = () => ({}),
): PreparedLayer {
  const ends = ctx?.ends?.get(layer.of);
  if (!ends) throw new LayerError(`Links layer "${layer.id}" joins the points of "${layer.of}", which is not a points layer on this map.`);
  const at = layer.at as ((row: never) => number | null | undefined) | undefined;
  const rowsIn = data.filter((r) => inStep(at, r, time));
  const fromOf = layer.from ?? ((r: unknown) => (r as GeoMapLink)?.from);
  const toOf = layer.to ?? ((r: unknown) => (r as GeoMapLink)?.to);
  const weights = layer.weight ? rowsIn.map((r) => layer.weight!(r)) : [];
  const maxW = Math.max(0, ...weights.filter(finite));
  const rows: TableRow[] = [];
  const anchors: Record<string, LonLat> = {};
  const features: GeoJsonFeature<DrawnProps>[] = [];
  const states = new Map<string, { state: string; tone: string; dash: number; count: number }>();
  let missing = 0; let raised = false;
  rowsIn.forEach((row, i) => {
    const key = keyOf(layer, row, i);
    const name = layer.name(row);
    const fk = fromOf(row); const tk = toOf(row);
    const a = fk === null || fk === undefined ? undefined : ends.get(String(fk));
    const b = tk === null || tk === undefined ? undefined : ends.get(String(tk));
    const state = layer.state ? layer.state(row) : undefined;
    const tone = (state && toneOf(state)) || undefined;
    const dash = linkDashOf(tone, !!state);
    const w = layer.weight ? (finite(weights[i]) && maxW > 0 ? 1 + 5 * Math.sqrt(Math.max(0, weights[i] as number) / maxW) : 1) : 2;
    const km = a && b ? distanceKmOf(a.p, b.p) : null;
    rows.push({
      key, name, located: !!(a && b), ...searchOf(row),
      cells: { from: fk ?? null, to: tk ?? null, ...(state ? { state } : {}), ...(layer.weight ? { weight: weights[i] ?? null } : {}), length: km, ...cellsOf(row) },
    });
    if (state) {
      const s = states.get(state) ?? { state, tone: tone ?? 'neutral', dash, count: 0 };
      s.count++; states.set(state, s);
    }
    if (!a || !b) { missing++; return; }
    const apex = typeof layer.height === 'function' ? layer.height(row) : layer.height;
    const ap = finite(apex) && apex > 0 ? apex : 0;
    const route = layer.route === 'straight' ? straightPath(a.p, b.p) : greatCirclePath(a.p, b.p, ap > 0 || a.h > 0 || b.h > 0);
    if (ap > 0 || a.h > 0 || b.h > 0) raised = true;
    const props: DrawnProps = { _k: key, _n: name, _w: w, _d: dash, _t: tone ?? 'series' };
    if (ap > 0) props._ap = ap;
    if (a.h > 0 || b.h > 0) { props._a = a.h; props._ab = b.h; }
    features.push({ type: 'Feature', properties: props, geometry: { type: 'LineString', coordinates: route } });
    anchors[key] = route[Math.floor(route.length / 2)];
  });
  const shown = rows.length - missing;
  const byState = [...states.values()].sort((x, y) => byName(x.state, y.state));
  const counts = byState.length ? `; ${byState.map((s) => `${s.count} ${s.state.replace(/-/g, ' ')}`).join(', ')}` : '';
  const lost = missing ? `; ${missing} not drawn (an end is not on the map)` : '';
  return {
    layer, rows, unplaced: [], states: byState, missing,
    summary: `${layer.label}: ${plural(shown, 'link')}${counts}${lost}`,
    canvas: {
      id: layer.id, kind: 'links', label: layer.label, anchors, collection: { type: 'FeatureCollection', features }, ...zoomRange,
      ...(raised ? { raised: true } : {}), ...(layer.source ? { live: true } : {}),
    },
  };
}

function greatCirclePath(a: LonLat, b: LonLat, raised: boolean): LonLat[] {
  const n = segmentsFor(distanceKmOf(a, b));
  return greatCircle(a, b, raised ? Math.max(ARC_SEGMENTS.min, Math.min(ARC_SEGMENTS.max, n)) : n);
}
function straightPath(a: LonLat, b: LonLat): LonLat[] {
  const [p, q] = straightRoute(a, b);
  return Array.from({ length: ARC_SEGMENTS.min + 1 }, (_, i) => [p[0] + ((q[0] - p[0]) * i) / ARC_SEGMENTS.min, p[1] + ((q[1] - p[1]) * i) / ARC_SEGMENTS.min] as LonLat);
}

/** The name of the point with the most others near it (a tenth of the layer's extent), the heavier on a tie. */
function densestOf(features: GeoJsonFeature<DrawnProps>[]): string | null {
  const pts = features.map((f) => ({ p: f.geometry!.coordinates as LonLat, w: f.properties._w ?? 1, n: f.properties._n }));
  if (!pts.length) return null;
  const b = boundsOf(pts.map((x) => x.p))!;
  const r = Math.max(b[1][0] - b[0][0], b[1][1] - b[0][1], 1e-6) / 10;
  let best = pts[0]; let bestScore = -1;
  for (const a of pts) {
    let score = 0;
    for (const o of pts) if (Math.abs(o.p[0] - a.p[0]) <= r && Math.abs(o.p[1] - a.p[1]) <= r) score += o.w;
    if (score > bestScore || (score === bestScore && a.w > best.w)) { best = a; bestScore = score; }
  }
  return best.n;
}

/** The map's description: one clause per layer, generated from the data. */
export function describeMap(prepared: PreparedLayer[]): string {
  if (!prepared.length) return 'Nothing is on the map.';
  return `${prepared.map((p) => p.summary).join('. ')}.`;
}

/** The bounds around every drawn feature. */
export function layersBounds(layers: CanvasLayer[]): Bounds | null {
  const pts: LonLat[] = [];
  for (const l of layers) {
    if (l.kind === 'areas') {
      // Areas: their shapes' bounds, kept per collection (a new value does not walk the geometry again); tiles: the index's points.
      const b = l.areas?.tiles ? boundsOf(Object.values(l.anchors ?? {})) : collectionBounds(l.collection);
      if (b) pts.push(...b);
      continue;
    }
    for (const f of l.collection.features) eachCoord(f.geometry, (p) => pts.push(p));
  }
  return boundsOf(pts);
}

const boundsBook = new WeakMap<object, Bounds | null>();
function collectionBounds(c: GeoJsonCollection<DrawnProps>): Bounds | null {
  if (!boundsBook.has(c)) {
    const pts: LonLat[] = [];
    for (const f of c.features) eachCoord(f.geometry, (p) => pts.push(p));
    boundsBook.set(c, boundsOf(pts));
  }
  return boundsBook.get(c) ?? null;
}

// ---------------------------------------------------------------- the origin rule

/** The credit the shipped world basemap carries (Natural Earth, public domain). */
export const WORLD_ATTRIBUTION = 'Natural Earth';

/** The world archive's deepest zoom. */
export const WORLD_MAX_ZOOM = 5;

/**
 * The world basemap that ships with the package
 * (`@iluisa/strata/assets/basemap-world.pmtiles`: land, lakes and country
 * borders, z0–5, about 0.6 MB, no labels). The app's bundler serves the file,
 * so it stays on this origin:
 *
 *   import worldUrl from '@iluisa/strata/assets/basemap-world.pmtiles?url';
 *   <GeoMap basemap={worldBasemap(worldUrl)} … />
 *
 * The URL goes through the same off-origin refusal as any other basemap.
 */
export function worldBasemap(url: string): { pmtiles: string; attribution: string; maxZoom: number } {
  // The archive holds zooms 0 to 5: the map's own moves stop a little past that, where the coast still reads.
  return { pmtiles: url, attribution: WORLD_ATTRIBUTION, maxZoom: WORLD_MAX_ZOOM };
}

/**
 * Whether a URL is served from this page's own origin. The map loads tiles,
 * archives and its worker from the same origin only: no third-party tile host,
 * nothing that calls home. A relative URL is same-origin by definition.
 */
export function isSameOrigin(url: string, base: string = typeof location !== 'undefined' ? location.href : 'http://localhost/'): boolean {
  try {
    const u = new URL(url, base);
    if (u.protocol === 'data:' || u.protocol === 'blob:') return true;
    return u.origin === new URL(base).origin;
  } catch {
    return false;
  }
}
