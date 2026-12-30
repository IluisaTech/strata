/**
 * `GeoMap`'s camera rules, for the canvas chunk (pure, so the tests and the
 * planted copies read the same rules the canvas runs):
 *  - which controls show, in what order (the 3D toggle and the compass with
 *    3D), and how a drag on the compass turns and tilts;
 *  - how far a user can tilt (60° unless asked, never past 85°);
 *  - which keys end following (Escape, and the arrows without Shift: Shift
 *    turns and tilts, which keeps following);
 *  - what of a live layer the style sees (its structure, never its rows, so
 *    new rows never set the style again and never blank the map);
 *  - the least zoom of the flat map (the world as wide as the frame).
 */
import type { CanvasLayer } from './model';

export type PadMove = 'in' | 'out' | 'fit' | 'north' | 'west' | 'east' | 'south' | 'compass' | 'left' | 'tilt' | 'right';

/**
 * The controls: what each button does, its name, and its glyph (16 px, drawn
 * here so the chunk needs no icon set). Zoom and fit sit in a slim column at
 * the bottom right; the pan buttons sit at the middle of each edge and show
 * when the pointer is on one or keyboard focus reaches it (always on a touch screen).
 */
export const ZOOM: readonly [PadMove, string, string][] = [
  ['in', 'Zoom in', 'M8 3.5v9M3.5 8h9'],
  ['out', 'Zoom out', 'M3.5 8h9'],
];
/** A frame with the layers in it: not the corner brackets, which are Full screen's (the canvas draws it dashed, with two points inside). */
export const FIT: [PadMove, string, string] = ['fit', 'Zoom to fit', 'M3.5 4.5a1 1 0 0 1 1-1h7a1 1 0 0 1 1 1v7a1 1 0 0 1-1 1h-7a1 1 0 0 1-1-1zM8 6.5a1.5 1.5 0 1 0 0 3a1.5 1.5 0 1 0 0-3'];
export const PAN: readonly [PadMove, string, string][] = [
  ['north', 'Pan north', 'M4 10l4-4 4 4'],
  ['west', 'Pan west', 'M10 4L6 8l4 4'],
  ['east', 'Pan east', 'M6 4l4 4-4 4'],
  ['south', 'Pan south', 'M4 6l4 4 4-4'],
];
/** Kept for the planted copies: zoom, fit, then the pans. */
export const PAD: readonly [PadMove, string, string][] = [...ZOOM, FIT, ...PAN];
/**
 * With 3D, above the zoom column: the 3D toggle (tilts to `TILT` and back), then
 * the compass (its needle turns and leans with the map; a click resets north and
 * tilt, a drag turns and tilts) with turn left and right beside it, shown like the pans.
 */
export const PAD_3D: readonly [PadMove, string, string][] = [
  ['tilt', '3D view', ''],
  ['left', 'Turn left', 'M5 5.5A4.5 4.5 0 1 1 3.5 9M5 2.5v3h-3'],
  ['compass', 'Reset north and tilt', 'M8 1.5l3 6.5h-6zM8 14.5l-3-6.5h6z'],
  ['right', 'Turn right', 'M11 5.5A4.5 4.5 0 1 0 12.5 9M11 2.5v3h3'],
];

/** How the controls are drawn: the column (bottom right) or an edge pan. */
export const padPlace = (how: PadMove): 'edge' | 'column' => (how === 'north' || how === 'west' || how === 'east' || how === 'south' ? 'edge' : 'column');

/** The pitch the 3D toggle sets, the most a user can tilt by default, and the engine's own limit. */
export const TILT = 50;
export const MAX_PITCH = 60;
export const ENGINE_MAX_PITCH = 85;
/** How far the turn buttons turn (as far as Shift with an arrow key). */
export const TURN = 15;

/**
 * The controls, in focus order (top to bottom as drawn, then the edges): with
 * 3D the toggle and the compass (always there, so north is always a click
 * away), then fit, zoom in and out, then the pans.
 */
export function padButtons(controls3d: boolean): readonly [PadMove, string, string][] {
  return controls3d ? [...PAD_3D, FIT, ...ZOOM, ...PAN] : [FIT, ...ZOOM, ...PAN];
}

/** A drag on the compass: how far it turns (degrees per px across) and tilts (per px up). */
export const COMPASS_TURN_PER_PX = 0.5;
export const COMPASS_TILT_PER_PX = 0.4;
/** Under this many px moved, a press on the compass is a click (reset). */
export const COMPASS_CLICK_PX = 4;

/** The compass after a drag of (dx, dy) px from (bearing, pitch): pitch kept within 0 and the most tilt. */
export function compassDrag(start: { bearing: number; pitch: number }, dx: number, dy: number, maxPitch: number): { bearing: number; pitch: number } {
  return {
    bearing: start.bearing + dx * COMPASS_TURN_PER_PX,
    pitch: Math.max(0, Math.min(maxPitch, start.pitch - dy * COMPASS_TILT_PER_PX)),
  };
}

/** How a 3D map opens: its tilt and turn in degrees, and the most a user can tilt (default 60). */
export interface View3d { pitch?: number; bearing?: number; maxPitch?: number }

/** The camera's limits: 3D with `view3d`, an extrusion or a raised layer; otherwise flat, north up. */
export function camera3d(view3d: boolean | View3d | undefined, extruded: boolean, raised: boolean): { controls: boolean; maxPitch: number; pitch: number; bearing: number } {
  const o: View3d = typeof view3d === 'object' && view3d ? view3d : {};
  const controls = !!view3d || extruded || raised;
  if (!controls) return { controls, maxPitch: 0, pitch: 0, bearing: 0 };
  const num = (v: unknown, d: number) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
  const maxPitch = Math.max(0, Math.min(ENGINE_MAX_PITCH, num(o.maxPitch, MAX_PITCH)));
  return { controls, maxPitch, pitch: Math.max(0, Math.min(maxPitch, num(o.pitch, extruded ? 45 : 0))), bearing: num(o.bearing, 0) };
}

/** Whether a key on the map ends following, and why. */
export function endsFollow(e: { key: string; shiftKey?: boolean }): 'escape' | 'pan' | null {
  if (e.key === 'Escape') return 'escape';
  if (!e.shiftKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown' || e.key === 'ArrowLeft' || e.key === 'ArrowRight')) return 'pan';
  return null;
}

/** A layer whose rows are written into its source in place (a `source`, or moving points). */
export const isLive = (l: CanvasLayer) => !!(l.live || l.motion);

const EMPTY: CanvasLayer['collection'] = { type: 'FeatureCollection', features: [] };

/** What of a layer the style is made from: a live layer without its rows (they are written in place). */
export const structureOf = (l: CanvasLayer): CanvasLayer => (isLive(l) ? { ...l, collection: EMPTY } : l);

const objectIds = new WeakMap<object, number>();
let lastObjectId = 0;
const idOfObject = (o: object) => { let n = objectIds.get(o); if (n === undefined) { n = ++lastObjectId; objectIds.set(o, n); } return n; };

/**
 * A layer's identity for the style: a live one by its structure (JSON), a
 * fixed one by its object. An areas layer by its structure and its shapes'
 * collection (the same object while the shapes are the same), never its
 * values: they ride on the feature state, so a new value never sets the style
 * or loads geometry again.
 */
export const structureKey = (l: CanvasLayer): unknown => {
  if (l.kind === 'areas') return `areas:${idOfObject(l.collection)}:${JSON.stringify({ ...l, collection: null, anchors: null, areas: l.areas ? { ...l.areas, state: null, names: null } : null })}`;
  return isLive(l) ? JSON.stringify({ ...l, collection: null, anchors: null }) : l;
};

/** The least zoom that keeps the flat world as wide as the frame (no copies side by side). */
export const fillZoom = (width: number) => Math.max(0, Math.log2(Math.max(1, width) / 512));

/** A way the arrow keys walk the buttons over the map. */
export type WalkDir = 'up' | 'down' | 'left' | 'right';

/** The way an arrow key walks (`null`: not an arrow, or with a modifier, which the map keeps). */
export function walkDirOf(e: { key: string; shiftKey?: boolean; altKey?: boolean; ctrlKey?: boolean; metaKey?: boolean }): WalkDir | null {
  if (e.shiftKey || e.altKey || e.ctrlKey || e.metaKey) return null;
  return e.key === 'ArrowUp' ? 'up' : e.key === 'ArrowDown' ? 'down' : e.key === 'ArrowLeft' ? 'left' : e.key === 'ArrowRight' ? 'right' : null;
}

/**
 * The arrow-key walk among the buttons over the map (points and areas alike):
 * the nearest button that way, within a cone either side of it, with a step
 * across costing twice a step along. `-1`: none that way.
 */
export function walkTo(from: { x: number; y: number }, others: readonly { x: number; y: number }[], dir: WalkDir): number {
  let best = -1; let bestScore = Infinity;
  others.forEach((o, i) => {
    const dx = o.x - from.x; const dy = o.y - from.y;
    const along = dir === 'right' ? dx : dir === 'left' ? -dx : dir === 'down' ? dy : -dy;
    const across = dir === 'left' || dir === 'right' ? Math.abs(dy) : Math.abs(dx);
    if (along <= 0 || across > along * 2) return;
    const score = along + across * 2;
    if (score < bestScore) { bestScore = score; best = i; }
  });
  return best;
}

/** How far from a click or tap a feature still counts as under it (CSS px): a 24 px target. */
export const HIT_RADIUS = 12;

/** A feature where it is drawn on screen (CSS px). */
export interface Placed { layer: string; key: string; name: string; x: number; y: number; cluster?: boolean }

/**
 * What a click at (x, y) is on: every feature drawn within `radius`, nearest
 * first, one entry per feature. Clusters are kept apart: a click picks a
 * feature when there is one, and zooms into a cluster only when no feature
 * is under it.
 */
export function pickAt(placed: readonly Placed[], x: number, y: number, radius = HIT_RADIUS): { features: Placed[]; cluster: Placed | null } {
  const near: (Placed & { d: number })[] = [];
  const seen = new Set<string>();
  for (const p of placed) {
    const d = Math.hypot(p.x - x, p.y - y);
    if (d > radius) continue;
    const id = `${p.layer}\u001f${p.key}`;
    if (seen.has(id)) continue;
    seen.add(id);
    near.push({ ...p, d });
  }
  near.sort((a, b) => a.d - b.d || a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }));
  const strip = ({ d: _d, ...p }: Placed & { d: number }): Placed => p;
  return { features: near.filter((p) => !p.cluster).map(strip), cluster: near.find((p) => p.cluster) ? strip(near.find((p) => p.cluster)!) : null };
}

/** A name beside a marker: about this wide per character, this tall (the 12px label font). */
export const LABEL_CHAR_PX = 6.6;
export const LABEL_HEIGHT_PX = 16;
/** How far right of its marker a name starts; past the ring, for the chosen or followed. */
export const LABEL_GAP_PX = 9;
export const LABEL_GAP_RING_PX = 15;

/**
 * Which markers get their name beside them: first come first served, in the
 * order given (the chosen and followed first), each name kept only where it
 * overlaps no name already kept, no other marker and no edge of the frame.
 * The names are for the eye only; each marker's button already has its name.
 */
export function placeLabels(items: readonly { x: number; y: number; name: string; ring?: boolean }[], w: number, h: number): boolean[] {
  const kept: [number, number, number, number][] = [];
  const marks = items.map((p) => [p.x - 6, p.y - 6, p.x + 6, p.y + 6] as [number, number, number, number]);
  const hits = (a: [number, number, number, number], b: [number, number, number, number]) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
  return items.map((p, i) => {
    const gap = p.ring ? LABEL_GAP_RING_PX : LABEL_GAP_PX;
    const box: [number, number, number, number] = [p.x + gap, p.y - LABEL_HEIGHT_PX / 2, p.x + gap + p.name.length * LABEL_CHAR_PX + 4, p.y + LABEL_HEIGHT_PX / 2];
    if (box[0] < 0 || box[1] < 0 || box[2] > w || box[3] > h) return false;
    if (kept.some((k) => hits(k, box))) return false;
    if (marks.some((m, j) => j !== i && hits(m, box))) return false;
    kept.push(box);
    return true;
  });
}

/** The key is open as the person last left it; until they choose, folded on a small map and open on a large one. */
export const keyShownFor = (chosen: boolean | null, small: boolean): boolean => chosen ?? !small;

/**
 * The Layers panel: while a card is open it folds (the card and the panel share the left column), unless
 * it was opened during that card; once the card closes it is back as the person left it, or as the map's
 * size says (`folded`: a map under 32rem by 36rem, or the app's `defaultLayersOpen`).
 */
export const layersShownFor = (s: { chosen: boolean | null; folded: boolean; cardOpen: boolean; cardChoice: boolean | null }): boolean =>
  s.cardOpen ? s.cardChoice ?? false : keyShownFor(s.chosen, s.folded);
