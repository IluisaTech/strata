/**
 * `GeoMap`'s geometry on the sphere: great circles, straight routes, arc
 * heights, dead reckoning and the tile grid. Pure functions, no React and no
 * map engine, so the shell (the loading store and the tables), the canvas
 * chunk and the tests read one source of truth.
 */
import type { LonLat } from './model';

/** The sphere MapLibre draws on (metres). */
export const EARTH_RADIUS_M = 6_371_008.8;

const RAD = Math.PI / 180;
const finite = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/** A longitude in `[-180, 180)`. */
export function wrapLon(lon: number): number {
  const w = ((((lon + 180) % 360) + 360) % 360) - 180;
  return w === 180 ? -180 : w;
}

/** Kilometres between two points on the sphere (haversine). */
export function distanceKm([lon1, lat1]: LonLat, [lon2, lat2]: LonLat): number {
  const a = Math.sin(((lat2 - lat1) * RAD) / 2) ** 2 + Math.cos(lat1 * RAD) * Math.cos(lat2 * RAD) * Math.sin(((lon2 - lon1) * RAD) / 2) ** 2;
  return (2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(a)))) / 1000;
}

const toVec = ([lon, lat]: LonLat): [number, number, number] => {
  const a = lon * RAD; const b = lat * RAD;
  return [Math.cos(b) * Math.cos(a), Math.cos(b) * Math.sin(a), Math.sin(b)];
};
const toLonLat = ([x, y, z]: [number, number, number]): LonLat => [Math.atan2(y, x) / RAD, Math.atan2(z, Math.hypot(x, y)) / RAD];

/**
 * Longitudes made continuous along a path: no step is more than 180°, so a
 * route over the antimeridian (Sydney to Los Angeles) draws across the
 * Pacific, not back across the world. Values may leave `[-180, 180]`; the
 * engine draws them on the next world copy.
 */
export function unwrapPath(path: LonLat[]): LonLat[] {
  const out: LonLat[] = path.map((p) => [p[0], p[1]]);
  for (let i = 1; i < out.length; i++) {
    while (out[i][0] - out[i - 1][0] > 180) out[i][0] -= 360;
    while (out[i][0] - out[i - 1][0] < -180) out[i][0] += 360;
  }
  return out;
}

/** How many segments a great circle of this length takes: one per 50 km, 1 to 64. */
export const segmentsFor = (km: number) => Math.max(1, Math.min(64, Math.ceil(km / 50)));

/**
 * The great circle from `a` to `b`: `segments + 1` points, the ends exact,
 * longitudes continuous (see `unwrapPath`). Two antipodal points have no
 * single great circle; that pair is drawn straight instead (fails safe, not
 * a guess at a route).
 */
export function greatCircle(a: LonLat, b: LonLat, segments = segmentsFor(distanceKm(a, b))): LonLat[] {
  const p = toVec(a); const q = toVec(b);
  const d = Math.acos(Math.min(1, Math.max(-1, p[0] * q[0] + p[1] * q[1] + p[2] * q[2])));
  if (d < 1e-12) return unwrapPath([a, b]);
  if (Math.PI - d < 1e-6) return straightRoute(a, b);
  const n = Math.max(1, Math.round(segments));
  const s = Math.sin(d);
  const out: LonLat[] = [];
  for (let i = 0; i <= n; i++) {
    if (i === 0) { out.push([a[0], a[1]]); continue; }
    if (i === n) { out.push([b[0], b[1]]); continue; }
    const t = i / n;
    const k1 = Math.sin((1 - t) * d) / s; const k2 = Math.sin(t * d) / s;
    out.push(toLonLat([k1 * p[0] + k2 * q[0], k1 * p[1] + k2 * q[1], k1 * p[2] + k2 * q[2]]));
  }
  return unwrapPath(out);
}

/** A straight route on the flat map, the shorter way round. */
export function straightRoute(a: LonLat, b: LonLat): LonLat[] {
  return unwrapPath([a, b]);
}

/**
 * The height of each point along an arc, `apex` metres at the middle and 0 at
 * both ends (a half sine), for `count` points.
 */
export function arcHeights(count: number, apex: number): number[] {
  if (count < 2 || !finite(apex) || apex <= 0) return Array.from({ length: Math.max(0, count) }, () => 0);
  return Array.from({ length: count }, (_, i) => (i === 0 || i === count - 1 ? 0 : apex * Math.sin((Math.PI * i) / (count - 1))));
}

/**
 * Where something is after `ms` milliseconds at `speed` m/s on `heading`
 * degrees (true; 0 north, 90 east), along the great circle from `from`.
 * A missing heading or speed holds the point where it is.
 */
export function deadReckon(from: LonLat, heading: number | null | undefined, speed: number | null | undefined, ms: number): LonLat {
  if (!finite(heading) || !finite(speed) || !finite(ms) || speed === 0 || ms <= 0) return [from[0], from[1]];
  const dist = (speed * ms) / 1000 / EARTH_RADIUS_M;
  const th = heading * RAD; const la1 = from[1] * RAD; const lo1 = from[0] * RAD;
  const la2 = Math.asin(Math.min(1, Math.max(-1, Math.sin(la1) * Math.cos(dist) + Math.cos(la1) * Math.sin(dist) * Math.cos(th))));
  const lo2 = lo1 + Math.atan2(Math.sin(th) * Math.sin(dist) * Math.cos(la1), Math.cos(dist) - Math.sin(la1) * Math.sin(la2));
  return [wrapLon(lo2 / RAD), la2 / RAD];
}

/** The shorter-way blend of two positions (for easing to a new fix). */
export function lerpLonLat(a: LonLat, b: LonLat, t: number): LonLat {
  let dl = b[0] - a[0];
  if (dl > 180) dl -= 360; else if (dl < -180) dl += 360;
  return [wrapLon(a[0] + dl * t), a[1] + (b[1] - a[1]) * t];
}

// ---------------------------------------------------------------- the tile grid (web mercator, XYZ)

/** `[west, south, east, north]` in degrees. West may be greater than east (across the antimeridian). */
export type BBox = [number, number, number, number];

export interface TileId { z: number; x: number; y: number }

const MAX_LAT = 85.0511287798066;
const clampLat = (lat: number) => Math.max(-MAX_LAT, Math.min(MAX_LAT, lat));
const tileX = (lon: number, z: number) => Math.floor(((wrapLon(lon) + 180) / 360) * 2 ** z);
const tileY = (lat: number, z: number) => {
  const r = clampLat(lat) * RAD;
  return Math.min(2 ** z - 1, Math.max(0, Math.floor(((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * 2 ** z)));
};

/** The bounds of a tile. */
export function tileBBox({ z, x, y }: TileId): BBox {
  const n = 2 ** z;
  const lat = (yy: number) => Math.atan(Math.sinh(Math.PI * (1 - (2 * yy) / n))) / RAD;
  return [(x / n) * 360 - 180, lat(y + 1), ((x + 1) / n) * 360 - 180, lat(y)];
}

export const tileKey = ({ z, x, y }: TileId) => `${z}/${x}/${y}`;

/**
 * The tiles at zoom `z` covering a view's bounds, row by row from the north
 * west. Bounds wider than the world (a zoomed-out view showing world copies)
 * take every column once; bounds across the antimeridian wrap. `null` when
 * the cover would take more than `max` tiles.
 */
export function tilesFor(bbox: BBox, z: number, max = 64): TileId[] | null {
  const zz = Math.max(0, Math.min(24, Math.floor(z)));
  const n = 2 ** zz;
  let [w, s, e, nn] = bbox;
  const span = e >= w ? e - w : e + 360 - w;
  const xs: number[] = [];
  if (span >= 360) for (let x = 0; x < n; x++) xs.push(x);
  else {
    w = wrapLon(w); e = wrapLon(e);
    const x0 = tileX(w, zz); let x1 = tileX(e, zz);
    if (e < w || x1 < x0) x1 += n;
    for (let x = x0; x <= x1; x++) if (!xs.includes(x % n)) xs.push(x % n);
  }
  const y0 = tileY(nn, zz); const y1 = tileY(s, zz);
  if (xs.length * (y1 - y0 + 1) > max) return null;
  const out: TileId[] = [];
  for (let y = y0; y <= y1; y++) for (const x of xs) out.push({ z: zz, x, y });
  return out;
}

/** Whether a point is inside bounds (across the antimeridian too). */
export function inBBox([lon, lat]: LonLat, [w, s, e, n]: BBox): boolean {
  if (lat < s || lat > n) return false;
  if (e - w >= 360) return true;
  const x = wrapLon(lon); const ww = wrapLon(w); const ee = wrapLon(e);
  return ww <= ee ? x >= ww && x <= ee : x >= ww || x <= ee;
}

/**
 * The bounds a map of `width` × `height` px would show at a centre and zoom
 * (web mercator, 512 px tiles, no pitch): the first view a source loads
 * before the map has measured itself, and the view a list-only map loads.
 */
export function viewBBox(center: LonLat, zoom: number, width = 1024, height = 600): BBox {
  const world = 512 * 2 ** zoom;
  const cx = ((center[0] + 180) / 360) * world;
  const r = clampLat(center[1]) * RAD;
  const cy = ((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * world;
  const lon = (x: number) => (x / world) * 360 - 180;
  const lat = (y: number) => Math.atan(Math.sinh(Math.PI * (1 - (2 * Math.max(0, Math.min(world, y))) / world))) / RAD;
  const half = width / 2;
  const w = half * 2 >= world ? -180 : lon(cx - half);
  const e = half * 2 >= world ? 180 : lon(cx + half);
  return [w, lat(cy + height / 2), e, lat(cy - height / 2)];
}
