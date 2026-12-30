/**
 * `GeoMap`: data on real geography (sites, assets, areas), on tiles served
 * from your own origin, named and described for screen readers.
 *
 * **Setup, three parts, each logged in development when missing** (`setup.ts`):
 * pass `workerUrl` (with Vite,
 * `import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url'`),
 * import `@iluisa/strata/css/geomap.css` once, and choose a `basemap`
 * (`worldBasemap(url)` for the world archive in the package, or `"none"`).
 *
 * This file is the light shell: the props, Find, the app's own ⋯ actions,
 * the generated description, what is said when a feature is chosen, and the
 * loading, empty and failed states. The engine (MapLibre GL JS + PMTiles) is
 * in `GeoMapCanvas`, a chunk that loads only when a map is shown.
 *
 * Rules it keeps:
 *  - **Named.** The map is a `<figure>` named by its title and described by a
 *    sentence generated from the layers ("Sites: 14 places; 2 without a
 *    location, listed."). Every layer needs a `name` for each feature: it is
 *    the feature's button name and what Find matches.
 *  - **No table on screen.** The route to any feature without the map is
 *    Find (every layer's names and `search` words, and a source's own
 *    `search` for what is not loaded: hits in view first, then elsewhere;
 *    choosing one elsewhere moves there and chooses it once it loads); the map's surface is
 *    described by a hidden summary of what is in view (each layer's count and
 *    the names nearest the centre), said again once the map settles while focus is in it; a chosen
 *    feature's values are said ("DLH4 chosen: Flights. Heading 357°, speed 252 m/s.").
 *    A place with no coordinates is listed under the map, never dropped.
 *  - **Colour never carries meaning alone.** Area classes take a pattern as
 *    well as a fill (extrusions on their sides too), line categories a dash,
 *    a heatmap's density is lightness, and a point with no signal is a hollow
 *    ring; the key draws the same.
 *  - **Time.** With `time`, a slider (arrow keys, Home, End) and a Play button
 *    step the layers through the steps. Play stops at the end and never runs
 *    by itself; with reduced motion the map changes without fading.
 *  - **Same origin.** A basemap archive or worker URL off this origin is
 *    refused before the engine loads. Nothing calls home.
 *  - **Keyboard.** The map surface is one Tab stop (arrows move, plus and
 *    minus zoom; with 3D, Shift and the arrows turn and tilt); the features
 *    in view follow as buttons in name order, then the controls.
 *  - **Live data.** A layer with a `source` loads for the view as it settles;
 *    its rows stay on screen until new ones land. Its state shows over the
 *    map: a bar while a load takes more than 300 ms, a failure with Retry
 *    (the last rows kept), "Zoom in to see …" with a button, and the time of
 *    the last update once the data is stale.
 *  - **Chosen.** The chosen point is ringed and named over everything, in
 *    every drawing (taken out of a bubble), and its card is docked at the top
 *    left: `renderSelected` draws the app's own, else the kit's (name, values,
 *    Follow). Escape or Close puts it away; a keyboard choice moves focus in.
 *  - **Follow.** `followId` keeps a point in the centre; the user's own pan
 *    or Escape ends it (`onFollowChange(null)`), and the change is said.
 *  - **Dense views.** A click or tap chooses the feature under it; with
 *    several there, a menu lists them, nearest first. The keyboard's route is
 *    Find.
 *  - **Points by density.** A points layer draws what is in view the
 *    clearest way (`points: 'auto'`): density, count bubbles, dots, then
 *    markers with their names; the chosen and followed are always on top.
 *  - **Actions.** The kit adds no menu of its own; `actions` (say, Download
 *    CSV with `geoMapCsv`) puts a ⋯ menu at the end of the head.
 */
import { Component, lazy, Suspense, useCallback, useEffect, useId, useMemo, useReducer, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { Button } from '../Button';
import { MoreHorizontal } from 'lucide-react';
import { ContextMenu, Menu, type MenuEntry } from '../Menu';
import { Slider } from '../Slider';
import { StateMessage } from '../StateMessage';
import { STATUS, type StatusState } from '../status';
import {
  classLabel, describeMap, findFeatures, isSameOrigin, keyOf, LayerError, prepareLayers,
  type GeoMapLayer, type GeoMapSelection, type LonLat, type PreparedLayer, type TimeState,
} from './model';
import type { Basemap, Projection } from './style';
import type { CanvasApi, GeoMapView, View3d } from './GeoMapCanvas';
import type { LegendLayer } from './Legend';
import { viewBBox } from './geodesy';
import { rowFactList, rowFacts } from './facts';
import { isFindShortcut, MapFind } from './MapFind';
import { MapCard } from './MapCard';
import { coordsText, mapMenuHeading, mapMenuItems, type MapMenuFeature } from './MapMenu';
import { SourceStore, type GeoLoadArgs, type GeoSearchHit, type GeoSource, type GeoUpdate, type GeoView, type SourceState } from './source-store';
import { densityOf, extentOf, speedFor, TimeClock } from './timeline';
import { TimeBar, timeWords } from './TimeBar';
import { TrackEstimate } from './TrackEstimate';
import { geoMapCssLoaded, reportGeoMapSetup } from './setup';
import type { TimeRange, TimeZoneChoice } from '../datetime/timeRange';
import { resolveTime, zoneOf } from '../datetime/timeRange';

export type { GeoMapView, View3d };

const Canvas = lazy(() => import('./GeoMapCanvas'));

export interface GeoMapProps {
  /** The map's name: its caption, and its accessible name. */
  title: string;
  /** Keep the title for assistive technology only (a panel header already shows it). */
  hideTitle?: boolean;
  /** The heading level of the title. */
  as?: 'h2' | 'h3' | 'h4';
  /** The layers, lowest first. Every layer has a `name` for its features. */
  layers: GeoMapLayer[];
  /**
   * Choose one; left out, it is `none` and development says so.
   * `none`: no tiles, the layers on a plain surface; works offline.
   * `worldBasemap(url)`: the world archive in the package
   * (`import url from '@iluisa/strata/assets/basemap-world.pmtiles?url'`).
   * `{ pmtiles: url }`: a PMTiles archive served from this origin (vector, with
   * `earth`, `water`, `roads` and `boundaries` layers; or `type: 'raster'`).
   */
  basemap?: Basemap;
  /** Where the map opens: fitted to the layers (default) or a centre and zoom. */
  view?: GeoMapView;
  /**
   * The app's own actions (say, "Download CSV" with `geoMapCsv`): a ⋯ menu at
   * the end of the head, named "<title>: more". Without them there is no menu.
   */
  actions?: MenuEntry[];
  /** The feature chosen, on the map, from Find or from the click chooser. */
  selected?: GeoMapSelection | null;
  /** Choosing a feature. Without it features still have names but choose nothing. */
  onSelect?: (s: GeoMapSelection) => void;
  /** The layers' data is still coming. */
  loading?: boolean;
  /** The layers' data could not be read: the thrown value. */
  error?: unknown;
  onRetry?: () => void;
  /** What to say when no layer has a feature. */
  emptyMessage?: string;
  /** The map's height (a CSS length). Default `24rem`. */
  height?: string;
  /**
   * The engine's worker, served from this origin (with Vite:
   * `import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url'`).
   * Without it the engine looks beside its own module, which most bundlers do
   * not serve (a blank map); development logs an error.
   */
  workerUrl?: string;
  /**
   * A time slider: the layers' `at(row)` (points, heatmap, lines) or
   * `value(feature, step)` (areas) are read at the step shown.
   */
  time?: GeoMapTime;
  /**
   * Keep this point (a points layer's row key) in the centre as it moves.
   * Controlled: the map calls `onFollowChange(null)` when the user pans or
   * presses Escape, and `onFollowChange(key)` from its Follow buttons.
   */
  followId?: string | number | null;
  onFollowChange?: (key: string | null) => void;
  /** Tilt and turn: `true`, or the tilt and turn it opens at and the most tilt (default 60°). On by itself for raised links, points with altitude and extrusions. */
  view3d?: boolean | View3d;
  /** `flat` (default), `globe`, or `auto`: a globe below zoom 3, flat closer in. */
  projection?: Projection;
  /** The Find box in the head (on by default): names and each layer's `search` words. `false` leaves it out. */
  search?: boolean;
  /**
   * The chosen feature's card, docked at the map's top left (a sheet at the
   * bottom of a narrow map): the app's own content, with the kit's frame,
   * Close and Escape. Without it the kit's card shows the name, the values and
   * Follow; `false` shows no card (the ring and the said values stay).
   */
  renderSelected?: ((feature: GeoMapChosen, actions: GeoMapCardActions) => ReactNode) | false;
  /**
   * The layers hidden (controlled), by id: not drawn, not in Find, not in the
   * summary or the click chooser. With `onLayersChange` the Layers panel and
   * the right-click menu switch them.
   */
  hiddenLayers?: readonly string[];
  /** The layers hidden at first (uncontrolled). */
  defaultHiddenLayers?: readonly string[];
  onLayersChange?: (hidden: string[]) => void;
  /** The Layers panel (the key, and a checkbox per layer when there are two or more) at the bottom left; `false` leaves it out. */
  layersPanel?: boolean;
  /** The Layers panel open at first. Default: open on a map 32rem wide and 36rem tall or larger, folded on a smaller
   * one. While a card is open the panel folds, and comes back when the card closes. */
  defaultLayersOpen?: boolean;
  /** The right-click menu (also a long press, Shift+F10 or the context-menu key on the map); `false` leaves the browser's own. */
  contextMenu?: boolean;
  /** The app's own rows for the right-click menu at a point, drawn as their own group above the map's. */
  contextActions?: (at: GeoMapContextAt) => MenuEntry[];
  /**
   * Recorded tracks and point events (a layer's `track` or `time`): the moment
   * shown, ms since the epoch; `null` is live (now, when the data reaches it),
   * else the end of the data. Controlled with `onTimeAtChange`. Named `timeAt`
   * because `time` is the stepped slider.
   */
  timeAt?: number | null;
  /** The moment shown at first (uncontrolled). Default: the end of the data, live when it reaches now. */
  defaultTimeAt?: number | null;
  /**
   * A moment chosen on the time bar (a drag ends, a step, a key, Pause, Back
   * to live as `null`); not called every frame while it plays. Bind it to the
   * URL (`useUrlState`) so a link opens at the same moment.
   */
  onTimeAtChange?: (t: number | null) => void;
  /** The span the time bar shows (relative or ISO ends, as `TimeRangePicker` keeps them). Default: the data's extent. */
  timeRange?: TimeRange;
  /** A new span from the bar's range picker. With `timeRange` controlled; without it the bar keeps its own. */
  onTimeRangeChange?: (range: TimeRange) => void;
  /** The time bar, shown by itself when a layer has `track` or `time`; `false` leaves it out (the layers are drawn at `timeAt`). */
  timeline?: boolean;
  /** Point events show for this long after their time, fading (ms). Default: a twelfth of the data's span, at least a minute. */
  timeWindow?: number;
  /** How much of each track's past is drawn behind it (ms); `null` all of it. Default 0: only the chosen and followed tracks show theirs. */
  trailLength?: number | null;
  /** The zone the time bar reads and shows times in: `'browser'` (default), `'UTC'` or an IANA id. */
  timeZone?: TimeZoneChoice;
  className?: string;
}

/** Where the right-click menu was opened: the point, and what is drawn under it (nearest first). */
export interface GeoMapContextAt {
  lngLat: LonLat;
  features: (GeoMapSelection & { name: string; layerLabel: string })[];
}

/** The chosen feature, as its card is drawn from it. */
export interface GeoMapChosen {
  layer: string;
  key: string;
  name: string;
  /** The layer's label ("Flights"). */
  layerLabel: string;
  /** The layer's own row (a GeoJSON feature for areas), as the app passed it or its source loaded it. */
  row: unknown;
  /** Its values in words, one by one ("Heading 92°", "Speed 231 m/s"), as said when it is chosen. */
  facts: string[];
}

/** What a card can do. */
export interface GeoMapCardActions {
  /** Put the card away (the feature stays chosen). */
  close: () => void;
  /** Start or stop following it: a moving point, with `onFollowChange`. */
  follow?: () => void;
  isFollowing: boolean;
}

export interface GeoMapTime {
  /** The steps' names, in order ("Jan", "Feb"): the slider's words and the visible label. */
  steps: string[];
  /** The step shown (controlled). */
  value?: number;
  /** The first step shown (uncontrolled). Default: the last step. */
  defaultValue?: number;
  onChange?: (step: number) => void;
  /** `at` (default): rows of the step; `upTo`: rows of the step and every one before. */
  mode?: 'at' | 'upTo';
}

/** How long Play holds each step. */
export const PLAY_MS = 1000;
/** Tracks and events: data this close to now can be followed live. */
export const LIVE_WITHIN_MS = 120_000;
/** The time bar's histogram: how many parts the span is cut into. */
export const DENSITY_BINS = 96;

/** A stored range in instants (ms), or null when an end does not read (relative ends against now). */
function resolveSpan(r: TimeRange, zone: string): { min: number; max: number } | null {
  const min = resolveTime(r.from, false, { zone })?.toDate().getTime();
  const max = resolveTime(r.to, true, { zone })?.toDate().getTime();
  return min !== undefined && max !== undefined && Number.isFinite(min) && Number.isFinite(max) && max > min ? { min, max } : null;
}
/** A load shorter than this shows no bar. */
export const LOADING_AFTER_MS = 300;

/** The most rows the click chooser lists; past it, "Zoom in here". */
export const CHOOSER_MAX = 12;

/** A Find option's value: the layer and the key, apart. */
const SEP = '\u001f';

/** How long Find waits after a keystroke before asking the sources' `search`. */
export const SEARCH_DEBOUNCE_MS = 250;
/** A result's second line: its layer and where it is first (the line truncates, and the detail is what may be cut). */
export const findSublabel = (f: { layerLabel: string; where: 'here' | 'elsewhere' | 'none'; detail?: string }): string =>
  `${f.layerLabel}, ${f.where === 'here' ? 'in view' : f.where === 'elsewhere' ? 'elsewhere' : 'no location'}${f.detail ? ` · ${f.detail}` : ''}`;

/** How long a hit chosen elsewhere may take to load before Find says it was not found. */
export const FIND_GIVE_UP_MS = 10000;
/** The most rows Find lists (loaded and searched together). */
export const FIND_MAX = 50;
/** The click chooser's width (the kit menu's `w-56`) and a row's height, to place it inside the frame. */
export const CHOOSER_W = 224;
const CHOOSER_ROW = 32;

/** Whether a point is in a view's box (`[west, south, east, north]`), across the antimeridian too. */
export function inBBox(p: LonLat, [w, s, e, n]: readonly [number, number, number, number] | readonly number[]): boolean {
  if (p[1] < s || p[1] > n) return false;
  const east = e < w ? e + 360 : e;
  if (east - w >= 360) return true;
  let x = p[0];
  while (x < w) x += 360;
  while (x > w + 360) x -= 360;
  return x <= east;
}

/**
 * Where the click chooser opens (viewport px): just right of the click, else
 * left of it, and held inside the map's frame so it never hangs past it.
 */
export function chooserPlace(at: { x: number; y: number }, frame: { left: number; top: number; right: number; bottom: number } | undefined, rows: number): { x: number; y: number } {
  const gap = 12;
  const h = 36 + CHOOSER_ROW * rows;
  let x = at.x + gap;
  let y = at.y - 16;
  if (!frame) return { x, y };
  if (x + CHOOSER_W > frame.right - 8) x = at.x - gap - CHOOSER_W;
  x = Math.max(frame.left + 8, Math.min(x, frame.right - 8 - CHOOSER_W));
  y = Math.max(frame.top + 8, Math.min(y, frame.bottom - 8 - h));
  return { x, y };
}

/** A prepared feature's position: a point's coordinates, else its button's anchor. */
function rowPosition(p: PreparedLayer, key: string): LonLat | null {
  const ft = p.canvas.collection.features.find((f) => f.properties._k === key);
  if (ft?.geometry?.type === 'Point') return ft.geometry.coordinates as LonLat;
  return p.canvas.anchors?.[key] ?? null;
}

/** The layer's own row for a key: from its source's rows, else its `data` (rows, or a GeoJSON collection's features). */
function rawOf(layer: GeoMapLayer, key: string, loaded: readonly unknown[] | undefined): unknown {
  if (layer.kind === 'areas') return layer.data && layer.rowId ? layer.data.find((r) => { const id = layer.rowId!(r); return id !== null && id !== undefined && String(id) === key; }) : undefined;
  const d = loaded ?? (layer as { data?: unknown }).data;
  const rows: readonly unknown[] = Array.isArray(d) ? d : d && typeof d === 'object' && Array.isArray((d as { features?: unknown }).features) ? (d as { features: unknown[] }).features : [];
  for (let i = 0; i < rows.length; i++) if (keyOf(layer as { rowKey?: (r: unknown) => string }, rows[i], i) === key) return rows[i];
  return undefined;
}

/** "A, B and C". */
const andList = (xs: string[]) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);
const capital = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);

/** One row in Find: a loaded match, or a source's hit. */
interface FindItem {
  layer: string;
  key: string;
  name: string;
  layerLabel: string;
  /** In the view, somewhere else, or nowhere (a row with no location). */
  where: 'here' | 'elsewhere' | 'none';
  detail?: string;
  at?: LonLat;
  /** Not loaded: from a source's `search`. */
  remote: boolean;
}

/** Where loads start before the map has said what it shows (and in the list). */
const WORLD: GeoView = { bbox: [-180, -85, 180, 85], zoom: 1, center: [0, 20] };

/** A kit status state's tone; anything else draws in the first series colour. */
const toneOf = (state: string) => (STATUS as Record<string, { tone: string } | undefined>)[state as StatusState]?.tone;

class CanvasBoundary extends Component<{ onError: (e: unknown) => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  componentDidCatch(error: unknown) { this.props.onError(error); }
  render() { return this.state.failed ? null : this.props.children; }
}
// Assigned, not declared with the class keyword for statics: the compiled
// sheet's Tailwind scan reads that keyword in `dist` as a utility class.
Object.assign(CanvasBoundary, { getDerivedStateFromError: () => ({ failed: true }) });

type Store = SourceStore<unknown>;

/**
 * One store per layer with a `source`, kept while the layer keeps its id and
 * zoom range. The store reads the layer's latest source through a proxy, so an
 * inline `source={{ load }}` written anew each render never restarts it.
 */
function useSources(layers: GeoMapLayer[], first: GeoView) {
  const latest = useRef(layers);
  latest.current = layers;
  const stores = useRef(new Map<string, { sig: string; store: Store; off: () => void }>());
  const view = useRef(first);
  const [version, bump] = useReducer((n: number) => n + 1, 0);
  useEffect(() => {
    const keep = new Set<string>();
    let changed = false;
    for (const l of layers) {
      if (!l || l.kind === 'tiles' || !l.source) continue;
      const sig = `${l.minZoom ?? ''}|${l.maxZoom ?? ''}`;
      keep.add(l.id);
      const have = stores.current.get(l.id);
      if (have?.sig === sig) continue;
      if (have) { have.off(); have.store.destroy(); }
      const id = l.id;
      const cur = () => { const x = latest.current.find((y) => y?.id === id); return x && x.kind !== 'tiles' ? x : undefined; };
      const src = () => cur()?.source as GeoSource<unknown> | undefined;
      const proxy: GeoSource<unknown> = {
        get load() { const s = src(); return s?.load ? (a: GeoLoadArgs) => s.load!(a) : undefined; },
        get subscribe() { const s = src(); return s?.subscribe ? (v: GeoView, push: (u: GeoUpdate<unknown>) => void) => s.subscribe!(v, push) : undefined; },
        get refreshMs() { return src()?.refreshMs; },
        get tiled() { return src()?.tiled; },
        get debounceMs() { return src()?.debounceMs; },
        get staleAfterMs() { return src()?.staleAfterMs; },
      };
      const store: Store = new SourceStore(proxy, {
        keyOf: (row, i) => { const x = cur(); return x ? keyOf(x as { rowKey?: (r: unknown) => string }, row, i) : String(i); },
        minZoom: l.minZoom, maxZoom: l.maxZoom,
      });
      const off = store.subscribe(bump);
      store.setView(view.current);
      stores.current.set(id, { sig, store, off });
      changed = true;
    }
    for (const [id, s] of stores.current) if (!keep.has(id)) { s.off(); s.store.destroy(); stores.current.delete(id); changed = true; }
    if (changed) bump();
  }, [layers]);
  useEffect(() => () => {
    for (const s of stores.current.values()) { s.off(); s.store.destroy(); }
    stores.current.clear();
  }, []);
  const setView = useCallback((v: GeoView) => {
    view.current = v;
    for (const s of stores.current.values()) s.store.setView(v);
  }, []);
  const stateOf = useCallback((id: string): SourceState<unknown> | undefined => stores.current.get(id)?.store.getState(), []);
  const retry = useCallback((id: string) => stores.current.get(id)?.store.retry(), []);
  return { setView, stateOf, retry, version };
}

/** The bar a slow load shows, once it has taken `LOADING_AFTER_MS`. */
function LoadingBar() {
  const [shown, setShown] = useState(false);
  useEffect(() => { const t = setTimeout(() => setShown(true), LOADING_AFTER_MS); return () => clearTimeout(t); }, []);
  return shown ? <span data-geomap-part="loading-bar" aria-hidden="true" /> : null;
}

/** A layer's data state, as the chips over the map say it. */
interface LayerStatus {
  id: string;
  label: string;
  loading: boolean;
  error: unknown;
  zoom: 'in' | 'out' | null;
  /** The zoom the button goes to. */
  zoomTo?: number;
  staleSince: number | null;
}

const clock = (t: number) => new Date(t).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', second: '2-digit' });
const statusWords = (s: LayerStatus) => [
  s.error !== null && s.error !== undefined ? `${s.label} could not load; showing the last rows` : '',
  s.zoom ? `Zoom ${s.zoom} to see ${s.label}` : '',
  // A failure already says the rows are the last ones: no second chip for the same gap.
  s.staleSince !== null && (s.error === null || s.error === undefined) ? `${s.label}: no update since ${clock(s.staleSince)}` : '',
].filter(Boolean);

/** A chip's button goes away once it has done its job: focus moves to the map surface, not the page. */
const toSurface = (el: HTMLElement) => {
  el.closest('figure')?.querySelector<HTMLElement>('canvas[data-geomap-part="surface"]')?.focus();
};

const stateWords = (s: unknown) => (s === null || s === undefined ? 'None' : (STATUS as Record<string, { label: string } | undefined>)[String(s)]?.label ?? String(s));
/** A link state's words in a sentence. */
const stateLabel = (s: string) => stateWords(s).toLowerCase();

/** A cell for a CSV: quoted when it holds a comma, quote or line break; formulas defused. */
function csvCell(v: unknown): string {
  let s = v === null || v === undefined ? '' : String(v);
  if (/^[=+\-@\t\r]/.test(s) && typeof v !== 'number') s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** Every prepared layer's rows as one CSV: Layer, Name, On the map, then each value the rows carry. */
export function tablesCsv(tables: PreparedLayer[]): string {
  const keys: string[] = [];
  for (const p of tables) for (const r of p.rows) for (const k of Object.keys(r.cells)) if (!keys.includes(k)) keys.push(k);
  const head = ['Layer', 'Name', 'On the map', ...keys];
  const lines = [head.map(csvCell).join(',')];
  for (const p of tables) {
    for (const r of p.rows) lines.push([p.layer.label, r.name, r.located ? 'Yes' : 'No', ...keys.map((k) => r.cells[k])].map(csvCell).join(','));
  }
  return `${lines.join('\r\n')}\r\n`;
}

/**
 * The layers' rows as one CSV (at a time step, with `time`), for an app's own
 * "Download CSV" action: Layer, Name, On the map, then each value. A cell a
 * spreadsheet would run as a formula is defused.
 */
export function geoMapCsv(layers: GeoMapLayer[], time?: TimeState): string {
  return tablesCsv(prepareLayers(layers, toneOf, time).filter((p) => p.layer.kind !== 'tiles'));
}

export function GeoMap({
  title, hideTitle = false, as: Heading = 'h3', layers, basemap: basemapProp, view, actions,
  selected = null, onSelect, loading = false, error, onRetry, emptyMessage, height = '24rem', workerUrl, time,
  followId = null, onFollowChange, view3d, projection = 'flat', search = true, renderSelected,
  hiddenLayers, defaultHiddenLayers, onLayersChange, layersPanel = true, defaultLayersOpen, contextMenu = true, contextActions,
  timeAt, defaultTimeAt, onTimeAtChange, timeRange, onTimeRangeChange, timeline = true, timeWindow, trailLength = 0, timeZone = 'browser', className = '',
}: GeoMapProps) {
  const basemap: Basemap = basemapProp ?? 'none';
  // Layers hidden by the person (or the app): drawn nowhere, found nowhere.
  const [ownHidden, setOwnHidden] = useState<readonly string[]>(() => defaultHiddenLayers ?? []);
  const hidden = hiddenLayers ?? ownHidden;
  const hiddenSet = useMemo(() => new Set(hidden), [hidden.join(SEP)]); // eslint-disable-line react-hooks/exhaustive-deps
  const hiddenRef = useRef(hiddenSet);
  hiddenRef.current = hiddenSet;
  const figureRef = useRef<HTMLElement>(null);
  // The app's setup (worker, stylesheet, basemap), said in development when a part is missing (`setup.ts`).
  useEffect(() => {
    reportGeoMapSetup({ basemapGiven: basemapProp !== undefined, workerUrl, cssLoaded: geoMapCssLoaded(figureRef.current) });
  }, [basemapProp === undefined, workerUrl]); // eslint-disable-line react-hooks/exhaustive-deps
  // Find: the query typed, and where the map is asked to go.
  const [query, setQuery] = useState('');
  const findFocus = useRef<(() => void) | null>(null);
  const [reveal, setReveal] = useState<(GeoMapSelection & { seq: number; focus?: boolean; at?: LonLat }) | null>(null);
  // A click on several features: the menu that lists them, placed inside the frame, and the spot clicked.
  const [chooser, setChooser] = useState<{ found: (GeoMapSelection & { name: string })[]; at: { x: number; y: number }; place: { x: number; y: number } } | null>(null);
  // The right-click menu: where it opened, the point, and what is under it.
  const [menu, setMenu] = useState<{ at: { x: number; y: number }; place: { x: number; y: number }; lngLat: LonLat; found: MapMenuFeature[] } | null>(null);
  const [canvasError, setCanvasError] = useState<unknown>(null);
  const [attempt, setAttempt] = useState(0);
  const titleId = useId();
  const descId = useId();
  const timeId = useId();

  const stepCount = time?.steps.length ?? 0;
  const lastStep = Math.max(0, stepCount - 1);
  const clampStep = (n: number) => Math.min(lastStep, Math.max(0, Math.round(n)));
  const [ownStep, setOwnStep] = useState(() => clampStep(time?.defaultValue ?? lastStep));
  const step = clampStep(time?.value ?? ownStep);
  const [playing, setPlaying] = useState(false);
  const setStep = (n: number) => { const next = clampStep(n); setOwnStep(next); time?.onChange?.(next); };
  const timeState = useMemo<TimeState | undefined>(() => (stepCount ? { step, count: stepCount, mode: time?.mode } : undefined), [step, stepCount, time?.mode]);

  // Play: one step per PLAY_MS, stopping on the last step.
  useEffect(() => {
    if (!playing) return undefined;
    if (step >= lastStep) { setPlaying(false); return undefined; }
    const timer = setTimeout(() => setStep(step + 1), PLAY_MS);
    return () => clearTimeout(timer);
  }, [playing, step, lastStep]); // eslint-disable-line react-hooks/exhaustive-deps

  // Layers with a source: one store each; the map reports its view to them as it settles.
  const sources = useSources(layers, view && 'center' in view ? { bbox: viewBBox(view.center, view.zoom, 1024, 600), zoom: view.zoom, center: view.center } : WORLD);
  const [zoom, setZoom] = useState<number | null>(null);
  // The view's box as last settled: Find marks each hit in view or elsewhere by it.
  const [seen, setSeen] = useState<GeoView | null>(null);
  const api = useRef<CanvasApi | null>(null);

  // A hit chosen from a source's search that is not loaded yet: the map moves there, and it is chosen
  // once the view's rows bring it (or said not found once they came without it).
  type Pending = { layer: string; key: string; name: string; layerLabel: string; at: LonLat | null; since: number; viewedAt: number | null };
  const [pending, setPending] = useState<Pending | null>(null);
  const pendingRef = useRef(pending);
  pendingRef.current = pending;
  const [missing, setMissing] = useState<string | null>(null);
  /** The pick the "not found" chip is about: if its row arrives after all (a later load or push), the chip goes. */
  const missingFor = useRef<GeoMapSelection | null>(null);
  const locating = useRef<AbortController | null>(null);
  // The card put away for this choice (a new choice brings it back), and how the last choice was made.
  const [closedFor, setClosedFor] = useState<string | null>(null);
  const lastInput = useRef<'key' | 'pointer'>('pointer');
  const cardRef = useRef<HTMLElement>(null);

  const onView = useCallback((v: GeoView) => {
    sources.setView(v);
    setZoom(v.zoom);
    setSeen(v);
    const p = pendingRef.current;
    if (p && p.at && p.viewedAt === null && inBBox(p.at, v.bbox)) setPending({ ...p, viewedAt: Date.now() });
  }, [sources.setView]); // eslint-disable-line react-hooks/exhaustive-deps

  const prepared = useMemo(() => {
    try {
      return { layers: prepareLayers(layers, toneOf, timeState, (id) => sources.stateOf(id)?.rows), error: null as LayerError | null };
    } catch (e) {
      if (e instanceof LayerError) return { layers: [] as PreparedLayer[], error: e };
      throw e;
    }
  }, [layers, timeState, sources.version]); // eslint-disable-line react-hooks/exhaustive-deps
  // What is drawn and found: the layers not hidden.
  const shownLayers = useMemo(() => prepared.layers.filter((p) => !hiddenSet.has(p.layer.id)), [prepared, hiddenSet]);
  // ---- the timeline (recorded tracks, point events): one clock the bar moves and the canvas draws from.
  const timelineData = useMemo(() => shownLayers.flatMap((p) => (p.timeline ? [p.timeline] : [])), [shownLayers]);
  const extent = useMemo(() => extentOf(timelineData), [timelineData]);
  const hasTimeline = !!extent;
  const zone = zoneOf(timeZone);
  const [nowTick, setNowTick] = useState(() => Date.now());
  const canLive = !!extent && extent.max >= nowTick - LIVE_WITHIN_MS;
  const controlledAt = timeAt !== undefined;
  // `undefined`: not chosen yet (the end of the data, live when it reaches now); `null`: live.
  const [ownAt, setOwnAt] = useState<number | null | undefined>(defaultTimeAt);
  const chosenAt = controlledAt ? timeAt : ownAt;
  const live = canLive && (chosenAt === null || chosenAt === undefined);
  const atNow = live ? nowTick : chosenAt ?? extent?.max ?? nowTick;
  const [timeClock] = useState(() => new TimeClock(atNow));
  const [ownRange, setOwnRange] = useState<TimeRange | null>(null);
  const rangeIn = timeRange ?? ownRange;
  const span = useMemo(() => {
    if (!extent) return null;
    const r = rangeIn ? resolveSpan(rangeIn, zone) : null;
    if (r) return r;
    const max = live ? Math.max(extent.max, nowTick) : extent.max;
    // A single moment still gets a span to scrub (a minute either side).
    return max > extent.min ? { min: extent.min, max } : { min: extent.min - 60_000, max: max + 60_000 };
  }, [extent, rangeIn, zone, live, nowTick]);
  const density = useMemo(() => (span ? densityOf(timelineData, span.min, span.max, DENSITY_BINS) : []), [timelineData, span]);
  const [speed, setSpeed] = useState<number | null>(null);
  const reduceMotion = typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  // The clock follows the moment chosen (the app's `timeAt`, a default, data arriving); live, it follows now.
  useEffect(() => { if (!live && Number.isFinite(atNow)) timeClock.set(atNow); }, [live, atNow]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!live) return undefined;
    timeClock.set(Date.now());
    let n = 0;
    const timer = setInterval(() => { timeClock.set(Date.now()); if (++n % 5 === 0) setNowTick(Date.now()); }, 1000);
    return () => clearInterval(timer);
  }, [live]); // eslint-disable-line react-hooks/exhaustive-deps
  const commitAt = (t: number | null) => { if (!controlledAt) setOwnAt(t); onTimeAtChange?.(t); };
  const [committed, setCommitted] = useState(atNow);
  useEffect(() => setCommitted(atNow), [atNow]);
  // Point events show for `timeWindow` (default a twelfth of the span, at least a minute).
  const windowMs = timeWindow !== undefined && Number.isFinite(timeWindow) && timeWindow > 0
    ? timeWindow : Math.max(60_000, extent ? (extent.max - extent.min) / 12 : 0);
  const canvasLayers = useMemo(() => shownLayers.map((p) => (
    p.canvas.timeline?.kind === 'event' ? { ...p.canvas, timeline: { ...p.canvas.timeline, windowMs } } : p.canvas
  )), [shownLayers, windowMs]);
  const legend = useMemo<LegendLayer[]>(() => prepared.layers.flatMap((p): LegendLayer[] => {
    const { id, label } = p.layer;
    const shades: LegendLayer[] = p.shades ? [{ id, label, kind: 'shades', title: p.shades.title, steps: p.shades.steps }] : [];
    return [...keyOf(p), ...shades];
  }), [prepared]);
  function keyOf(p: (typeof prepared.layers)[number]): LegendLayer[] {
    const { id, label } = p.layer;
    if (p.classes && (p.layer.kind === 'choropleth' || p.layer.kind === 'extrusion')) {
      const classes = p.classes;
      const fmt = p.layer.format ?? ((n: number) => String(Math.round(n * 100) / 100));
      return [{
        id, label, kind: 'classes', extruded: p.layer.kind === 'extrusion',
        // Every class is named from the breaks, so a class empty at this step still reads.
        classes: Array.from({ length: classes.count }, (_, i) => ({
          label: classLabel(i, classes, fmt),
          count: p.canvas.collection.features.filter((f) => f.properties._c === i).length,
        })),
      }];
    }
    if (p.layer.kind === 'areas' && (p.classes || p.unmatched)) {
      const classes = p.classes;
      const fmt = p.layer.format ?? ((n: number) => String(Math.round(n * 100) / 100));
      return [{
        id, label, kind: 'classes',
        classes: classes ? Array.from({ length: classes.count }, (_, i) => ({ label: classLabel(i, classes, fmt), count: p.classCounts?.[i] ?? 0 })) : [],
        ...(classes ? { noData: p.noData ?? 0 } : {}),
        ...(p.unmatched ? { unmatched: p.unmatched.count } : {}),
      }];
    }
    if (p.layer.kind === 'lines' && p.canvas.categories?.length) {
      return [{ id, label, kind: 'lines', categories: p.canvas.categories.map((c, i) => ({ label: c, count: p.categoryCounts?.[i] ?? 0 })) }];
    }
    if (p.layer.kind === 'heatmap') return [{ id, label, kind: 'heat' }];
    if (p.layer.kind === 'links' && (p.states?.length || p.missing)) {
      return [{ id, label, kind: 'links', states: (p.states ?? []).map((s) => ({ label: stateWords(s.state), count: s.count, tone: s.tone, dash: s.dash })), missing: p.missing ?? 0 }];
    }
    if (p.layer.kind === 'points' && p.canvas.motion) {
      return [{ id, label, kind: 'moving', capMs: p.canvas.motion.maxExtrapolateMs, hollow: p.hollow ?? 0, filled: p.canvas.collection.features.length - (p.hollow ?? 0) }];
    }
    if (p.layer.kind === 'points' && p.hollow) {
      return [{ id, label, kind: 'points', hollow: p.hollow, filled: p.canvas.collection.features.length - p.hollow }];
    }
    return [];
  }

  // Each layer's data state: a source's from its store; a fixed layer's zoom range from the view.
  const statuses = useMemo<LayerStatus[]>(() => layers.flatMap((l): LayerStatus[] => {
    if (!l || l.kind === 'tiles') return [];
    const st = l.source ? sources.stateOf(l.id) : undefined;
    let dir: 'in' | 'out' | null = st?.zoom ?? null;
    if (!l.source && zoom !== null) dir = l.minZoom !== undefined && zoom < l.minZoom ? 'in' : l.maxZoom !== undefined && zoom > l.maxZoom ? 'out' : null;
    // Areas nest by zoom (states out, counties in): the finer level replaces the coarser, so no "Zoom out to see States".
    if (l.kind === 'areas' && dir === 'out') dir = null;
    if (!st && !dir) return [];
    return [{
      id: l.id, label: l.label, loading: !!st?.loading, error: st?.error ?? null, zoom: dir,
      ...(dir === 'in' && l.minZoom !== undefined ? { zoomTo: l.minZoom } : dir === 'out' && l.maxZoom !== undefined ? { zoomTo: l.maxZoom } : {}),
      staleSince: st?.stale ? st.updatedAt ?? null : null,
    }];
  }), [layers, sources.version, zoom]); // eslint-disable-line react-hooks/exhaustive-deps
  const hasSource = layers.some((l) => l && l.kind !== 'tiles' && !!l.source);

  // What changed in the data's state is said once, politely.
  const [note, setNote] = useState('');
  const said = useRef<Set<string>>(new Set());
  const words = statuses.flatMap(statusWords);
  const wordsKey = words.join('\n');
  useEffect(() => {
    const fresh = words.filter((w) => !said.current.has(w));
    // A failure or a gap that has ended is said too, so the last thing said is never out of date.
    const was = [...said.current];
    const recovered = statuses
      .filter((s) => (s.error === null || s.error === undefined) && s.staleSince === null
        && was.some((w) => w.startsWith(`${s.label} could not load`) || w.startsWith(`${s.label}: no update since`)))
      .map((s) => `${s.label}: up to date`);
    // A zoom hint that has ended is said too ("Flights shown"), so "Zoom in to see" is never left standing.
    const inRange = was.flatMap((w) => { const m = /^Zoom (?:in|out) to see (.+)$/.exec(w); return m && !words.includes(w) ? [`${m[1]} shown`] : []; });
    said.current = new Set(words);
    const all = [...recovered, ...inRange, ...fresh];
    if (all.length) setNote(`${all.join('. ')}.`);
  }, [wordsKey]); // eslint-disable-line react-hooks/exhaustive-deps

  // Follow: the point with that key, on a points layer (moving ones first).
  const follow = useMemo<(GeoMapSelection & { name: string }) | null>(() => {
    if (followId === null || followId === undefined) return null;
    const key = String(followId);
    const moves = (p: PreparedLayer) => Number(!!p.canvas.motion || p.canvas.timeline?.kind === 'track');
    const ps = prepared.layers.filter((p) => p.layer.kind === 'points').sort((a, b) => moves(b) - moves(a));
    for (const p of ps) { const r = p.rows.find((x) => x.key === key && x.located); if (r) return { layer: p.layer.id, key, name: r.name }; }
    return null;
  }, [followId, prepared]);
  const followName = useRef<string | null>(null);
  useEffect(() => {
    const was = followName.current;
    const now = follow?.name ?? null;
    if (now === was) return;
    followName.current = now;
    if (now) setNote(`Following ${now}`);
    else if (was) setNote(`Stopped following ${was}`);
  }, [follow?.name]); // eslint-disable-line react-hooks/exhaustive-deps
  const setFollow = onFollowChange ? (key: string | null) => onFollowChange(key) : undefined;
  const onFollowEnd = useCallback(() => onFollowChange?.(null), [onFollowChange]);
  const canvasFollow = useMemo(() => (follow ? { layer: follow.layer, key: follow.key } : null), [follow?.layer, follow?.key]); // eslint-disable-line react-hooks/exhaustive-deps
  const selectedMovingRow = selected ? prepared.layers.find((p) => p.layer.id === selected.layer && (!!p.canvas.motion || p.canvas.timeline?.kind === 'track'))?.rows.find((r) => r.key === selected.key && r.located) : undefined;
  const selectedMoving = !!selectedMovingRow;

  const tileUrls = layers.flatMap((l) => (l && l.kind === 'tiles' && typeof l.url === 'string' ? [l.url.replace(/^pmtiles:\/\//, '')] : []));
  const offOrigin = [basemap !== 'none' ? basemap.pmtiles : null, workerUrl ?? null, ...tileUrls].filter((u): u is string => !!u && !isSameOrigin(u));
  const total = prepared.layers.reduce((n, p) => n + p.rows.length, 0);
  const tables = prepared.layers.filter((p) => p.layer.kind !== 'tiles');
  const namesOf = (p: PreparedLayer) => {
    if (p.layer.kind !== 'links') return undefined;
    const of = p.layer.of;
    const ends = prepared.layers.find((x) => x.layer.id === of);
    return ends ? new Map(ends.rows.map((r) => [r.key, r.name])) : undefined;
  };
  /** A feature's name and values, as said when it is chosen. */
  const factsOf = (sel: GeoMapSelection) => {
    const p = prepared.layers.find((x) => x.layer.id === sel.layer);
    const r = p?.rows.find((x) => x.key === sel.key);
    return p && r ? { name: r.name, facts: rowFacts(p, r, namesOf(p), stateLabel), layer: p.layer.label } : null;
  };

  // A chosen feature (on the map, from Find or the chooser) is said with its values, once per choice.
  const saidChoice = useRef<string | null>(null);
  const selectedId = selected ? `${selected.layer}${SEP}${selected.key}` : null;
  useEffect(() => {
    if (!selected || selectedId === saidChoice.current) { saidChoice.current = selectedId; return; }
    saidChoice.current = selectedId;
    const f = factsOf(selected);
    if (f) setNote(`${f.name} chosen: ${f.layer}.${f.facts ? ` ${f.facts}.` : ''}`);
  }, [selectedId]); // eslint-disable-line react-hooks/exhaustive-deps

  // Find: every layer's names and search words (instant), and each source's own `search` for what is not loaded.
  const findOn = search && tables.length > 0 && !prepared.error;
  const q = query.trim();
  const found = useMemo(() => (findOn && q ? findFeatures(shownLayers, q, FIND_MAX) : { found: [], more: 0 }), [findOn, q, shownLayers]);
  const latestLayers = useRef(layers);
  latestLayers.current = layers;
  const sourced = layers.filter((l): l is Exclude<GeoMapLayer, { kind: 'tiles' }> => !!l && l.kind !== 'tiles' && !!l.source && !hiddenSet.has(l.id));
  const searchable = sourced.filter((l) => !!l.source?.search);
  const searchKey = searchable.map((l) => l.id).join(SEP);
  type Remote = { q: string; state: 'idle' | 'searching' | 'done' | 'error'; hits: (GeoSearchHit & { layer: string; layerLabel: string })[]; failed: string[] };
  const [remote, setRemote] = useState<Remote>({ q: '', state: 'idle', hits: [], failed: [] });
  useEffect(() => {
    if (!findOn || !q || !searchKey) { setRemote((r) => (r.state === 'idle' ? r : { q: '', state: 'idle', hits: [], failed: [] })); return undefined; }
    const ctl = new AbortController();
    // The last query's hits are not shown for this one.
    setRemote({ q, state: 'searching', hits: [], failed: [] });
    const timer = setTimeout(() => {
      const ls = latestLayers.current.filter((l): l is Exclude<GeoMapLayer, { kind: 'tiles' }> => !!l && l.kind !== 'tiles' && !!l.source?.search && !hiddenRef.current.has(l.id));
      void Promise.allSettled(ls.map(async (l) => {
        const hits = await l.source!.search!(q, { signal: ctl.signal });
        return (hits ?? []).map((h) => ({ ...h, layer: l.id, layerLabel: l.label }));
      })).then((res) => {
        if (ctl.signal.aborted) return;
        const failed = ls.filter((_, i) => res[i].status === 'rejected').map((l) => l.label);
        const hits = res.flatMap((r) => (r.status === 'fulfilled' ? r.value : []));
        setRemote({ q, state: failed.length ? 'error' : 'done', hits, failed });
      });
    }, SEARCH_DEBOUNCE_MS);
    return () => { clearTimeout(timer); ctl.abort(); };
  }, [findOn, q, searchKey]);

  // Loaded matches first, then the sources' hits not already among them; in view, then elsewhere, then with no location.
  const findItems = useMemo<FindItem[]>(() => {
    if (!q) return [];
    const box = seen?.bbox;
    const whereOf = (at: LonLat | null | undefined): FindItem['where'] => (!at ? 'elsewhere' : !box || inBBox(at, box) ? 'here' : 'elsewhere');
    const out: FindItem[] = found.found.map((f) => {
      const p = prepared.layers.find((x) => x.layer.id === f.layer);
      const at = f.located && p ? rowPosition(p, f.key) ?? undefined : undefined;
      return { ...f, at, where: f.located ? (at ? whereOf(at) : 'here') : 'none', remote: false };
    });
    const have = new Set(out.map((o) => `${o.layer}${SEP}${o.key}`));
    if (remote.q === q) {
      for (const h of remote.hits) {
        const key = String(h.key);
        const id = `${h.layer}${SEP}${key}`;
        if (have.has(id)) continue;
        have.add(id);
        out.push({ layer: h.layer, key, name: h.label, layerLabel: h.layerLabel, detail: h.detail, at: h.position, where: whereOf(h.position), remote: true });
      }
    }
    const rank = { here: 0, elsewhere: 1, none: 2 } as const;
    return out.map((o, i) => [o, i] as const).sort((a, b) => rank[a[0].where] - rank[b[0].where] || a[1] - b[1]).map(([o]) => o).slice(0, FIND_MAX);
  }, [q, found, remote, seen, prepared]);
  const unsearched = sourced.filter((l) => !l.source?.search).map((l) => l.label);
  const hiddenLabels = prepared.layers.filter((p) => hiddenSet.has(p.layer.id)).map((p) => p.layer.label);
  const findNote = !q ? undefined
    : hiddenLabels.length && remote.state !== 'searching' && remote.state !== 'error' && !unsearched.length ? `Not searching hidden ${andList(hiddenLabels)}`
    : remote.state === 'searching' && findItems.length ? `Searching all ${andList(searchable.map((l) => l.label))}…`
      : remote.state === 'error' ? `Could not search all ${andList(remote.failed)}; showing what is loaded.`
        : unsearched.length ? (sourced.length > unsearched.length ? `Searching what's loaded of ${andList(unsearched)}` : "Searching what's loaded") : undefined;

  /** A choice: the card comes back, a pick still on its way is dropped. */
  const choose = useCallback((s: GeoMapSelection) => {
    setClosedFor(null);
    setMissing(null);
    locating.current?.abort();
    if (pendingRef.current && (pendingRef.current.layer !== s.layer || pendingRef.current.key !== s.key)) setPending(null);
    onSelect?.(s);
  }, [onSelect]);

  /** A hit chosen elsewhere did not arrive: said, and shown as a chip until dismissed. */
  const notFound = (p: Pending, why?: string) => {
    if (pendingRef.current && (pendingRef.current.layer !== p.layer || pendingRef.current.key !== p.key)) return;
    setPending(null);
    pendingRef.current = null;
    const words = why ?? `${p.name} was not found on the map`;
    missingFor.current = { layer: p.layer, key: p.key };
    setMissing(words);
    setNote(`${words}.`);
  };

  const onFind = (v: string) => {
    if (!v) return;
    const [layer, key] = v.split(SEP);
    const hit = findItems.find((f) => f.layer === layer && f.key === key);
    if (!hit) return;
    choose({ layer, key });
    if (!hit.remote) {
      if (hit.where !== 'none') setReveal((r) => ({ layer, key, seq: (r?.seq ?? 0) + 1 }));
      // Said here, not only when the app's `selected` changes: a pick without onSelect still moves the map.
      const f = factsOf({ layer, key });
      saidChoice.current = onSelect ? `${layer}${SEP}${key}` : saidChoice.current;
      setNote(`${hit.name} ${onSelect ? 'chosen' : 'shown'}: ${hit.layerLabel}.${f?.facts ? ` ${f.facts}.` : ''}`);
      return;
    }
    // Not loaded: move to it (its position, else the source's `locate`), then choose it once its view loads.
    saidChoice.current = onSelect ? `${layer}${SEP}${key}` : saidChoice.current;
    const p: Pending = { layer, key, name: hit.name, layerLabel: hit.layerLabel, at: hit.at ?? null, since: Date.now(), viewedAt: null };
    setPending(p);
    pendingRef.current = p;
    const go = (at: LonLat) => {
      const now = pendingRef.current;
      if (!now || now.layer !== layer || now.key !== key) return;
      const next = { ...now, at };
      setPending(next);
      pendingRef.current = next;
      setReveal((r) => ({ layer, key, seq: (r?.seq ?? 0) + 1, at }));
      setNote(`Moving to ${hit.name}: ${hit.layerLabel}, elsewhere.`);
    };
    if (hit.at) { go(hit.at); return; }
    const l = latestLayers.current.find((x) => x?.id === layer);
    const locate = l && l.kind !== 'tiles' ? l.source?.locate : undefined;
    if (!locate) { notFound(p, `${hit.name} has no location to move to`); return; }
    const ctl = new AbortController();
    locating.current = ctl;
    void Promise.resolve().then(() => locate(key, { signal: ctl.signal })).then(
      (at) => { if (!ctl.signal.aborted) { if (at) go(at); else notFound(p, `${hit.name} has no location to move to`); } },
      () => { if (!ctl.signal.aborted) notFound(p, `${hit.name} could not be located`); },
    );
  };

  // The hit arrives with its view's rows: chosen and said. Its view loaded without it: not found.
  useEffect(() => {
    const mf = missingFor.current;
    if (mf && prepared.layers.find((x) => x.layer.id === mf.layer)?.rows.some((x) => x.key === mf.key && x.located)) {
      missingFor.current = null;
      setMissing(null);
    }
    const pd = pending;
    if (!pd) return;
    const p = prepared.layers.find((x) => x.layer.id === pd.layer);
    const r = p?.rows.find((x) => x.key === pd.key && x.located);
    if (p && r) {
      setPending(null);
      pendingRef.current = null;
      const f = factsOf(pd);
      setNote(`${r.name} ${onSelect ? 'chosen' : 'shown'}: ${p.layer.label}.${f?.facts ? ` ${f.facts}.` : ''}`);
      return;
    }
    if (pd.viewedAt !== null) {
      const st = sources.stateOf(pd.layer);
      if (st && !st.loading && st.updatedAt !== null && st.updatedAt >= pd.viewedAt) notFound(pd);
    }
  }, [prepared, pending]); // eslint-disable-line react-hooks/exhaustive-deps
  // However the loads go, a pick does not wait forever.
  useEffect(() => {
    const pd = pending;
    if (!pd) return undefined;
    const t = setTimeout(() => notFound(pd), FIND_GIVE_UP_MS);
    return () => clearTimeout(t);
  }, [pending?.layer, pending?.key, pending?.since]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => locating.current?.abort(), []);

  // The chooser: one row per feature under the click, nearest first; "Zoom in here" past CHOOSER_MAX.
  const chooserItems: MenuEntry[] = chooser ? [
    ...chooser.found.slice(0, CHOOSER_MAX).map((f): MenuEntry => ({ label: f.name, onSelect: () => choose({ layer: f.layer, key: f.key }) })),
    ...(chooser.found.length > CHOOSER_MAX ? ['separator' as const, { label: `Zoom in here (${chooser.found.length - CHOOSER_MAX} more)`, onSelect: () => { const at = chooser.at; api.current?.zoomInAt(at); } }] : []),
  ] : [];
  const chooserName = chooser
    ? `${chooser.found.length} here: ${chooser.found.slice(0, 3).map((f) => f.name).join(', ')}${chooser.found.length > 3 ? ', …' : ''}`
    : undefined;
  const onChoose = useCallback((f: (GeoMapSelection & { name: string })[], at: { x: number; y: number }) => {
    const frame = figureRef.current?.querySelector('[data-geomap-part="frame"]')?.getBoundingClientRect();
    const rows = Math.min(f.length, CHOOSER_MAX) + (f.length > CHOOSER_MAX ? 1 : 0);
    setMenu(null);
    setChooser({ found: f, at, place: chooserPlace(at, frame, rows) });
  }, []);

  // Showing and hiding a layer (the Layers panel, the right-click menu): said, and told to the app.
  const switchable = prepared.layers.filter((p) => p.layer.kind !== 'tiles');
  const layerRows = switchable.map((p) => ({ id: p.layer.id, label: p.layer.label, shown: !hiddenSet.has(p.layer.id) }));
  const showLayer = useCallback((id: string, shown: boolean) => {
    const now = [...hiddenRef.current];
    const next = shown ? now.filter((x) => x !== id) : now.includes(id) ? now : [...now, id];
    setOwnHidden(next);
    onLayersChange?.(next);
    const l = latestLayers.current.find((x) => x?.id === id);
    if (l) setNote(`${l.label} ${shown ? 'shown' : 'hidden'}.`);
  }, [onLayersChange]);
  const canSwitch = layersPanel && (!!onLayersChange || hiddenLayers === undefined);

  // The right-click menu: what is under the pointer, the app's rows, then the map's own.
  const onMenu = useCallback((m: { at: { x: number; y: number }; lngLat: LonLat; found: (GeoMapSelection & { name: string })[] }) => {
    setChooser(null);
    const ls = latestLayers.current;
    const found: MapMenuFeature[] = m.found.map((f) => {
      const l = ls.find((x) => x?.id === f.layer);
      return { ...f, layerLabel: l?.label ?? '', moving: !!l && l.kind === 'points' && (!!l.motion || !!l.track) };
    });
    const frame = figureRef.current?.querySelector('[data-geomap-part="frame"]')?.getBoundingClientRect();
    // A first guess at its height (rows past it are still kept inside the frame by the menu itself).
    const rows = Math.min(found.length, 8) + 7;
    setMenu({ at: m.at, place: chooserPlace(m.at, frame, rows), lngLat: m.lngLat, found });
  }, []);
  const copyCoords = (lngLat: LonLat) => {
    const words = coordsText(lngLat);
    const clip = typeof navigator !== 'undefined' ? navigator.clipboard : undefined;
    if (!clip?.writeText) { setNote(`Could not copy. ${words}.`); return; }
    clip.writeText(words).then(() => setNote(`Copied ${words}.`), () => setNote(`Could not copy. ${words}.`));
  };
  const menuItems: MenuEntry[] = menu ? mapMenuItems({
    lngLat: menu.lngLat,
    found: menu.found,
    app: contextActions ? contextActions({ lngLat: menu.lngLat, features: menu.found.map(({ layer, key, name, layerLabel }) => ({ layer, key, name, layerLabel })) }) : [],
    layers: canSwitch ? layerRows : [],
    choose: onSelect ? (f) => choose({ layer: f.layer, key: f.key }) : undefined,
    follow: setFollow ? (f) => { choose({ layer: f.layer, key: f.key }); setFollow(f.key); } : undefined,
    centre: () => api.current?.centreAt(menu.lngLat),
    zoomIn: () => api.current?.zoomInAt(menu.at),
    zoomOut: () => api.current?.zoomOut(),
    copy: () => copyCoords(menu.lngLat),
    showLayer: canSwitch ? showLayer : undefined,
    reset: () => api.current?.reset(),
  }) : [];

  // The chosen feature's card: the app's own (`renderSelected`) or the kit's, until Close or Escape.
  const chosen = useMemo<GeoMapChosen | null>(() => {
    if (!selected) return null;
    const p = prepared.layers.find((x) => x.layer.id === selected.layer);
    const r = p?.rows.find((x) => x.key === selected.key);
    if (!p || !r) return null;
    const loaded = p.layer.kind !== 'tiles' && p.layer.source ? sources.stateOf(p.layer.id)?.rows : undefined;
    return {
      layer: p.layer.id, key: r.key, name: r.name, layerLabel: p.layer.label,
      row: rawOf(p.layer, r.key, loaded), facts: rowFactList(p, r, namesOf(p), stateLabel).map(capital),
    };
  }, [selectedId, prepared]); // eslint-disable-line react-hooks/exhaustive-deps
  const waiting = !!selected && !!pending && pending.layer === selected.layer && pending.key === selected.key;
  const cardOn = renderSelected !== false && !!onSelect && !!selected && selectedId !== closedFor && (!!chosen || waiting);
  const toSurfaceOf = () => figureRef.current?.querySelector<HTMLElement>('canvas[data-geomap-part="surface"]')?.focus({ preventScroll: true });
  const closeCard = () => { setClosedFor(selectedId); toSurfaceOf(); };
  // A choice made from the keyboard takes focus into its card (once it is drawn); a pointer's leaves it.
  const cardFor = cardOn ? selectedId : null;
  useEffect(() => {
    if (!cardFor || lastInput.current !== 'key') return undefined;
    const raf = requestAnimationFrame(() => cardRef.current?.focus({ preventScroll: true }));
    return () => cancelAnimationFrame(raf);
  }, [cardFor]);

  // The chips over the map.
  const chips = () => {
    const shown = statuses.filter((s) => s.loading || s.error || s.zoom || s.staleSince !== null);
    if (!shown.length && !missing) return null;
    return (
      <div data-geomap-part="status" role="group" aria-label={`${title}: data`}>
        {shown.some((s) => s.loading) && <LoadingBar />}
        {missing && (
          <span data-geomap-chip="missing">
            <span>{missing}</span>
            <Button size="sm" variant="secondary" aria-label={`Dismiss: ${missing}`} onClick={(e) => { toSurface(e.currentTarget); setMissing(null); }}>Dismiss</Button>
          </span>
        )}
        {shown.map((s) => (
          <span key={s.id} data-geomap-part="chips">
            {s.error !== null && s.error !== undefined && (
              <span data-geomap-chip="error">
                <span>{`${s.label} could not load`}</span>
                <Button size="sm" variant="secondary" aria-label={`Retry ${s.label}`} onClick={(e) => { toSurface(e.currentTarget); sources.retry(s.id); }}>Retry</Button>
              </span>
            )}
            {s.zoom && (s.zoomTo !== undefined
              ? <span data-geomap-chip="zoom"><Button size="sm" variant="secondary" onClick={(e) => { toSurface(e.currentTarget); api.current?.zoomTo(s.zoomTo!); }}>{`Zoom ${s.zoom} to see ${s.label}`}</Button></span>
              : <span data-geomap-chip="zoom">{`Zoom ${s.zoom} on the map to see ${s.label}`}</span>)}
            {s.staleSince !== null && (s.error === null || s.error === undefined) && <span data-geomap-chip="stale">{`${s.label}: no update since ${clock(s.staleSince)}`}</span>}
          </span>
        ))}
      </div>
    );
  };
  const stepWords = time && stepCount ? `${time.mode === 'upTo' ? 'Up to' : 'At'} ${time.steps[step]}` : '';
  const atWords = hasTimeline ? (live ? 'Live' : `At ${timeWords(committed, zone)}`) : '';
  const description = prepared.error ? prepared.error.message : `${stepWords ? `${stepWords}. ` : ''}${atWords ? `${atWords}. ` : ''}${describeMap(shownLayers)}`;
  const unplaced = prepared.layers.flatMap((p) => p.unplaced.map((r) => ({ layer: p.layer.id, row: r })));

  const retryCanvas = () => { setCanvasError(null); setAttempt((n) => n + 1); };

  const followsChosen = !!follow && !!selected && follow.layer === selected.layer && follow.key === selected.key;
  const cardActions: GeoMapCardActions = {
    close: closeCard,
    follow: setFollow && selectedMoving && selected ? () => setFollow(followsChosen ? null : selected.key) : undefined,
    isFollowing: followsChosen,
  };
  const cardName = chosen?.name ?? pending?.name ?? '';
  // A recorded track's card says where it is at the time shown, marked as an estimate between samples.
  const chosenTrack = selected ? prepared.layers.find((p) => p.layer.id === selected.layer)?.timeline : undefined;
  const track = chosenTrack?.kind === 'track' && selected ? chosenTrack.tracks.get(selected.key) : undefined;
  const estimate = track ? <TrackEstimate track={track} clock={timeClock} zone={zone} /> : null;
  const card = cardOn ? <MapCard chosen={chosen} name={cardName} renderSelected={renderSelected || undefined} actions={cardActions} cardRef={cardRef} extra={estimate} /> : null;

  const moreOn = !!actions?.length && !prepared.error && !(error !== undefined && error !== null) && !loading;

  // The map's own overlays (inside the frame): search, Follow, time; the head keeps the title and the app's ⋯.
  const findEl = findOn ? (
    <MapFind
      label={`Find in ${title}`}
      query={query}
      onQuery={setQuery}
      onPick={onFind}
      options={findItems.map((f) => ({
        value: `${f.layer}${SEP}${f.key}`,
        label: f.name,
        sublabel: findSublabel(f),
      }))}
      loading={remote.state === 'searching'}
      note={findNote}
      focusRef={findFocus}
      onLeave={toSurfaceOf}
    />
  ) : null;
  // Follow lives in the card while it is open; with the card closed (or turned off) it is a chip under the search.
  // Any open card carries it instead (`actions.follow` for an app's own card).
  const followEl = !cardOn && setFollow && selectedMoving && selected ? (
          <Button
            size="sm"
            variant="secondary"
            data-geomap-part="follow"
            aria-pressed={followsChosen}
            title={followsChosen ? 'Stop following' : undefined}
            onClick={() => setFollow(followsChosen ? null : selected.key)}
          >
            <span data-geomap-part="follow-name">{`${followsChosen ? 'Following' : 'Follow'} ${selectedMovingRow?.name ?? ''}`.trim()}</span>
            {followsChosen && (
              <svg aria-hidden="true" focusable="false" data-geomap-part="follow-x" width="12" height="12" viewBox="0 0 16 16"><path d="M4 4l8 8M12 4l-8 8" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" /></svg>
            )}
          </Button>
  ) : null;
  const timeEl = time && stepCount > 0 && !prepared.error ? (
        <div data-geomap-part="time">
          <Button
            size="sm"
            variant="secondary"
            aria-pressed={playing}
            disabled={stepCount < 2}
            onClick={() => { if (!playing && step >= lastStep) setStep(0); setPlaying(!playing); }}
          >
            {playing ? 'Pause' : 'Play'}
          </Button>
          <span id={timeId} data-geomap-part="time-label">{stepWords}</span>
          <Slider
            value={step}
            onChange={(n) => { setPlaying(false); setStep(n); }}
            min={0}
            max={lastStep}
            label={`${title}: time`}
            valueText={(v) => time.steps[clampStep(v)] ?? String(v)}
            disabled={stepCount < 2}
          />
        </div>
  ) : null;
  const timeBarEl = hasTimeline && timeline && span && !prepared.error ? (
    <TimeBar
      title={title}
      clock={timeClock}
      span={span}
      density={density}
      zone={zone}
      live={live}
      canLive={canLive}
      onLive={(on) => {
        if (on) { setNowTick(Date.now()); commitAt(null); setNote('Live'); return; }
        if (live) commitAt(timeClock.t);
      }}
      onCommit={(t) => { setCommitted(t); commitAt(t); }}
      onSay={setNote}
      range={rangeIn ?? { from: new Date(span.min).toISOString(), to: new Date(span.max).toISOString() }}
      onRange={(r) => { if (timeRange === undefined) setOwnRange(r); onTimeRangeChange?.(r); }}
      speed={speed ?? speedFor(span.max - span.min)}
      onSpeed={setSpeed}
      reducedMotion={reduceMotion}
    />
  ) : null;
  const credits = [basemap !== 'none' ? basemap.attribution : undefined, ...layers.map((l) => (l && l.kind === 'tiles' ? l.attribution : undefined))].filter((c): c is string => !!c).join(' · ');
  const unplacedEl = unplaced.length > 0 ? (
    <div data-geomap-part="unplaced">
      <p>{`Not on the map (no location): ${unplaced.length}`}</p>
      <ul>
        {unplaced.map(({ layer, row }) => (
          <li key={`${layer}:${row.key}`}>
            {onSelect
              ? <Button variant="link" size="sm" aria-pressed={!!selected && selected.layer === layer && selected.key === row.key} onClick={() => choose({ layer, key: row.key })}>{row.name}</Button>
              : row.name}
          </li>
        ))}
      </ul>
    </div>
  ) : null;

  let body: ReactNode;
  let inFrame = false;
  if (error !== undefined && error !== null) {
    body = <StateMessage kind="error" error={error} onRetry={onRetry} what="The map's data could not be read." />;
  } else if (prepared.error) {
    body = <StateMessage kind="error" error={prepared.error} what="This map cannot be drawn." />;
  } else if (offOrigin.length) {
    body = <StateMessage kind="error" error={new Error(`Refused: ${offOrigin.join(', ')}`)} what="The map loads tiles from this site only." />;
  } else if (loading) {
    body = <div className="relative" data-geomap-part="placeholder" style={{ height }} aria-busy="true"><span className="sr-only" data-geomap-part="hidden">Loading the map</span></div>;
  } else if (total === 0 && !stepCount && !hasSource) {
    // With time, a step with nothing in it still shows the map and the slider: the next step may have rows.
    body = <StateMessage kind="empty" what={emptyMessage ?? 'Nothing to show on the map yet.'} compact />;
  } else if (canvasError) {
    // Find still works without the canvas: it chooses, and says the feature's values.
    body = <StateMessage kind="error" error={canvasError} what="The map could not be drawn." onRetry={retryCanvas} />;
  } else {
    inFrame = true;
    body = (
      <>
        <CanvasBoundary key={attempt} onError={setCanvasError}>
          <Suspense fallback={<div className="relative" data-geomap-part="placeholder" style={{ height }} aria-busy="true"><span className="sr-only" data-geomap-part="hidden">Loading the map</span></div>}>
            <Canvas
              layers={canvasLayers}
              basemap={basemap}
              label={title}
              describedBy={descId}
              selected={selected}
              onSelect={onSelect ? choose : undefined}
              view={view}
              workerUrl={workerUrl}
              legend={legend}
              onError={setCanvasError}
              projection={projection}
              view3d={view3d}
              follow={canvasFollow}
              onFollowEnd={onFollowEnd}
              onView={onView}
              api={api}
              status={chips()}
              onChoose={onSelect ? onChoose : undefined}
              reveal={reveal}
              card={card}
              spot={chooser?.at ?? menu?.at ?? null}
              find={findEl}
              followChip={followEl}
              time={timeEl}
              timeBar={timeBarEl}
              clock={hasTimeline ? timeClock : null}
              trailMs={trailLength}
              foot={unplacedEl}
              attribution={credits || undefined}
              layersPanel={layersPanel}
              defaultLayersOpen={defaultLayersOpen}
              layerRows={layerRows}
              onShowLayer={canSwitch ? showLayer : undefined}
              onMenu={contextMenu ? onMenu : undefined}
            />
          </Suspense>
        </CanvasBoundary>
      </>
    );
  }

  return (
    <figure
      ref={figureRef}
      aria-labelledby={titleId}
      aria-describedby={descId}
      data-geomap="root"
      className={className || undefined}
      onKeyDownCapture={() => { lastInput.current = 'key'; }}
      onKeyDown={(e: KeyboardEvent) => {
        if (!findFocus.current || !isFindShortcut(e, e.target as Element)) return;
        e.preventDefault();
        findFocus.current();
      }}
      onPointerDownCapture={() => { lastInput.current = 'pointer'; }}
      style={{ ['--geomap-h' as string]: height }}
    >
      <div data-geomap-part="head">
        <Heading id={titleId} data-geomap-part={hideTitle ? 'hidden' : 'title'}>{title}</Heading>
        <div data-geomap-part="tools">
        {/* Without the canvas (an error, loading) the search and Follow wait here, above the message. */}
        {!inFrame && followEl}
        {!inFrame && findEl}
        {moreOn && (
          <div data-geomap-part="more">
            <Menu items={actions!} icon={<MoreHorizontal aria-hidden className="h-4 w-4" />} size="icon-sm" variant="ghost" align="end" aria-label={`${title}: more`} />
          </div>
        )}
        </div>
      </div>
      {!inFrame && timeEl}
      {body}
      <ContextMenu
        at={chooser?.place ?? menu?.place ?? null}
        items={chooser ? chooserItems : menuItems}
        aria-label={chooser ? chooserName : menu ? `${title}: ${mapMenuHeading(menu.lngLat, menu.found.length)}` : undefined}
        heading={chooser ? `${chooser.found.length} here` : menu ? mapMenuHeading(menu.lngLat, menu.found.length) : undefined}
        onClose={() => { setChooser(null); setMenu(null); figureRef.current?.querySelector<HTMLElement>('canvas[data-geomap-part="surface"]')?.focus({ preventScroll: true }); }}
      />
      {/* The visually hidden words sit in a positioned box of their own (`relative` is what the site's checks read;
          not on the figure, whose full screen is `position: fixed`). */}
      <div className="relative" data-geomap-part="said">
        <p id={descId} className="sr-only" data-geomap-part="hidden">{description}</p>
        <span role="status" aria-live="polite" className="sr-only" data-geomap-part="hidden">{note}</span>
      </div>
    </figure>
  );
}

export default GeoMap;
