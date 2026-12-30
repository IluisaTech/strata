/**
 * The drawn half of `GeoMap`: MapLibre GL JS and the PMTiles protocol, in a
 * chunk of its own that loads only when a map is shown. It imports nothing
 * from the kit's barrel (a kit module imported here would be split out of the
 * first paint into a shared chunk), only the map's own pure modules.
 *
 * What it adds over the engine:
 *  - the style comes from the kit's tokens and is set again when the theme
 *    (class, `data-theme`, colour scheme or forced colours) changes;
 *  - every source is checked same-origin before the map is made, and any
 *    request the engine makes off this origin is refused (no call-home);
 *  - the features in view, up to 50, are named buttons over the canvas, in
 *    name order; a cluster's button shows its count and zooms in; Escape
 *    returns to the map surface;
 *  - a hidden summary of what is in view (each layer's count, the names
 *    nearest the centre) describes the surface, and a polite live region says
 *    it again a second after the map stops moving;
 *  - the controls, for anyone who cannot drag (after the feature buttons in
 *    Tab order): a slim column at the bottom right (with 3D, the 3D toggle and
 *    a compass that resets north and tilt on a click and turns and tilts on a
 *    drag; zoom to fit; zoom in and out), pan buttons at the middle of each
 *    edge, out of sight until the pointer is on one or keyboard focus reaches
 *    it, and Full screen at the top right (a short tile keeps only Full screen);
 *  - **live layers** (a `source`, or moving points) are updated in place: the
 *    style is set again only when the layers' structure changes, never for
 *    new rows, so new data never blanks the map;
 *  - **motion**: moving points are carried on between fixes (capped), eased
 *    to each new fix, held and dimmed past the cap, at 30 redraws a second,
 *    10 when frames cost too much, else fix to fix; reduced motion: fix to fix;
 *  - **follow**: the map keeps a chosen point in the centre until the user
 *    pans (drag, arrow keys, the pad) or presses Escape;
 *  - **3D**: tilt and turn only with `view3d` or a raised or extruded layer;
 *    Shift with the arrow keys turns and tilts; a globe with `projection`;
 *  - the flat map never shows the world twice side by side: its least zoom
 *    keeps the world as wide as the frame;
 *  - **a click or tap picks** the feature drawn within `HIT_RADIUS` of it, at
 *    any density and on moving layers too; with several there, the shell's
 *    chooser lists them (`onChoose`), nearest first;
 *  - **reveal**: the shell's Find and "Show on map" move the map to a feature.
 */
import { useEffect, useId, useMemo, useRef, useState, type MutableRefObject, type PointerEvent as ReactPointerEvent, type ReactNode, type RefObject } from 'react';
import { Map as MapLibre, MercatorCoordinate, addProtocol, setWorkerUrl, getWorkerUrl, type GeoJSONSource, type StyleSpecification } from 'maplibre-gl';
import { Protocol } from 'pmtiles';
import { byName, isSameOrigin, layersBounds, type CanvasLayer, type DrawnProps, type GeoJsonFeature, type GeoMapSelection, type LonLat, type PointMode } from './model';
import {
  MARKERS, densityStep, detailCap, detailZoom, landingZoom, markerName, markerPixels, mapStyle, parseColor, parsePatternName, patternIds, patternPixels, pointMode, pointModeOf, readMapTokens, styleUrls,
  type Basemap, type MapTokens, type Projection, type StyleDoc,
} from './style';
import { keyForModes, type LegendLayer } from './Legend';
import { MapLayers, switchesLayers, type MapLayerRow } from './MapLayers';
import { distanceKm, EARTH_RADIUS_M, type BBox } from './geodesy';
import { MotionLayer, RateGovernor, type Rate } from './motion';
import { RaisedLayer, linkHeights, type RaisedPath } from './arcs';
import { TrailBook, type GeoView } from './source-store';
import { camera3d, COMPASS_CLICK_PX, layersShownFor, compassDrag, endsFollow, fillZoom, HIT_RADIUS, isLive, padButtons, padPlace, pickAt, placeLabels, structureKey, structureOf, TILT, TURN, walkDirOf, walkTo, type PadMove, type Placed, type View3d, type WalkDir } from './camera';
import { inViewWords, Nearest } from './facts';
import { TimelineLayer, type TimeClock } from './timeline';

export type { View3d };

export type GeoMapView = { fit: 'layers' } | { center: LonLat; zoom: number };

/** What the shell can ask of the canvas. */
export interface CanvasApi {
  /** Zoom to this level, keeping the centre (the "Zoom in to see …" button). */
  zoomTo: (zoom: number) => void;
  /** Zoom in two steps around a point in viewport px (the chooser's "Zoom in here"). */
  zoomInAt: (at: { x: number; y: number }) => void;
  /** Move the centre to this point (the right-click menu's "Centre here"). */
  centreAt: (at: LonLat) => void;
  /** One step out, keeping the centre. */
  zoomOut: () => void;
  /** North up, flat, fitted to the layers ("Reset view"). */
  reset: () => void;
}

export interface GeoMapCanvasProps {
  layers: CanvasLayer[];
  basemap: Basemap;
  /** The map's name, for the surface. */
  label: string;
  /** The id of the generated description. */
  describedBy?: string;
  selected: GeoMapSelection | null;
  onSelect?: (s: GeoMapSelection) => void;
  view?: GeoMapView;
  workerUrl?: string;
  legend: LegendLayer[];
  onError: (error: unknown) => void;
  projection?: Projection;
  /** Tilt and turn (also on with a raised or extruded layer): `true`, or where it opens and the most tilt. */
  view3d?: boolean | View3d;
  /** Keep this point in the centre. */
  follow?: GeoMapSelection | null;
  /** The user moved the map (`pan`), pressed Escape, or the point left the map (`gone`). */
  onFollowEnd?: (why: 'pan' | 'escape' | 'gone') => void;
  /** The view settled (sources load for it). */
  onView?: (view: GeoView) => void;
  api?: MutableRefObject<CanvasApi | null>;
  /** The layers' status chips, over the map's top left. */
  status?: ReactNode;
  /**
   * Several features under one click or tap: the shell lists them to choose
   * from, at `at` (viewport px), nearest first. Without it the nearest is chosen.
   */
  onChoose?: (found: (GeoMapSelection & { name: string })[], at: { x: number; y: number }) => void;
  /**
   * Move the map to this feature (Find, "Show on map"); a new `seq` moves it again. `focus`: then focus the map
   * surface. `at`: where it is when it is not loaded yet (a source's search hit); the view then loads it.
   */
  reveal?: (GeoMapSelection & { seq: number; focus?: boolean; at?: LonLat }) | null;
  /** The chosen feature's card, docked at the top left under the status chips (a sheet at the bottom of a narrow map). */
  card?: ReactNode;
  /** Where the click that opened the chooser landed (viewport px): marked on the map while the chooser is open. */
  spot?: { x: number; y: number } | null;
  /** The search, at the top of the left column. */
  find?: ReactNode;
  /** Follow, under the search while no card is open. */
  followChip?: ReactNode;
  /** The time control, under the search. */
  time?: ReactNode;
  /** The time bar (recorded tracks, point events): along the frame's bottom edge, the map above it. */
  timeBar?: ReactNode;
  /** The moment the timeline layers are drawn at; the canvas redraws them as it moves (no render per frame). */
  clock?: TimeClock | null;
  /** Tracks: how much of each one's past is drawn behind it (ms); `null` all of it; 0 none. The chosen and followed always show theirs. */
  trailMs?: number | null;
  /** More for the key's panel (the rows with no location). */
  foot?: ReactNode;
  /** The basemap's and tiles' credits, at the bottom right under the controls. */
  attribution?: string;
  /** The Layers panel at the bottom left (`false`: none). */
  layersPanel?: boolean;
  /** The Layers panel open at first (default: open on a map 32rem by 36rem or larger). */
  defaultLayersOpen?: boolean;
  /** Every switchable layer, shown or hidden (the hidden ones are not in `layers`). */
  layerRows?: readonly MapLayerRow[];
  /** Show or hide a layer from the panel's checkboxes. */
  onShowLayer?: (id: string, shown: boolean) => void;
  /**
   * A right-click, a long press, or Shift+F10 / the context-menu key on the surface (at its centre): where
   * (viewport px), the point, and the features within reach, nearest first. Without it the browser's own menu.
   */
  onMenu?: (m: { at: { x: number; y: number }; lngLat: LonLat; found: (GeoMapSelection & { name: string })[] }) => void;
}

/** A press held this long on a touch screen opens the menu (a move past LONG_PRESS_SLOP cancels it). */
export const LONG_PRESS_MS = 550;
const LONG_PRESS_SLOP = 10;

/** A frame under this size folds the Layers panel to its button until it is opened (32rem by 36rem). */
const KEY_FOLD_W = 512;
const KEY_FOLD_H = 576;

/** The least zoom a revealed feature is shown at (a city's streets, roughly). */
export const REVEAL_ZOOM = 6;

/** The most feature buttons drawn over the canvas; above it the list is the route. */
export const MAX_BUTTONS = 50;

/** The frame's own controls drawn over the map: search, card, key, the controls column, the time bar. */
const CHROME = ['find-open', 'find-field', 'find-results', 'card', 'key', 'note', 'follow', 'status', 'time', 'column', 'fullscreen', 'timebar']
  .map((p) => `[data-geomap-part="${p}"]`).join(', ');
/**
 * Whether a feature button at (x, y) in the map's pixels would sit under the frame's controls: its 24px
 * target (WCAG 2.5.8) overlaps one. Such a point is still drawn and counted; it gets no button until the map
 * moves it clear (the chosen and followed keep theirs).
 */
export function underChrome(frame: HTMLElement | null, container: HTMLElement): (x: number, y: number) => boolean {
  if (!frame) return () => false;
  const o = container.getBoundingClientRect();
  const rects = [...frame.querySelectorAll<HTMLElement>(CHROME)]
    .map((e) => e.getBoundingClientRect())
    .filter((r) => r.width > 0 && r.height > 0)
    .map((r) => ({ l: r.left - o.left - 12, t: r.top - o.top - 12, r: r.right - o.left + 12, b: r.bottom - o.top + 12 }));
  return (x, y) => rects.some((r) => x > r.l && x < r.r && y > r.t && y < r.b);
}
/** While following, how often the view is reported (sources load for it). */
export const FOLLOW_REPORT_MS = 2000;
/** How often the buttons over moving points are placed again. */
export const BUTTONS_MS = 250;

let protocolAdded = false;
function ensureProtocol() {
  if (protocolAdded) return;
  addProtocol('pmtiles', new Protocol().tilev4 as Parameters<typeof addProtocol>[1]);
  protocolAdded = true;
}

const media = (q: string) => (typeof window !== 'undefined' && typeof window.matchMedia === 'function' ? window.matchMedia(q) : null);
const reducedMotion = () => !!media('(prefers-reduced-motion: reduce)')?.matches;
const forcedColors = () => !!media('(forced-colors: active)')?.matches;

/** The tokens, read again whenever the page's theme can have changed. */
function useMapTokens(host: RefObject<HTMLElement | null>): MapTokens | null {
  const [tokens, setTokens] = useState<MapTokens | null>(null);
  useEffect(() => {
    const el = host.current;
    if (!el) return undefined;
    let last = '';
    const read = () => {
      const t = readMapTokens(el, forcedColors());
      const key = JSON.stringify(t);
      if (key !== last) { last = key; setTokens(t); }
    };
    read();
    const mo = new MutationObserver(read);
    for (const node of [document.documentElement, document.body]) mo.observe(node, { attributes: true, attributeFilter: ['class', 'data-theme', 'style'] });
    const queries = ['(prefers-color-scheme: dark)', '(forced-colors: active)'].map(media).filter(Boolean) as MediaQueryList[];
    for (const q of queries) q.addEventListener('change', read);
    return () => { mo.disconnect(); for (const q of queries) q.removeEventListener('change', read); };
  }, [host]);
  return tokens;
}

interface Overlay {
  key: string;
  name: string;
  x: number;
  y: number;
  layer: string;
  /** Where it is on the map (and its height): every frame of a move re-places it from here. */
  at: LonLat;
  alt: number;
  /** A cluster: its id and count. */
  cluster?: { id: number; count: number; at: LonLat };
  /** Its name is drawn beside it (markers only, where it fits). */
  label?: boolean;
  /** Chosen or followed: a ring round it, so its name starts past the ring. */
  ring?: boolean;
  /** Stepped back while another point is followed: its name steps back with it. */
  dim?: boolean;
  /** Its track is held and dimmed (no fix, or ended): its name is dimmed beside it. */
  stale?: boolean;
}

/** Each points layer's count in a view: every point, wherever it is drawn (bubbles and density included). */
type Counts = Record<string, number>;
const SEP = '\u0001';

/**
 * The padding a fit leaves so no feature lands under the controls' column:
 * beside a tall column, on the right; over a wide one, at the bottom. A frame
 * too small for that falls back to an even edge.
 */
function fitPadding(frame: HTMLElement | null, pad: HTMLElement | null): number | { top: number; right: number; bottom: number; left: number } {
  const r = pad?.getBoundingClientRect();
  if (!frame || !r || !r.width || !r.height) return 32;
  const edge = 24; const clear = 8 + 12; // the pad's inset, then a gap
  const p = r.width > r.height
    ? { top: edge, right: edge, bottom: r.height + clear, left: edge }
    : { top: edge, right: r.width + clear, bottom: edge, left: edge };
  return p.left + p.right < frame.clientWidth - 48 && p.top + p.bottom < frame.clientHeight - 48 ? p : 8;
}

/**
 * The layers as the style sees them: a live layer's rows are left out (they
 * are written into its source in place), so new rows never change the style.
 * The same array comes back while the structure is the same.
 */
function useStructure(layers: CanvasLayer[]): CanvasLayer[] {
  const prev = useRef<{ sig: unknown[]; out: CanvasLayer[] } | null>(null);
  const sig = layers.map(structureKey);
  const p = prev.current;
  if (p && p.sig.length === sig.length && sig.every((s, i) => s === p.sig[i])) return p.out;
  const out = layers.map(structureOf);
  prev.current = { sig, out };
  return out;
}


const rgba = (c: string, a = 1): [number, number, number, number] => {
  const v = parseColor(c) ?? [0, 0, 0];
  return [v[0] / 255, v[1] / 255, v[2] / 255, a];
};

/** A move the follow made (not the user's). */
const byFollow = (e: unknown) => !!(e as { geomapFollow?: boolean } | null)?.geomapFollow;

/** Whether a point is on the far side of the globe from the view's centre (roughly; tilt ignored). */
const behindGlobe = (center: LonLat, p: LonLat) => distanceKm(center, p) > ((Math.PI / 2) * EARTH_RADIUS_M / 1000) * 0.97;

export default function GeoMapCanvas({
  layers, basemap, label, describedBy, selected, onSelect, view = { fit: 'layers' }, workerUrl, legend, onError,
  projection = 'flat', view3d = false, follow = null, onFollowEnd, onView, api, status, onChoose, reveal = null, card = null, spot = null,
  find = null, followChip = null, time = null, timeBar = null, clock = null, trailMs = 0, foot = null, attribution, layersPanel = true, defaultLayersOpen, layerRows = [], onShowLayer, onMenu,
}: GeoMapCanvasProps) {
  const onMenuRef = useRef(onMenu);
  onMenuRef.current = onMenu;
  /** Opens the menu at a point in the canvas (px), from a feature button too. */
  const menuAtRef = useRef<((x: number, y: number) => void) | null>(null);
  /** A feature button's own right-click, Shift+F10 or context-menu key: the menu at its point. */
  const buttonMenu = (el: HTMLElement) => {
    const c = mapRef.current?.getCanvas().getBoundingClientRect();
    const b = el.getBoundingClientRect();
    if (c) menuAtRef.current?.(b.left + b.width / 2 - c.left, b.top + b.height / 2 - c.top);
  };
  // Each layer's count in view, for the Layers panel (set only when it changes).
  const [layerCounts, setLayerCounts] = useState<Record<string, number>>({});
  const root = useRef<HTMLDivElement>(null);
  const holder = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibre | null>(null);
  const padRef = useRef<HTMLDivElement>(null);
  const columnRef = useRef<HTMLDivElement>(null);
  const summaryId = useId();
  const [summary, setSummary] = useState('');
  const [full, setFull] = useState(false);
  const tokens = useMapTokens(root);
  const [overlay, setOverlay] = useState<Overlay[]>([]);
  const [inView, setInView] = useState(0);
  /** More features in view than buttons are drawn for (the chosen and followed still get theirs). */
  const [crowded, setCrowded] = useState(false);
  // The key: open or folded as the person left it; until then, folded on a small map and open on a large one.
  const [keyOpen, setKeyOpen] = useState<boolean | null>(null);
  const [small, setSmall] = useState(false);
  // While a card is open the panel folds; opened during that card, it stays open until the card closes.
  const cardOpen = !!card;
  const [cardKeyOpen, setCardKeyOpen] = useState<boolean | null>(null);
  useEffect(() => { setCardKeyOpen(null); }, [cardOpen]);
  const frameRef = useRef<HTMLDivElement>(null);
  const keyId = useId();
  useEffect(() => {
    const el = frameRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(() => setSmall(el.clientWidth < KEY_FOLD_W || el.clientHeight < KEY_FOLD_H));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const [said, setSaid] = useState('');
  const [camera, setCamera] = useState({ bearing: 0, pitch: 0 });
  const onErrorRef = useRef(onError);
  onErrorRef.current = onError;
  const onViewRef = useRef(onView);
  onViewRef.current = onView;
  const onFollowEndRef = useRef(onFollowEnd);
  onFollowEndRef.current = onFollowEnd;
  const followRef = useRef(follow);
  followRef.current = follow;
  const layersRef = useRef(layers);
  layersRef.current = layers;
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;
  const onChooseRef = useRef(onChoose);
  onChooseRef.current = onChoose;
  /** Every feature drawn in view (or in a box), where it is on screen: set by the buttons' effect. */
  const collectRef = useRef<((box?: [[number, number], [number, number]]) => { items: Overlay[]; count: number }) | null>(null);
  /** The map has fired its one `load` (a new map starts over). */
  const loadedRef = useRef(false);

  // Live data: the motion of each moving layer, the trails, the sources written to.
  const motion = useRef(new Map<string, MotionLayer>());
  /** Timeline layers (recorded tracks, point events): drawn at the clock's time. */
  const timelines = useRef(new Map<string, TimelineLayer>());
  /** Where a moving or timeline layer's features are drawn now. */
  const movingOf = (id: string): MotionLayer | TimelineLayer | undefined => motion.current.get(id) ?? timelines.current.get(id);
  const trails = useRef(new Map<string, TrailBook>());
  const pushedTo = useRef(new Map<string, unknown>());
  const raised = useRef<RaisedLayer>(new RaisedLayer('geomap-raised', MercatorCoordinate));
  const governor = useRef(new RateGovernor());
  const [rate, setRate] = useState<Rate | 'still'>(30);

  const structure = useStructure(layers);
  // How each points layer is drawn: `auto` resolves from what is in view (the buttons' effect counts it).
  const [modes, setModes] = useState<Record<string, PointMode>>({});
  const modeSig = layers.filter((l) => l.kind === 'points').map((l) => `${l.id}${SEP}${pointModeOf(l, modes)}`).join(SEP + SEP);
  const modesNow = useMemo(() => Object.fromEntries(modeSig ? modeSig.split(SEP + SEP).map((p) => p.split(SEP) as [string, PointMode]) : []), [modeSig]);
  const modesRef = useRef(modesNow);
  modesRef.current = modesNow;
  // How much a density layer's weight is halved for its count in view (a step, so the style changes only on a doubling).
  const [heat, setHeat] = useState<Record<string, number>>({});
  const heatSig = Object.keys(heat).sort().map((k) => `${k}${SEP}${heat[k]}`).join(SEP + SEP);
  const followKey = follow ? `${follow.layer}${SEP}${follow.key}` : '';
  const style = useMemo(
    () => (tokens ? mapStyle({ tokens, basemap, layers: structure, selected, projection, follow, modes: modesNow, heat }) : null),
    [tokens, basemap, structure, selected, projection, followKey, modesNow, heatSig], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const cap = detailCap(basemap);
  const capRef = useRef(cap);
  capRef.current = cap;
  const styleRef = useRef(style);
  styleRef.current = style;
  const bounds = useMemo(() => layersBounds(layers), [layers]);
  const boundsRef = useRef(bounds);
  boundsRef.current = bounds;
  const extruded = layers.some((l) => l.kind === 'extrusion');
  const cam = camera3d(view3d, extruded, layers.some((l) => l.raised));
  const { controls: controls3d, maxPitch, pitch: tilt } = cam;
  const anyMotion = layers.some((l) => l.motion);

  // ------------------------------------------------------------- writing live rows

  /** Write a live layer's rows into its source (a moving layer's drawn positions). */
  const push = (map: MapLibre, l: CanvasLayer) => {
    const src = map.getSource(`layer-${l.id}`) as GeoJSONSource | undefined;
    if (!src) return;
    const ml = movingOf(l.id);
    const features = ml ? ml.features() : l.collection.features;
    src.setData({ type: 'FeatureCollection', features } as unknown as GeoJSON.FeatureCollection);
    pushedTo.current.set(l.id, src);
    if (modesRef.current[l.id] === 'cluster') pushOverview(map, l);
  };
  /** A live layer's bubbles: its clustered copy, written at the fix rate (not every frame) and only while drawn. */
  const overviewAt = useRef(new Map<string, unknown>());
  const pushOverview = (map: MapLibre, l: CanvasLayer) => {
    const src = map.getSource(`overview-${l.id}`) as GeoJSONSource | undefined;
    if (!src) return;
    const ml = movingOf(l.id);
    // The chosen and followed are drawn on their own, never counted into a bubble (as in the style).
    const apart = [selectedRef.current, followRef.current].flatMap((s) => (s && s.layer === l.id ? [s.key] : []));
    const all = ml ? ml.features() : l.collection.features;
    const features = apart.length ? all.filter((f) => !apart.includes(String(f.properties._k))) : all;
    src.setData({ type: 'FeatureCollection', features } as unknown as GeoJSON.FeatureCollection);
    overviewAt.current.set(l.id, src);
  };
  /** Bubbles that were not written yet (a new style, or `auto` just moved to them). */
  const fillOverviews = (map: MapLibre) => {
    for (const l of layersRef.current) {
      if (!isLive(l) || modesRef.current[l.id] !== 'cluster') continue;
      if (map.getSource(`overview-${l.id}`) !== overviewAt.current.get(l.id)) pushOverview(map, l);
    }
  };

  /** Areas: the classes written into the engine's feature state, per layer, with the source they went to. */
  const areaWritten = useRef(new Map<string, { src: unknown; state: Readonly<Record<string, number>> }>());
  /**
   * Write each areas layer's classes into the feature state: only the areas
   * whose class changed (all of them into a new source). Geometry is never
   * sent again for a new value. Before the style has loaded nothing is written;
   * its load writes everything.
   */
  const writeAreas = (map: MapLibre) => {
    const t0 = performance.now();
    let writes = 0;
    for (const l of layersRef.current) {
      if (l.kind !== 'areas' || !l.areas || l.areas.outline) continue;
      const id = `layer-${l.id}`;
      const src = map.getSource(id);
      if (!src) continue;
      const had = areaWritten.current.get(l.id);
      const prev = had && had.src === src ? had.state : null;
      const next = l.areas.state;
      if (prev === next) continue;
      const at = l.areas.tiles ? { source: id, sourceLayer: l.areas.tiles.sourceLayer } : { source: id };
      try {
        for (const k in next) if (!prev || prev[k] !== next[k]) { map.setFeatureState({ ...at, id: k }, { c: next[k] }); writes++; }
        if (prev) for (const k in prev) if (!(k in next)) { map.setFeatureState({ ...at, id: k }, { c: -1 }); writes++; }
      } catch {
        areaWritten.current.delete(l.id);
        continue;
      }
      areaWritten.current.set(l.id, { src, state: next });
    }
    if (writes) {
      root.current?.setAttribute('data-geomap-area-writes', String(writes));
      root.current?.setAttribute('data-geomap-area-ms', (performance.now() - t0).toFixed(2));
    }
  };

  /** The raised layer's paths: raised links, stems under raised points, raised trails. */
  const drawRaised = (map: MapLibre) => {
    const t = tokensRef.current;
    if (!t) return;
    const paths: RaisedPath[] = [];
    const sel = selectedRef.current;
    const toneColour = (tone: string | undefined) => (t.forced ? t.ink : (tone && t.tones[tone]) || t.series[0]);
    for (const l of layersRef.current) {
      if (l.kind === 'links' && l.raised) {
        for (const f of l.collection.features) {
          if (!f.geometry || f.geometry.type !== 'LineString') continue;
          const ll = f.geometry.coordinates as LonLat[];
          const pr = f.properties;
          const h = linkHeights(ll.length, pr._a ?? 0, pr._ab ?? 0, pr._ap ?? 0);
          if (sel && sel.layer === l.id && sel.key === pr._k) paths.push({ ll, h, rgba: rgba(t.selected), width: (pr._w ?? 2) + 5, dash: 0 });
          paths.push({ ll, h, rgba: rgba(toneColour(pr._t), 0.9), width: pr._w ?? 2, dash: pr._d ?? 0 });
        }
      }
      if (l.kind === 'points' && l.raised) {
        const ml = movingOf(l.id);
        const stem = rgba(t.forced ? t.ink : t.inkMuted, 0.55);
        const each = ml ? [...ml.keys()].map((k) => { const g = ml.get(k)!; return { p: g.p, a: g.props._a ?? 0 }; })
          : l.collection.features.map((f) => ({ p: f.geometry!.coordinates as LonLat, a: f.properties._a ?? 0 }));
        for (const { p, a } of each) if (a > 0) paths.push({ ll: [p, p], h: [0, a], rgba: stem, width: 1, dash: 0 });
        const tl = timelines.current.get(l.id);
        if (tl) {
          const ink = rgba(t.forced ? t.ink : t.inkMuted, 0.55);
          // A raised track's trail is its ground track: drawn on the ground under it.
          for (const [, path] of timelineTrails(l.id, tl)) paths.push({ ll: path, h: path.map(() => 0), rgba: ink, width: 1.5, dash: 0 });
        }
        const book = tl ? undefined : trails.current.get(l.id);
        if (book) {
          const ink = rgba(t.forced ? t.ink : t.inkMuted, 0.55);
          for (const [, pts] of book.entries()) if (pts.length > 1) paths.push({ ll: pts.map((q) => q.p), h: pts.map((q) => q.h ?? 0), rgba: ink, width: 1.5, dash: 0 });
        }
      }
    }
    raised.current.setPaths(paths);
    const need = paths.length > 0;
    const has = !!map.getLayer(raised.current.id);
    if (need && !has) {
      // Under the first points layer, so raised lines never cover the markers.
      const before = layersRef.current.find((x) => x.kind === 'points' && map.getLayer(`${x.id}-points`));
      try { map.addLayer(raised.current, before ? `${before.id}-points` : undefined); } catch { /* the style is not ready; drawn again on its load */ }
    } else if (!need && has) map.removeLayer(raised.current.id);
  };
  const tokensRef = useRef(tokens);
  tokensRef.current = tokens;
  const selectedRef = useRef(selected);
  selectedRef.current = selected;

  /**
   * A timeline layer's trails: every shown track's for `trailMs` behind it (all of its past with `null`), and
   * the chosen and followed ones' whole past whatever the length (where they have been is what was asked).
   */
  const timelineTrails = (id: string, tl: TimelineLayer) => {
    const len = trailMsRef.current;
    const picked = new Set([selectedRef.current, followRef.current].flatMap((s) => (s && s.layer === id ? [s.key] : [])));
    const out = new Map(len === 0 ? [] : tl.trails(len ?? null));
    if (picked.size) for (const [k, path] of tl.trails(null, picked)) out.set(k, path);
    return [...out.entries()];
  };
  /** Flat trails (raised ones are in the raised layer). */
  const drawTrails = (map: MapLibre) => {
    for (const l of layersRef.current) {
      if (l.kind !== 'points' || !l.trail || l.raised) continue;
      const tl = timelines.current.get(l.id);
      if (tl) {
        const src = map.getSource(`trail-${l.id}`) as GeoJSONSource | undefined;
        if (!src) continue;
        const features = timelineTrails(l.id, tl).map(([k, path]) => ({ type: 'Feature', properties: { _k: k }, geometry: { type: 'LineString', coordinates: path } }));
        src.setData({ type: 'FeatureCollection', features } as unknown as GeoJSON.FeatureCollection);
        continue;
      }
      const src = map.getSource(`trail-${l.id}`) as GeoJSONSource | undefined;
      const book = trails.current.get(l.id);
      if (!src || !book) continue;
      const features = [...book.entries()].filter(([, pts]) => pts.length > 1).map(([k, pts]) => ({ type: 'Feature', properties: { _k: k }, geometry: { type: 'LineString', coordinates: pts.map((q) => q.p) } }));
      src.setData({ type: 'FeatureCollection', features } as unknown as GeoJSON.FeatureCollection);
    }
  };

  // Make the map once the tokens are known; set the style again when its structure changes.
  useEffect(() => {
    if (!style || !holder.current) return;
    const off = styleUrls(style).filter((u) => !isSameOrigin(u));
    if (workerUrl && !isSameOrigin(workerUrl)) off.push(workerUrl);
    if (off.length) { onErrorRef.current(new Error(`The map loads tiles from this site only; refused: ${off.join(', ')}`)); return; }
    const existing = mapRef.current;
    // `data-geomap-idle` is 1 once the engine has drawn everything the style asks for (tests wait on it).
    root.current?.setAttribute('data-geomap-idle', '0');
    if (existing) {
      // The live sources keep what the map holds now: the diff leaves them alone, so new styles never blank them.
      const live = new Set(layersRef.current.filter(isLive).flatMap((l) => [`layer-${l.id}`, `overview-${l.id}`]));
      existing.setStyle(style as unknown as StyleSpecification, {
        diff: true,
        transformStyle: (prev, next) => {
          if (!prev) return next;
          const sources = { ...next.sources };
          for (const id of live) if (prev.sources[id] && sources[id]) sources[id] = prev.sources[id];
          for (const id of Object.keys(sources)) if (id.startsWith('trail-') && prev.sources[id]) sources[id] = prev.sources[id];
          return { ...next, sources };
        },
      });
      // Bubbles just turned on show what the map holds now, not an empty copy.
      fillOverviews(existing);
      drawRaised(existing);
      writeAreas(existing);
      return;
    }
    let map: MapLibre;
    loadedRef.current = false;
    try {
      if (workerUrl && getWorkerUrl() !== workerUrl) setWorkerUrl(workerUrl);
      ensureProtocol();
      const reduce = reducedMotion();
      const start = 'center' in view ? { center: view.center, zoom: view.zoom } : bounds ? { bounds, fitBoundsOptions: { padding: fitPadding(holder.current, columnRef.current), maxZoom: Math.min(9, cap) } } : { center: [0, 20] as LonLat, zoom: 1 };
      map = new MapLibre({
        container: holder.current,
        style: style as unknown as StyleSpecification,
        ...start,
        attributionControl: false,
        dragRotate: controls3d,
        pitchWithRotate: controls3d,
        touchPitch: controls3d,
        maxPitch: controls3d ? maxPitch : 0,
        pitch: controls3d ? tilt : 0,
        bearing: cam.bearing,
        keyboard: true,
        // Live layers change every second: no fade between their redraws.
        fadeDuration: reduce || layersRef.current.some(isLive) ? 0 : 300,
        transformRequest: (url) => {
          if (!isSameOrigin(url.replace(/^pmtiles:\/\//, ''))) throw new Error(`The map refused a request off this site: ${url}`);
          return { url };
        },
      });
    } catch (e) {
      onErrorRef.current(e);
      return;
    }
    mapRef.current = map;
    if (!controls3d) { map.keyboard.disableRotation(); map.touchZoomRotate.disableRotation(); }
    const canvas = map.getCanvas();
    canvas.setAttribute('role', 'application');
    canvas.setAttribute('aria-roledescription', 'map');
    canvas.setAttribute('aria-describedby', [describedBy, summaryId].filter(Boolean).join(' '));
    canvas.setAttribute('data-geomap-part', 'surface');
    // The patterns and markers are registered as soon as each style loads (a
    // tile laid out before its image exists draws without it until the next
    // layout), and on demand for any the style asks for later.
    const addImage = (id: string) => {
      if (map.hasImage(id)) return;
      const m = MARKERS.find((k) => markerName(k) === id);
      if (m) { map.addImage(id, markerPixels(m), { sdf: true }); return; }
      const p = parsePatternName(id);
      if (p) map.addImage(id, patternPixels(p.kind, p.ink, p.fill));
    };
    const repush = () => {
      for (const l of layersRef.current) if (isLive(l) && map.getSource(`layer-${l.id}`) !== pushedTo.current.get(l.id)) push(map, l);
      writeAreas(map);
      fillOverviews(map);
      drawTrails(map);
      drawRaised(map);
    };
    map.on('style.load', () => {
      for (const id of patternIds(styleRef.current)) addImage(id);
      for (const k of MARKERS) addImage(markerName(k));
      repush();
    });
    map.on('styleimagemissing', (e) => addImage(e.id));
    let loaded = false;
    map.on('load', () => { loaded = true; loadedRef.current = true; fillWorld(); report(); setCamera({ bearing: Math.round(map.getBearing()), pitch: Math.round(map.getPitch()) }); });
    map.on('idle', () => root.current?.setAttribute('data-geomap-idle', '1'));
    map.on('error', (e: { error?: unknown; sourceId?: string }) => {
      if (!loaded || e.sourceId === 'basemap') onErrorRef.current(e.error ?? e);
    });
    // The view, for the sources: on each settle, and every few seconds while following.
    let lastFollowReport = 0;
    const report = () => {
      const b = map.getBounds();
      const c = map.getCenter();
      const bbox: BBox = [b.getWest(), b.getSouth(), b.getEast(), b.getNorth()];
      onViewRef.current?.({ bbox, zoom: map.getZoom(), center: [c.lng, c.lat] });
    };
    map.on('moveend', (e: unknown) => {
      if (byFollow(e)) {
        const now = Date.now();
        if (now - lastFollowReport < FOLLOW_REPORT_MS) return;
        lastFollowReport = now;
      }
      report();
      setCamera({ bearing: Math.round(map.getBearing()), pitch: Math.round(map.getPitch()) });
    });
    // A user's drag or arrow key ends following; zooming, turning and tilting keep it.
    map.on('dragstart', () => { if (followRef.current) onFollowEndRef.current?.('pan'); });
    canvas.addEventListener('keydown', (e) => {
      const why = followRef.current ? endsFollow(e) : null;
      if (why) onFollowEndRef.current?.(why);
    });
    // The flat world as wide as the frame, never two side by side.
    const fillWorld = () => {
      const flat = projectionRef.current === 'flat';
      map.setMinZoom(flat ? fillZoom(map.getContainer().clientWidth) : 0);
    };
    map.on('resize', fillWorld);
    /**
     * The area under a point: the top filled area, else the top outline (an
     * outline over a fill never takes the pointer from the values under it).
     */
    const areaAt = (x: number, y: number): (Placed & { source: string; sourceLayer?: string }) | null => {
      const areas = layersRef.current.filter((l) => l.kind === 'areas' && l.areas && map.getLayer(`${l.id}-fill`));
      for (const outline of [false, true]) {
        const ids = areas.filter((l) => l.areas!.outline === outline).map((l) => `${l.id}-fill`);
        if (!ids.length) continue;
        const f = map.queryRenderedFeatures([x, y], { layers: ids })[0];
        if (!f) continue;
        const l = areas.find((a) => `${a.id}-fill` === f.layer.id)!;
        const key = String(f.id ?? (f.properties as Record<string, unknown>)?._k ?? '');
        if (!key) continue;
        return { layer: l.id, key, name: l.areas!.names[key] ?? key, x, y, source: f.source, ...(f.sourceLayer ? { sourceLayer: f.sourceLayer } : {}) };
      }
      return null;
    };
    // Hover: the area under the pointer is outlined (the feature state, so nothing is drawn again but its border).
    let hovered: { source: string; sourceLayer?: string; id: string } | null = null;
    let hoverAt: { x: number; y: number } | null = null;
    let hoverFrame = 0;
    const hoverTo = (next: typeof hovered) => {
      if (hovered && next && hovered.source === next.source && hovered.id === next.id) return;
      try {
        if (hovered) map.setFeatureState(hovered, { hover: false });
        if (next) map.setFeatureState(next, { hover: true });
      } catch { /* the style is loading */ }
      hovered = next;
      canvas.style.cursor = next ? 'pointer' : '';
    };
    map.on('mousemove', (e: { point: { x: number; y: number } }) => {
      if (!layersRef.current.some((l) => l.kind === 'areas')) return;
      hoverAt = e.point;
      if (hoverFrame) return;
      hoverFrame = requestAnimationFrame(() => {
        hoverFrame = 0;
        const a = hoverAt ? areaAt(hoverAt.x, hoverAt.y) : null;
        hoverTo(a ? { source: a.source, ...(a.sourceLayer ? { sourceLayer: a.sourceLayer } : {}), id: a.key } : null);
      });
    });
    map.on('mouseout', () => { hoverAt = null; hoverTo(null); });
    map.on('style.load', () => { hovered = null; });
    // A click or tap: the features drawn within reach of it (moving ones where they are drawn now).
    map.on('click', (e: { point: { x: number; y: number }; originalEvent?: MouseEvent }) => {
      if (!onSelectRef.current) return;
      const collect = collectRef.current;
      if (!collect) return;
      const { x, y } = e.point;
      const r = HIT_RADIUS;
      const { items } = collect([[x - r, y - r], [x + r, y + r]]);
      const placed: Placed[] = items.map((o) => ({ layer: o.layer, key: o.key, name: o.name, x: o.x, y: o.y, cluster: !!o.cluster }));
      const hit = pickAt(placed, x, y, r);
      if (hit.features.length === 1 || (hit.features.length > 1 && !onChooseRef.current)) {
        onSelectRef.current({ layer: hit.features[0].layer, key: hit.features[0].key });
      } else if (hit.features.length > 1) {
        const rect = canvas.getBoundingClientRect();
        const at = e.originalEvent ? { x: e.originalEvent.clientX, y: e.originalEvent.clientY } : { x: rect.left + x, y: rect.top + y };
        onChooseRef.current!(hit.features.map((f) => ({ layer: f.layer, key: f.key, name: f.name })), at);
      } else if (hit.cluster) {
        const o = items.find((i) => i.layer === hit.cluster!.layer && i.key === hit.cluster!.key);
        if (o) zoomIntoRef.current(o);
      } else if (areaAt(x, y)) {
        // No point within reach: the area under the click.
        const a = areaAt(x, y)!;
        onSelectRef.current({ layer: a.layer, key: a.key });
      } else if (Object.values(modesRef.current).includes('density')) {
        // A density view has nothing to pick: a click zooms in where it landed (to the basemap's detail first).
        const z = map.getZoom();
        map.easeTo({ zoom: z < capRef.current ? Math.min(z + 2, capRef.current) : z + 2, around: map.unproject([x, y]), duration: reducedMotion() ? 0 : 300 });
      }
    });
    if (api) {
      api.current = {
        zoomTo: (z) => { const d = reducedMotion() ? 0 : 300; map.easeTo({ zoom: z, duration: d }); },
        zoomInAt: (at) => {
          const r = canvas.getBoundingClientRect();
          map.easeTo({ zoom: map.getZoom() + 2, around: map.unproject([at.x - r.left, at.y - r.top]), duration: reducedMotion() ? 0 : 300 });
        },
        centreAt: (at) => { map.easeTo({ center: at, duration: reducedMotion() ? 0 : 300 }); },
        zoomOut: () => { map.zoomOut({ duration: reducedMotion() ? 0 : 300 }); },
        reset: () => {
          const duration = reducedMotion() ? 0 : 300;
          const b = boundsRef.current;
          if (b) map.fitBounds(b, { padding: fitPadding(holder.current, columnRef.current), maxZoom: Math.min(9, capRef.current), duration, bearing: 0, pitch: 0 });
          else map.easeTo({ center: [0, 20], zoom: 1, bearing: 0, pitch: 0, duration });
        },
      };
    }
    // The menu: what is within reach of a point (px in the canvas), and the point itself.
    const menuAt = (x: number, y: number) => {
      if (!onMenuRef.current) return;
      const r = HIT_RADIUS;
      const collect = collectRef.current;
      const items = collect ? collect([[x - r, y - r], [x + r, y + r]]).items : [];
      const placed: Placed[] = items.map((o) => ({ layer: o.layer, key: o.key, name: o.name, x: o.x, y: o.y, cluster: !!o.cluster }));
      const hit = pickAt(placed, x, y, r);
      const ll = map.unproject([x, y]);
      const box = canvas.getBoundingClientRect();
      const area = areaAt(x, y);
      const found = [...hit.features, ...(area ? [area] : [])].map((f) => ({ layer: f.layer, key: f.key, name: f.name }));
      onMenuRef.current?.({ at: { x: box.left + x, y: box.top + y }, lngLat: [ll.lng, ll.lat], found });
    };
    menuAtRef.current = menuAt;
    let pressedAt = 0;
    canvas.addEventListener('contextmenu', (e) => {
      if (!onMenuRef.current) return;
      e.preventDefault();
      // A long press already opened it (a touch browser sends its own contextmenu after).
      if (Date.now() - pressedAt < 1000) return;
      const box = canvas.getBoundingClientRect();
      menuAt(e.clientX - box.left, e.clientY - box.top);
    });
    canvas.addEventListener('keydown', (e) => {
      if (!onMenuRef.current || !(e.key === 'ContextMenu' || (e.key === 'F10' && e.shiftKey))) return;
      e.preventDefault();
      menuAt(canvas.clientWidth / 2, canvas.clientHeight / 2);
    });
    // A long press on a touch screen.
    let press: { id: number; x: number; y: number; timer: ReturnType<typeof setTimeout> } | null = null;
    const endPress = () => { if (press) clearTimeout(press.timer); press = null; };
    canvas.addEventListener('pointerdown', (e) => {
      endPress();
      if (e.pointerType !== 'touch' || !onMenuRef.current) return;
      const box = canvas.getBoundingClientRect();
      const x = e.clientX - box.left; const y = e.clientY - box.top;
      press = { id: e.pointerId, x: e.clientX, y: e.clientY, timer: setTimeout(() => { press = null; pressedAt = Date.now(); menuAt(x, y); }, LONG_PRESS_MS) };
    });
    canvas.addEventListener('pointermove', (e) => { if (press && e.pointerId === press.id && Math.hypot(e.clientX - press.x, e.clientY - press.y) > LONG_PRESS_SLOP) endPress(); });
    canvas.addEventListener('pointerup', endPress);
    canvas.addEventListener('pointercancel', endPress);
  }, [style]); // eslint-disable-line react-hooks/exhaustive-deps

  const projectionRef = useRef(projection);
  projectionRef.current = projection;
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !map.loaded()) return;
    map.setMinZoom(projection === 'flat' ? fillZoom(map.getContainer().clientWidth) : 0);
  }, [projection]);

  useEffect(() => () => { mapRef.current?.remove(); mapRef.current = null; if (api) api.current = null; }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // The surface's name says what the keys do.
  useEffect(() => {
    mapRef.current?.getCanvas().setAttribute('aria-label', `${label}. Map: arrow keys move it, plus and minus zoom${controls3d ? ', Shift with the arrow keys turns and tilts it' : ''}.`);
  }, [label, controls3d, style]);

  // Tilt and turn are on only for 3D; an extrusion opens tilted.
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (controls3d) {
      map.setMaxPitch(maxPitch); map.dragRotate.enable(); map.touchPitch.enable(); map.keyboard.enableRotation(); map.touchZoomRotate.enableRotation();
      if (tilt && map.getPitch() === 0) map.setPitch(tilt);
    } else {
      map.setPitch(0); map.setBearing(0); map.setMaxPitch(0); map.dragRotate.disable(); map.touchPitch.disable(); map.keyboard.disableRotation(); map.touchZoomRotate.disableRotation();
    }
  }, [controls3d, tilt, maxPitch]);

  // New rows for the live layers: written in place, moving ones through their motion.
  useEffect(() => {
    const map = mapRef.current;
    const now = Date.now();
    const still = reducedMotion() || rate === 0 || rate === 'still';
    const ids = new Set<string>();
    for (const l of layers) {
      if (!isLive(l)) continue;
      ids.add(l.id);
      if (l.motion) {
        let ml = motion.current.get(l.id);
        if (!ml) { ml = new MotionLayer(l.motion.maxExtrapolateMs); motion.current.set(l.id, ml); }
        ml.capMs = l.motion.maxExtrapolateMs;
        ml.ingest(l.collection.features, now, still);
      }
      if (l.timeline) {
        let tl = timelines.current.get(l.id);
        if (!tl) { tl = new TimelineLayer(); timelines.current.set(l.id, tl); }
        tl.ingest(l.timeline, l.collection.features);
        tl.frame(clockRef.current?.t ?? Date.now());
      } else if (l.trail) {
        let book = trails.current.get(l.id);
        if (!book) { book = new TrailBook(l.trail); trails.current.set(l.id, book); }
        const keys = new Set<string>();
        for (const f of l.collection.features) {
          if (!f.geometry) continue;
          keys.add(f.properties._k);
          book.record(f.properties._k, f.geometry.coordinates as LonLat, now, f.properties._a);
        }
        book.keepOnly(keys);
      }
      if (map) push(map, l);
    }
    for (const id of [...motion.current.keys()]) if (!ids.has(id)) motion.current.delete(id);
    for (const id of [...timelines.current.keys()]) if (!layers.some((l) => l.id === id && l.timeline)) timelines.current.delete(id);
    for (const id of [...trails.current.keys()]) if (!ids.has(id)) trails.current.delete(id);
    if (!map) return;
    writeAreas(map);
    drawTrails(map);
    drawRaised(map);
    // Following a point that is not moving, or with no motion loop: centre on its fix.
    const f = followRef.current;
    if (f && !movingOf(f.layer)) {
      const at = positionOf(f);
      if (at) map.jumpTo({ center: at }, { geomapFollow: true });
    }
  }, [layers]); // eslint-disable-line react-hooks/exhaustive-deps

  // The raised layer follows the selection and the theme too.
  useEffect(() => { if (mapRef.current) drawRaised(mapRef.current); }, [selected, tokens]); // eslint-disable-line react-hooks/exhaustive-deps

  /** Where a feature is drawn now. */
  const positionOf = (s: GeoMapSelection): LonLat | null => {
    const ml = movingOf(s.layer);
    if (ml) return ml.get(s.key)?.p ?? null;
    const l = layersRef.current.find((x) => x.id === s.layer);
    const ft = l?.collection.features.find((x) => x.properties._k === s.key);
    if (ft?.geometry?.type === 'Point') return ft.geometry.coordinates as LonLat;
    return l?.anchors?.[s.key] ?? null;
  };

  // Starting to follow: glide to the point (jump with reduced motion); a point that is gone ends it.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !follow) return;
    const at = positionOf(follow);
    if (!at) { onFollowEndRef.current?.('gone'); return; }
    // Close enough to pick it out, never past the basemap's own detail (a followed point over blank sea has
    // nothing to follow it by); a zoom the person chose that is already that close is kept.
    const l = layersRef.current.find((x) => x.id === follow.layer);
    const z = landingZoom(map.getZoom(), REVEAL_ZOOM, detailZoom(basemap), l?.minZoom ?? 0);
    const move = { center: at, ...(z !== map.getZoom() ? { zoom: z } : {}) };
    if (reducedMotion()) map.jumpTo(move, { geomapFollow: true });
    else map.easeTo({ ...move, duration: 400 }, { geomapFollow: true });
  }, [follow?.layer, follow?.key]); // eslint-disable-line react-hooks/exhaustive-deps

  // Find and "Show on map": move to the feature, close enough to pick it out (at once with reduced motion).
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !reveal) return undefined;
    if (reveal.focus) map.getCanvas().focus({ preventScroll: true });
    const go = () => {
      const at = positionOf(reveal) ?? reveal.at ?? null;
      if (!at) return;
      const l = layersRef.current.find((x) => x.id === reveal.layer);
      const zoom = landingZoom(map.getZoom(), REVEAL_ZOOM, detailZoom(basemap), l?.minZoom ?? 0);
      const move = { center: at, zoom: l?.maxZoom !== undefined ? Math.min(zoom, l.maxZoom) : zoom };
      if (reducedMotion()) map.jumpTo(move); else map.easeTo({ ...move, duration: 500 });
    };
    // Not map.loaded(): a live source keeps that false while it loads, and 'load' fires once.
    if (loadedRef.current) { go(); return undefined; }
    map.once('load', go);
    return () => { map.off('load', go); };
  }, [reveal?.seq, style !== null]); // eslint-disable-line react-hooks/exhaustive-deps

  // A followed point that leaves the map ends following.
  useEffect(() => {
    if (follow && mapRef.current && !positionOf(follow)) onFollowEndRef.current?.('gone');
  }, [layers]); // eslint-disable-line react-hooks/exhaustive-deps

  // The motion loop: moving points redrawn at the governed rate; fix to fix with reduced motion.
  useEffect(() => {
    if (!anyMotion) { root.current?.removeAttribute('data-geomap-motion-rate'); return undefined; }
    const reduce = reducedMotion();
    let raf = 0; let last = 0; let lastButtons = 0; let alive = true;
    const tick = (ts: number) => {
      if (!alive) return;
      raf = requestAnimationFrame(tick);
      const map = mapRef.current;
      if (!map) return;
      const r = governor.current.rate;
      const still = reduce || r === 0;
      // Fix to fix still checks once a second, to dim what has gone quiet.
      const every = still ? 1000 : 1000 / r;
      if (ts - last < every - 2) return;
      last = ts;
      const t0 = performance.now();
      const now = Date.now();
      for (const [id, ml] of motion.current) {
        const ups = ml.frame(now, still);
        if (!ups.length) continue;
        const src = map.getSource(`layer-${id}`) as GeoJSONSource | undefined;
        if (!src || pushedTo.current.get(id) !== src) continue;
        void src.updateData({
          update: ups.map((u) => ({
            id: u.key,
            newGeometry: { type: 'Point', coordinates: u.p },
            ...(u.staleChanged ? { addOrUpdateProperties: [{ key: '_st', value: u.stale ? 1 : 0 }] } : {}),
          })),
        }).catch(() => { /* a newer write replaced this one */ });
      }
      if (layersRef.current.some((l) => l.raised && l.kind === 'points')) drawRaised(map);
      const f = followRef.current;
      if (f) { const at = positionOf(f); if (at) map.jumpTo({ center: at }, { geomapFollow: true }); }
      if (ts - lastButtons > BUTTONS_MS) { lastButtons = ts; placeButtons.current?.(); } else reproject.current?.();
      const cost = performance.now() - t0;
      const next = governor.current.sample(cost, ts);
      const shown = reduce ? 'still' : next;
      root.current?.setAttribute('data-geomap-motion-rate', String(shown === 'still' ? 'reduced' : shown === 0 ? 'fix' : shown));
      setRate((p) => (p === shown ? p : shown));
    };
    raf = requestAnimationFrame(tick);
    return () => { alive = false; cancelAnimationFrame(raf); };
  }, [anyMotion]); // eslint-disable-line react-hooks/exhaustive-deps

  // The timeline: each move of the clock (a drag, a step, Play) redraws the timeline layers once, on the next
  // frame, writing only what changed (`updateData`); React does not render per frame.
  const clockRef = useRef(clock);
  clockRef.current = clock;
  const trailMsRef = useRef(trailMs);
  trailMsRef.current = trailMs;
  const redrawTimeline = useRef<(() => void) | null>(null);
  useEffect(() => {
    if (!clock) { redrawTimeline.current = null; return undefined; }
    let raf = 0; let lastOverview = 0; let lastButtons = 0;
    const draw = () => {
      raf = 0;
      const map = mapRef.current;
      if (!map || !timelines.current.size) return;
      const t0 = performance.now();
      const t = clock.t;
      let moved = false;
      for (const [id, tl] of timelines.current) {
        const fr = tl.frame(t);
        if (!fr) continue;
        moved = true;
        const src = map.getSource(`layer-${id}`) as GeoJSONSource | undefined;
        if (!src || pushedTo.current.get(id) !== src) continue;
        void src.updateData({
          ...(fr.add.length ? { add: fr.add as unknown as GeoJSON.Feature[] } : {}),
          ...(fr.remove.length ? { remove: fr.remove } : {}),
          ...(fr.update.length ? {
            update: fr.update.map((u) => ({
              id: u.key,
              newGeometry: { type: 'Point', coordinates: u.p } as GeoJSON.Point,
              ...(Object.keys(u.props).length ? { addOrUpdateProperties: Object.entries(u.props).map(([key, value]) => ({ key, value })) } : {}),
            })),
          } : {}),
        }).catch(() => { /* a newer write replaced this one */ });
      }
      if (!moved) return;
      const now = performance.now();
      // Bubbles are a clustered copy: written again a few times a second, not every frame.
      if (now - lastOverview > 500) {
        lastOverview = now;
        for (const l of layersRef.current) if (l.timeline && modesRef.current[l.id] === 'cluster') pushOverview(map, l);
      }
      drawTrails(map);
      if (layersRef.current.some((l) => l.raised && l.timeline)) drawRaised(map);
      const f = followRef.current;
      if (f && timelines.current.has(f.layer)) { const at = positionOf(f); if (at) map.jumpTo({ center: at }, { geomapFollow: true }); }
      if (now - lastButtons > BUTTONS_MS) { lastButtons = now; placeButtons.current?.(); } else reproject.current?.();
      root.current?.setAttribute('data-geomap-timeline-ms', (performance.now() - t0).toFixed(2));
    };
    const ask = () => { if (!raf) raf = requestAnimationFrame(draw); };
    redrawTimeline.current = ask;
    const off = clock.subscribe(ask);
    ask();
    return () => { off(); if (raf) cancelAnimationFrame(raf); redrawTimeline.current = null; };
  }, [clock]); // eslint-disable-line react-hooks/exhaustive-deps
  // A new trail length, or a new choice (whose trail is always drawn), redraws the trails.
  useEffect(() => { if (mapRef.current) drawTrails(mapRef.current); }, [trailMs, selected?.layer, selected?.key, follow?.layer, follow?.key]); // eslint-disable-line react-hooks/exhaustive-deps

  // The buttons over the canvas and the in-view count.
  const placeButtons = useRef<(() => void) | null>(null);
  const reproject = useRef<(() => void) | null>(null);
  const shownRef = useRef<Overlay[]>([]);
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let lastCount = -1;
    const collect = (box?: [[number, number], [number, number]]) => {
      const w = map.getContainer().clientWidth; const h = map.getContainer().clientHeight;
      const inside = box
        ? (x: number, y: number) => x >= box[0][0] && y >= box[0][1] && x <= box[1][0] && y <= box[1][1]
        : (x: number, y: number) => x >= 0 && y >= 0 && x <= w && y <= h;
      const globe = projectionRef.current !== 'flat' && map.getZoom() < 4;
      const c = map.getCenter(); const centre: LonLat = [c.lng, c.lat];
      const place = (p: LonLat, alt = 0) => {
        if (globe && behindGlobe(centre, p)) return null;
        return (alt > 0 ? raised.current.project(p, alt, w, h) : null) ?? map.project(p);
      };
      const items: Overlay[] = [];
      const counts: Counts = {};
      /** Each layer's count in view, and the names nearest the centre: the hidden summary. */
      const perLayer: Counts = {};
      const nearest = new Nearest(centre);
      let count = 0;
      // The view on the ground, for counting points without placing each (a tilted view's is roughly right).
      const b = map.getBounds();
      const west = b.getWest(); const east = b.getEast(); const south = b.getSouth(); const north = b.getNorth();
      const inBounds = (p: LonLat) => {
        if (p[1] < south || p[1] > north) return false;
        if (east - west >= 360) return true;
        let x = p[0];
        while (x < west) x += 360;
        while (x > west + 360) x -= 360;
        return x <= east;
      };
      for (const l of layersRef.current) {
        if (l.kind === 'tiles') continue;
        if (l.kind === 'areas') {
          // A click or the menu reads the shape under the pointer (`areaAt`); the buttons and the count read the anchors.
          if (box || !l.anchors || !l.areas) continue;
          if ((l.minZoom !== undefined && map.getZoom() < l.minZoom) || (l.maxZoom !== undefined && map.getZoom() > l.maxZoom)) continue;
          for (const key in l.anchors) {
            const a = l.anchors[key];
            if (!inBounds(a)) continue;
            const p = place(a);
            if (!p || !inside(p.x, p.y)) continue;
            const name = l.areas.names[key] ?? key;
            count++;
            perLayer[l.id] = (perLayer[l.id] ?? 0) + 1;
            nearest.add(name, a);
            items.push({ key, name, x: p.x, y: p.y, layer: l.id, at: a, alt: 0 });
          }
          continue;
        }
        if (l.kind === 'choropleth' || l.kind === 'extrusion' || l.kind === 'lines' || l.kind === 'links') {
          if ((l.minZoom !== undefined && map.getZoom() < l.minZoom) || (l.maxZoom !== undefined && map.getZoom() > l.maxZoom)) continue;
          for (const f of l.collection.features) {
            const a = l.anchors?.[f.properties._k];
            if (!a) continue;
            const apex = l.kind === 'links' && l.raised ? Math.max(f.properties._ap ?? 0, ((f.properties._a ?? 0) + (f.properties._ab ?? 0)) / 2) : 0;
            const p = place(a, apex);
            if (!p || !inside(p.x, p.y)) continue;
            count++;
            perLayer[l.id] = (perLayer[l.id] ?? 0) + 1;
            if (!box) nearest.add(f.properties._n, a);
            items.push({ key: f.properties._k, name: f.properties._n, x: p.x, y: p.y, layer: l.id, at: a, alt: apex });
          }
        } else if (l.kind === 'points') {
          if ((l.minZoom !== undefined && map.getZoom() < l.minZoom) || (l.maxZoom !== undefined && map.getZoom() > l.maxZoom)) continue;
          const mode = modesRef.current[l.id] ?? 'icon';
          // Every point is counted from the data (where moving ones are drawn now), bubbles and density included.
          const ml = movingOf(l.id);
          const each: { k: string; n: string; p: LonLat; a: number; st: boolean }[] = ml
            ? [...ml.keys()].map((k) => { const g = ml.get(k)!; return { k, n: g.props._n, p: g.p, a: g.props._a ?? 0, st: g.props._st === 1 }; })
            : l.collection.features.flatMap((f) => (f.geometry ? [{ k: f.properties._k, n: f.properties._n, p: f.geometry.coordinates as LonLat, a: f.properties._a ?? 0, st: f.properties._st === 1 }] : []));
          let n = 0;
          const near = each.filter((e) => inBounds(e.p));
          if (!box) for (const e of near) nearest.add(e.n, e.p);
          if (mode === 'icon' || mode === 'dot') {
            for (const e of near) {
              const p = place(e.p, e.a);
              if (!p || !inside(p.x, p.y)) continue;
              n++;
              items.push({ key: e.k, name: e.n, x: p.x, y: p.y, layer: l.id, at: e.p, alt: e.a, ...(e.st ? { stale: true } : {}) });
            }
          } else n = box ? 0 : near.length;
          if (mode === 'cluster') {
            const ids = [`${l.id}-clusters`, `${l.id}-singles`].filter((id) => map.getLayer(id));
            const seen = new Set<string>();
            for (const f of ids.length ? (box ? map.queryRenderedFeatures(box, { layers: ids }) : map.queryRenderedFeatures({ layers: ids })) : []) {
              const props = f.properties as Record<string, unknown>;
              const coords = (f.geometry as unknown as { coordinates: LonLat }).coordinates;
              const cluster = props.cluster_id !== undefined;
              const key = cluster ? `cluster-${String(props.cluster_id)}` : String(props._k);
              if (seen.has(key)) continue;
              seen.add(key);
              const p = place(coords);
              if (!p || !inside(p.x, p.y)) continue;
              if (cluster) {
                const c = Number(props.point_count);
                items.push({ key, name: `${l.label}: ${c} places here. Zoom in to see them.`, x: p.x, y: p.y, layer: l.id, at: coords, alt: 0, cluster: { id: Number(props.cluster_id), count: c, at: coords } });
              } else items.push({ key, name: String(props._n), x: p.x, y: p.y, layer: l.id, at: coords, alt: 0 });
            }
          }
          count += n;
          counts[l.id] = box ? n : near.length;
          perLayer[l.id] = counts[l.id];
        } else {
          // A heatmap's points once they are drawn (zoom 8 and closer).
          const ids = [`${l.id}-points`].filter((id) => map.getLayer(id));
          if (!ids.length) continue;
          const seen = new Set<string>();
          for (const f of box ? map.queryRenderedFeatures(box, { layers: ids }) : map.queryRenderedFeatures({ layers: ids })) {
            const props = f.properties as Record<string, unknown>;
            const coords = (f.geometry as unknown as { coordinates: LonLat }).coordinates;
            const key = props.cluster_id !== undefined ? `cluster-${String(props.cluster_id)}` : String(props._k);
            if (seen.has(key)) continue;
            seen.add(key);
            const p = place(coords);
            if (!p || !inside(p.x, p.y)) continue;
            if (props.cluster_id !== undefined) {
              const n = Number(props.point_count);
              count += n;
              perLayer[l.id] = (perLayer[l.id] ?? 0) + n;
              items.push({ key, name: `${l.label}: ${n} places here. Zoom in to see them.`, x: p.x, y: p.y, layer: l.id, at: coords, alt: 0, cluster: { id: Number(props.cluster_id), count: n, at: coords } });
            } else {
              count++;
              perLayer[l.id] = (perLayer[l.id] ?? 0) + 1;
              if (!box) nearest.add(String(props._n), coords);
              items.push({ key, name: String(props._n), x: p.x, y: p.y, layer: l.id, at: coords, alt: 0 });
            }
          }
        }
      }
      // No button under the frame's own controls (the search, the card, the time bar): it could not be pressed there.
      if (!box) {
        const covered = underChrome(frameRef.current, map.getContainer());
        for (let i = items.length - 1; i >= 0; i--) if (covered(items[i].x, items[i].y)) items.splice(i, 1);
      }
      // The chosen and followed points keep a button and a name in every drawing (bubbles and density
      // included, where they are drawn on their own), and past MAX_BUTTONS.
      const pins: Overlay[] = [];
      for (const s of [selectedRef.current, followRef.current]) {
        if (!s || pins.some((o) => o.layer === s.layer && o.key === s.key)) continue;
        const l = layersRef.current.find((x) => x.id === s.layer);
        if (!l || l.kind !== 'points') continue;
        if ((l.minZoom !== undefined && map.getZoom() < l.minZoom) || (l.maxZoom !== undefined && map.getZoom() > l.maxZoom)) continue;
        const ml = movingOf(l.id);
        const g = ml?.get(s.key);
        const ft = g ? undefined : l.collection.features.find((x) => x.properties._k === s.key);
        const at = g ? g.p : ft?.geometry?.type === 'Point' ? (ft.geometry.coordinates as LonLat) : null;
        if (!at) continue;
        const p = place(at, g ? g.props._a ?? 0 : ft?.properties._a ?? 0);
        if (!p || !inside(p.x, p.y)) continue;
        const have = items.find((o) => o.layer === s.layer && o.key === s.key);
        pins.push(have ?? { key: s.key, name: g ? g.props._n : String(ft?.properties._n ?? s.key), x: p.x, y: p.y, layer: l.id, at, alt: g ? g.props._a ?? 0 : ft?.properties._a ?? 0 });
      }
      for (const o of pins) if (!items.includes(o)) items.push(o);
      return { items, count, counts, perLayer, nearest: nearest.names(), pins };
    };
    collectRef.current = (box) => { const { items, count } = collect(box); return { items, count }; };
    // Every frame of a move (drag, wheel, pinch, turn, tilt, an ease, following): the buttons and names are
    // re-placed from where they are on the map, so they travel with it; idle then re-runs the full pass.
    reproject.current = () => {
      const els = root.current?.querySelectorAll<HTMLElement>('[data-geomap-o]');
      if (!els?.length) return;
      const w = map.getContainer().clientWidth; const h = map.getContainer().clientHeight;
      const globe = projectionRef.current !== 'flat' && map.getZoom() < 4;
      const c = map.getCenter(); const centre: LonLat = [c.lng, c.lat];
      const list = shownRef.current;
      for (const el of els) {
        const o = list[Number(el.getAttribute('data-geomap-o'))];
        if (!o) continue;
        const at = movingOf(o.layer)?.get(o.key)?.p ?? o.at;
        const p = globe && behindGlobe(centre, at) ? null : (o.alt > 0 ? raised.current.project(at, o.alt, w, h) : null) ?? map.project(at);
        el.style.visibility = p ? '' : 'hidden';
        if (p) { el.style.left = `${p.x}px`; el.style.top = `${p.y}px`; }
      }
    };
    let frame = 0;
    const onMove = () => { if (!frame) frame = requestAnimationFrame(() => { frame = 0; reproject.current?.(); }); };
    map.on('move', onMove);
    let lastNames = '';
    const update = () => {
      const { items, count, counts, perLayer, nearest, pins } = collect();
      const words = inViewWords({ counts: layersRef.current.filter((l) => perLayer[l.id]).map((l) => ({ label: l.label, count: perLayer[l.id] })), nearest });
      setSummary(words);
      setLayerCounts((prev) => {
        const ids = Object.keys(perLayer);
        return ids.length === Object.keys(prev).length && ids.every((k) => prev[k] === perLayer[k]) ? prev : { ...perLayer };
      });
      // `auto` layers: how to draw what is in view (with slack, so the line between two ways never flickers).
      setModes((prev) => {
        let next = prev;
        for (const l of layersRef.current) {
          if (l.kind !== 'points' || (l.points ?? 'icon') !== 'auto' || counts[l.id] === undefined) continue;
          const m = pointMode(counts[l.id], modesRef.current[l.id]);
          if (m !== prev[l.id]) next = { ...next, [l.id]: m };
        }
        return next;
      });
      setHeat((prev) => {
        let next = prev;
        for (const l of layersRef.current) {
          if (l.kind !== 'points' || counts[l.id] === undefined) continue;
          const k = densityStep(counts[l.id]);
          if (k !== (prev[l.id] ?? 0)) next = { ...next, [l.id]: k };
        }
        return next;
      });
      items.sort((a, b) => byName(a.name, b.name));
      // Too many for buttons: past MAX_BUTTONS, or a density drawing of more (it has no buttons, so it says so too).
      const many = items.length > MAX_BUTTONS || (items.length === pins.length && count > MAX_BUTTONS);
      const shown = many ? [...pins].sort((a, b) => byName(a.name, b.name)) : items;
      // Names beside the markers, where they fit; the chosen and followed always carry theirs, in any drawing.
      const marked = shown.filter((o) => !o.cluster && (pins.includes(o) || modesRef.current[o.layer] === 'icon'));
      if (marked.length) {
        const f = followRef.current;
        const first = (o: Overlay) => (pins.includes(o) ? 0 : 1);
        // A held or ended track's name dims with its marker; a followed point steps the rest back.
        marked.forEach((o) => { o.ring = first(o) === 0; o.dim = (!!f && !o.ring) || (!!o.stale && !o.ring); });
        const order = [...marked].sort((a, b) => first(a) - first(b));
        const fits = placeLabels(order, map.getContainer().clientWidth, map.getContainer().clientHeight);
        order.forEach((o, i) => { o.label = fits[i] || pins.includes(o); });
      }
      shownRef.current = shown;
      setOverlay(shown);
      setCrowded(many);
      setInView(count);
      // Said once the map settles: when the count changes, or the names nearest the centre do
      // (not while following: the view moves every frame then, and only a new count is news).
      // Only while focus is in this map's figure: a page of maps does not talk on load; the
      // summary is still read on the canvas (aria-describedby).
      const names = nearest.join(SEP);
      if (count !== lastCount || (names !== lastNames && !followRef.current)) {
        lastCount = count;
        lastNames = names;
        clearTimeout(timer);
        timer = setTimeout(() => {
          const fig = root.current?.closest('figure') ?? root.current;
          if (fig?.contains(document.activeElement)) setSaid(words);
        }, 1000);
      }
    };
    placeButtons.current = update;
    // While following, the map moves every frame: the buttons are placed by the motion loop instead.
    const onMoveEnd = (e: unknown) => { if (!byFollow(e)) update(); };
    map.on('moveend', onMoveEnd);
    map.on('idle', update);
    if (map.loaded()) update();
    return () => { map.off('moveend', onMoveEnd); map.off('idle', update); map.off('move', onMove); cancelAnimationFrame(frame); clearTimeout(timer); placeButtons.current = null; collectRef.current = null; reproject.current = null; };
  }, [layers, style, selected]); // eslint-disable-line react-hooks/exhaustive-deps

  const zoomInto = (o: Overlay) => {
    const map = mapRef.current;
    if (!map || !o.cluster) return;
    const src = map.getSource(`overview-${o.layer}`) as GeoJSONSource | undefined;
    void src?.getClusterExpansionZoom(o.cluster.id).then((zoom) => {
      const move = { center: o.cluster!.at, zoom: map.getZoom() < capRef.current ? Math.min(zoom, capRef.current) : zoom };
      if (reducedMotion()) map.jumpTo(move); else map.easeTo({ ...move, duration: 300 });
    });
  };
  const zoomIntoRef = useRef(zoomInto);
  zoomIntoRef.current = zoomInto;

  const move = (how: PadMove) => {
    const map = mapRef.current;
    if (!map) return;
    const duration = reducedMotion() ? 0 : 300;
    const c = map.getContainer();
    const dx = c.clientWidth / 3; const dy = c.clientHeight / 3;
    if (followRef.current && (how === 'north' || how === 'south' || how === 'west' || how === 'east' || how === 'fit')) onFollowEndRef.current?.('pan');
    if (how === 'in') map.zoomIn({ duration });
    else if (how === 'out') map.zoomOut({ duration });
    else if (how === 'fit') { if (bounds) map.fitBounds(bounds, { padding: fitPadding(holder.current, columnRef.current), maxZoom: Math.min(9, capRef.current), duration, bearing: map.getBearing(), pitch: map.getPitch() }); }
    else if (how === 'compass') map.easeTo({ bearing: 0, pitch: 0, duration });
    else if (how === 'left' || how === 'right') map.easeTo({ bearing: map.getBearing() + (how === 'left' ? -TURN : TURN), duration });
    else if (how === 'tilt') map.easeTo({ pitch: map.getPitch() > 0 ? 0 : Math.min(TILT, maxPitch), duration });
    else map.panBy(how === 'north' ? [0, -dy] : how === 'south' ? [0, dy] : how === 'west' ? [-dx, 0] : [dx, 0], { duration });
  };

  /** The arrow keys on a button over the map: to the nearest button that way (points and areas alike). */
  const walk = (from: HTMLElement, dir: WalkDir) => {
    const els = [...(root.current?.querySelectorAll<HTMLElement>('[data-geomap-part="features"] > button') ?? [])].filter((el) => el !== from && el.style.visibility !== 'hidden');
    const mid = (el: HTMLElement) => { const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; };
    const i = walkTo(mid(from), els.map(mid), dir);
    if (i >= 0) els[i].focus();
  };
  const isSelected = (o: Overlay) => !!selected && selected.layer === o.layer && selected.key === o.key;
  const tooMany = inView > 0 && crowded;
  const keyLayers = keyForModes(legend, modesNow);
  // null: nothing to key (no layer with a key, no rows without a place).
  const hasKey = layersPanel && (switchesLayers(layerRows, onShowLayer) || (!!tokens && keyLayers.some((l) => layers.some((c) => c.id === l.id))) || !!foot);
  const keyShown = hasKey ? layersShownFor({ chosen: keyOpen, folded: defaultLayersOpen === undefined ? small : !defaultLayersOpen, cardOpen, cardChoice: cardKeyOpen }) : null;
  const pad = padButtons(controls3d);
  const bearing = ((camera.bearing % 360) + 360) % 360;
  const padName = (how: PadMove, name: string) => {
    if (how === 'compass' && bearing) return `${name} (turned ${bearing}°)`;
    return name;
  };

  // The compass: a click resets north and tilt; a drag turns (across) and tilts (up and down).
  const drag = useRef<{ x: number; y: number; bearing: number; pitch: number; moved: boolean } | null>(null);
  const compassPointer = {
    onPointerDown: (e: ReactPointerEvent<HTMLButtonElement>) => {
      const map = mapRef.current;
      if (!map || e.button !== 0) return;
      drag.current = { x: e.clientX, y: e.clientY, bearing: map.getBearing(), pitch: map.getPitch(), moved: false };
      e.currentTarget.setPointerCapture?.(e.pointerId);
    },
    onPointerMove: (e: ReactPointerEvent<HTMLButtonElement>) => {
      const d = drag.current; const map = mapRef.current;
      if (!d || !map) return;
      const dx = e.clientX - d.x; const dy = e.clientY - d.y;
      if (!d.moved && Math.hypot(dx, dy) < COMPASS_CLICK_PX) return;
      d.moved = true;
      map.jumpTo(compassDrag(d, dx, dy, maxPitch));
    },
    onPointerUp: () => { if (drag.current && !drag.current.moved) drag.current = null; },
    // Enter or Space on the compass is always a reset, whatever a pointer did before.
    onKeyDown: () => { drag.current = null; },
    onClick: () => {
      // A drag ends with a click on the same button: it is not a reset.
      if (drag.current?.moved) { drag.current = null; return; }
      drag.current = null;
      move('compass');
    },
  };

  // Full screen: the whole figure covers the window (menus and Find still open over it), and the
  // page goes full screen where the browser allows; Escape or the button ends it.
  useEffect(() => {
    const fig = root.current?.closest('figure');
    if (full) fig?.setAttribute('data-geomap-full', ''); else fig?.removeAttribute('data-geomap-full');
    mapRef.current?.resize();
  }, [full]);
  useEffect(() => {
    const on = () => { if (!document.fullscreenElement) setFull(false); };
    document.addEventListener('fullscreenchange', on);
    return () => document.removeEventListener('fullscreenchange', on);
  }, []);
  const toggleFull = () => {
    const next = !full;
    setFull(next);
    const d = document as Document & { fullscreenEnabled?: boolean };
    if (next && d.fullscreenEnabled && !d.fullscreenElement) void d.documentElement.requestFullscreen?.()?.catch?.(() => { /* the window still fills */ });
    if (!next && d.fullscreenElement) void d.exitFullscreen?.()?.catch?.(() => { /* already out */ });
  };

  const control = ([how, name, d]: readonly [PadMove, string, string]) => (
    <button
      key={how}
      type="button"
      data-geomap-pad={how}
      data-geomap-pad-edge={padPlace(how) === 'edge' ? '' : undefined}
      aria-label={padName(how, name)}
      aria-pressed={how === 'tilt' ? camera.pitch > 0 : undefined}
      title={padName(how, name)}
      {...(how === 'compass' ? compassPointer : { onClick: () => move(how) })}
      onKeyDown={(e) => { if (e.key === 'Escape') mapRef.current?.getCanvas().focus(); }}
    >
      {how === 'tilt' ? <span aria-hidden="true">3D</span> : how === 'fit' ? (
        // Zoom to fit: the data's points inside a dashed frame (the full-screen corners are solid and at the edges).
        <svg aria-hidden="true" focusable="false" width="16" height="16" viewBox="0 0 16 16">
          <rect x="2.5" y="3" width="11" height="10" rx="1.5" fill="none" stroke="currentColor" strokeWidth="1.25" strokeDasharray="2.25 1.75" />
          <circle cx="6" cy="7" r="1.25" fill="currentColor" />
          <circle cx="10" cy="9.5" r="1.25" fill="currentColor" />
        </svg>
      ) : (
        <svg aria-hidden="true" focusable="false" width="16" height="16" viewBox="0 0 16 16" style={how === 'compass' ? { transform: `rotate(${-camera.bearing}deg)` } : undefined}>
          {how === 'compass'
            ? d.split(/(?=M)/).map((half, i) => (
                // The needle: north filled, south drawn in outline, so which way is north reads at a glance.
                <path key={i} d={half} fill={i === 0 ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={i === 0 ? 1 : 1.25} strokeLinejoin="round" opacity={i === 0 ? 1 : 0.7} />
              ))
            : <path d={d} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />}
        </svg>
      )}
    </button>
  );
  const of = (hows: PadMove[]) => pad.filter(([how]) => hows.includes(how)).map(control);

  return (
    <div ref={root} data-geomap-part="canvas-root" onKeyDown={(e) => { if (e.key === 'Escape' && full) { if (document.fullscreenElement) void document.exitFullscreen?.()?.catch?.(() => {}); setFull(false); } }} data-geomap-projection={projection} data-geomap-points={modeSig ? modeSig.split(SEP + SEP).map((p) => p.replace(SEP, ':')).join(' ') : undefined}>
      <div ref={frameRef} data-geomap-part="frame" data-geomap-card={card ? '' : undefined} data-geomap-credits={attribution ? '' : undefined} data-geomap-timebar={timeBar ? '' : undefined}>
        {/* The left column, first in Tab order: the search, Follow, time, the data's state, the chosen
            feature's card; at its foot the count note and the key. One column, so none of them collide. */}
        <div data-geomap-part="dock">
          {find}{followChip}{time}{status}{card}
          {(tooMany || keyShown !== null) && (
            <div data-geomap-part="dock-foot">
              {tooMany && <p data-geomap-part="note">{`${inView.toLocaleString('en-US')} features in view; zoom in, or search.`}</p>}
              {keyShown !== null && (
                <MapLayers
                  label={label} rows={layerRows} counts={layerCounts} keyLayers={keyLayers} tokens={tokens} canvasLayers={layers}
                  foot={foot} open={keyShown} onOpen={cardOpen ? setCardKeyOpen : setKeyOpen} onShow={onShowLayer} bodyId={keyId}
                />
              )}
            </div>
          )}
        </div>
        <div ref={holder} data-geomap-part="engine" />
        <div data-geomap-part="features">
          {overlay.map((o, i) => (
            <button
              key={`${o.layer}:${o.key}`}
              type="button"
              data-geomap-o={i}
              data-geomap-part={o.cluster ? 'cluster' : 'feature'}
              data-layer={o.layer}
              aria-label={o.name}
              aria-pressed={o.cluster ? undefined : isSelected(o)}
              style={{ left: o.x, top: o.y }}
              onClick={() => (o.cluster ? zoomInto(o) : onSelect?.({ layer: o.layer, key: o.key }))}
              onContextMenu={onMenu ? (e) => { e.preventDefault(); buttonMenu(e.currentTarget); } : undefined}
              onKeyDown={(e) => {
                const dir = walkDirOf(e);
                if (e.key === 'Escape') mapRef.current?.getCanvas().focus();
                else if (dir) { e.preventDefault(); walk(e.currentTarget, dir); }
                else if (onMenu && (e.key === 'ContextMenu' || (e.key === 'F10' && e.shiftKey))) { e.preventDefault(); buttonMenu(e.currentTarget); }
              }}
            >
              {o.cluster ? o.cluster.count : null}
            </button>
          ))}
          {overlay.map((o, i) => o.label && (
            <span key={`label:${o.layer}:${o.key}`} data-geomap-o={i} aria-hidden="true" data-geomap-part="label" data-geomap-label-ring={o.ring ? '' : undefined} data-geomap-label-dim={o.dim ? '' : undefined} style={{ left: o.x, top: o.y }}>{o.name}</span>
          ))}
        </div>
        {spot && (() => {
          const r = holder.current?.getBoundingClientRect();
          return r ? <span aria-hidden="true" data-geomap-part="spot" style={{ left: spot.x - r.left, top: spot.y - r.top }} /> : null;
        })()}
        <div ref={padRef} role="group" aria-label={`${label}: move the map`} data-geomap-part="pad" data-geomap-pad-3d={controls3d ? '' : undefined}>
          <div ref={columnRef} data-geomap-part="column">
            {controls3d && of(['tilt'])}
            {controls3d && (
              <div data-geomap-part="compass-row">
                <div data-geomap-part="turns">{of(['left', 'right'])}</div>
                {of(['compass'])}
              </div>
            )}
            {of(['fit'])}
            <div data-geomap-part="zoom">{of(['in', 'out'])}</div>
          </div>
          {of(['north', 'west', 'east', 'south'])}
        </div>
        <button
          type="button"
          data-geomap-part="fullscreen"
          aria-label={full ? 'Exit full screen' : 'Full screen'}
          title={full ? 'Exit full screen' : 'Full screen'}
          onClick={toggleFull}
          onKeyDown={(e) => { if (e.key === 'Escape') mapRef.current?.getCanvas().focus(); }}
        >
          <svg aria-hidden="true" focusable="false" width="16" height="16" viewBox="0 0 16 16">
            <path d={full ? 'M6 2.5V6H2.5M10 2.5V6h3.5M13.5 10H10v3.5M2.5 10H6v3.5' : 'M2.5 6V2.5H6M10 2.5h3.5V6M13.5 10v3.5H10M6 13.5H2.5V10'} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
        {attribution && <p data-geomap-part="attribution">{attribution}</p>}
        {timeBar}
      </div>
      <p id={summaryId} className="sr-only" data-geomap-part="live" data-geomap-summary>{summary}</p>
      <span role="status" aria-live="polite" className="sr-only" data-geomap-part="live">{said}</span>
    </div>
  );
}

export type { StyleDoc, DrawnProps, GeoJsonFeature };
/** The engine's types `arcs.ts` needs: only this file loads the engine (test/boundary.test.ts). */
export type { CustomLayerInterface, CustomRenderMethodInput } from 'maplibre-gl';
export type { MapLibre, MercatorCoordinate };
