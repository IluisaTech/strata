/**
 * `GeoMap`'s timeline: where a recorded track was at a moment, which point
 * events show at it, and the time bar's arithmetic (extent, density, steps,
 * speeds). Pure: no React, no map engine; the shell, the canvas chunk and the
 * tests read the same rules.
 *
 * Rules it keeps (prior art in the lane report: Cesium's
 * `SampledPositionProperty`, Kepler.gl's trips layer and playback, tar1090's
 * replay, Flightradar24's playback, Grafana's time picker):
 *  - **Between two samples** a track is interpolated: straight (in degrees)
 *    for a short leg, along the great circle for a leg over `LONG_LEG_KM`; its
 *    heading follows the leg, its altitude is linear. Interpolated positions
 *    are estimates and are marked so.
 *  - **Before its first sample** a track is not drawn (Cesium: a sampled
 *    position is undefined outside its samples unless extrapolation is asked
 *    for; FR24's playback shows only what was reporting).
 *  - **After its last sample** it is held there for at most its gap
 *    threshold (Cesium's `HOLD` extrapolation with a duration), then not drawn.
 *  - **A gap** between two samples longer than the threshold is not bridged:
 *    the point is held at the last sample and dimmed (uncertain) until the
 *    next one, as tar1090 greys an aircraft whose position is old.
 *  - **Point events** show from their time for `windowMs`, fading with age.
 */
import { distanceKm, lerpLonLat, wrapLon } from './geodesy';
import type { DrawnProps, GeoJsonFeature, LonLat } from './model';

const RAD = Math.PI / 180;
const finite = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/** One recorded position of a moving thing. `t` is a `Date` or ms since the epoch; `alt` metres. */
export interface GeoMapTrackSample {
  t: number | Date;
  lng: number;
  lat: number;
  alt?: number | null;
}

/** A track, sorted by time, in flat arrays (a binary search per frame, no objects per sample). */
export interface Track {
  t: Float64Array;
  x: Float64Array;
  y: Float64Array;
  /** Altitudes (metres), or null when no sample has one. */
  a: Float64Array | null;
  /** A gap longer than this between two samples is not bridged (ms). */
  gapMs: number;
}

/** A leg longer than this is interpolated along the great circle, not straight. */
export const LONG_LEG_KM = 100;
/** The least gap threshold, whatever the sampling rate. */
export const MIN_GAP_MS = 60_000;
/** The gap threshold is this many times the track's median interval (at least `MIN_GAP_MS`). */
export const GAP_INTERVALS = 4;

const timeOf = (v: unknown): number | null => (v instanceof Date ? (finite(v.getTime()) ? v.getTime() : null) : finite(v) ? v : null);

/**
 * A track from its samples: sorted, samples with no time or position dropped,
 * a repeated time kept once (the last). `gapMs`: the threshold; default the
 * larger of `MIN_GAP_MS` and `GAP_INTERVALS` times the median interval.
 */
export function toTrack(samples: readonly GeoMapTrackSample[] | null | undefined, gapMs?: number): Track | null {
  if (!samples || !samples.length) return null;
  const ok: { t: number; x: number; y: number; a: number | null }[] = [];
  for (const s of samples) {
    const t = timeOf(s?.t);
    if (t === null || !finite(s.lng) || !finite(s.lat) || s.lat < -90 || s.lat > 90) continue;
    // A sample is a fact: kept exactly as given unless it is off the [-180, 180] range.
    ok.push({ t, x: s.lng >= -180 && s.lng <= 180 ? s.lng : wrapLon(s.lng), y: s.lat, a: finite(s.alt) ? s.alt : null });
  }
  if (!ok.length) return null;
  ok.sort((p, q) => p.t - q.t);
  const out: typeof ok = [];
  for (const s of ok) { if (out.length && out[out.length - 1].t === s.t) out[out.length - 1] = s; else out.push(s); }
  const n = out.length;
  const t = new Float64Array(n); const x = new Float64Array(n); const y = new Float64Array(n);
  const hasAlt = out.some((s) => s.a !== null);
  const a = hasAlt ? new Float64Array(n) : null;
  for (let i = 0; i < n; i++) { t[i] = out[i].t; x[i] = out[i].x; y[i] = out[i].y; if (a) a[i] = out[i].a ?? NaN; }
  return { t, x, y, a, gapMs: finite(gapMs) && gapMs > 0 ? gapMs : defaultGap(t) };
}

/** The larger of `MIN_GAP_MS` and `GAP_INTERVALS` times the median interval. */
export function defaultGap(t: Float64Array): number {
  if (t.length < 2) return MIN_GAP_MS;
  const d = new Float64Array(t.length - 1);
  for (let i = 1; i < t.length; i++) d[i - 1] = t[i] - t[i - 1];
  d.sort();
  return Math.max(MIN_GAP_MS, GAP_INTERVALS * d[(d.length - 1) >> 1]);
}

/**
 * The last sample at or before `t` (−1 before the first). `hint` is the index
 * the previous frame found: play moves forward a little each frame, so the
 * neighbours are tried before the binary search.
 */
export function indexAt(times: Float64Array, t: number, hint = -1): number {
  const n = times.length;
  if (!n || t < times[0]) return -1;
  if (t >= times[n - 1]) return n - 1;
  if (hint >= 0 && hint < n - 1) {
    if (times[hint] <= t && t < times[hint + 1]) return hint;
    if (hint + 2 < n && times[hint + 1] <= t && t < times[hint + 2]) return hint + 1;
  }
  let lo = 0; let hi = n - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (times[mid] <= t) lo = mid; else hi = mid;
  }
  return lo;
}

/** Degrees true from `a` to `b` (initial great-circle bearing). */
export function bearing(a: LonLat, b: LonLat): number {
  const la1 = a[1] * RAD; const la2 = b[1] * RAD; const dl = (b[0] - a[0]) * RAD;
  const th = Math.atan2(Math.sin(dl) * Math.cos(la2), Math.cos(la1) * Math.sin(la2) - Math.sin(la1) * Math.cos(la2) * Math.cos(dl));
  return ((th / RAD) % 360 + 360) % 360;
}

/** The point a fraction `f` of the way along the great circle from `a` to `b`. */
export function slerp(a: LonLat, b: LonLat, f: number): LonLat {
  const la1 = a[1] * RAD; const lo1 = a[0] * RAD; const la2 = b[1] * RAD; const lo2 = b[0] * RAD;
  const p = [Math.cos(la1) * Math.cos(lo1), Math.cos(la1) * Math.sin(lo1), Math.sin(la1)];
  const q = [Math.cos(la2) * Math.cos(lo2), Math.cos(la2) * Math.sin(lo2), Math.sin(la2)];
  const d = Math.acos(Math.min(1, Math.max(-1, p[0] * q[0] + p[1] * q[1] + p[2] * q[2])));
  if (d < 1e-9 || Math.abs(d - Math.PI) < 1e-9) return lerpLonLat(a, b, f);
  const s = Math.sin(d); const k1 = Math.sin((1 - f) * d) / s; const k2 = Math.sin(f * d) / s;
  const v = [k1 * p[0] + k2 * q[0], k1 * p[1] + k2 * q[1], k1 * p[2] + k2 * q[2]];
  return [wrapLon(Math.atan2(v[1], v[0]) / RAD), Math.atan2(v[2], Math.hypot(v[0], v[1])) / RAD];
}

/**
 * Where a track is at `t`:
 *  - `hidden`: before its first sample (it was not recording yet);
 *  - `sample`: exactly on a sample (a fact, not an estimate);
 *  - `between`: interpolated between two samples (an estimate);
 *  - `gap`: in a gap longer than the threshold, held at the last sample (uncertain);
 *  - `held`: past the last sample, held there (within the threshold);
 *  - `ended`: past the last sample by more than the threshold: last seen there, dimmed.
 *    A record's end then still shows where everything was last seen (tar1090
 *    and flightradar24 grey a position that has stopped reporting), and a
 *    record does not empty itself at its own end.
 */
export type TrackPhase = 'hidden' | 'sample' | 'between' | 'gap' | 'held' | 'ended';

export interface TrackAt {
  phase: TrackPhase;
  p: LonLat;
  /** Degrees true, from the leg; undefined with a single sample. */
  hd?: number;
  /** Metres. */
  alt?: number;
  /** The sample at or before `t` (the next one is `i + 1`). */
  i: number;
  /** When the last sample at or before was taken, and the next one (ms). */
  last?: number;
  next?: number;
}

const HIDDEN: TrackAt = { phase: 'hidden', p: [0, 0], i: -1 };

/** Where `track` is at `t`; see `TrackPhase`. */
export function trackAt(track: Track, t: number, hint = -1): TrackAt {
  const n = track.t.length;
  const i = indexAt(track.t, t, hint);
  if (i < 0) return HIDDEN;
  const at = (j: number): LonLat => [track.x[j], track.y[j]];
  const altAt = (j: number) => (track.a && finite(track.a[j]) ? track.a[j] : undefined);
  const legHd = (j: number) => (j + 1 < n ? bearing(at(j), at(j + 1)) : j > 0 ? bearing(at(j - 1), at(j)) : undefined);
  const last = track.t[i];
  if (i === n - 1) {
    const hd = n > 1 ? bearing(at(n - 2), at(n - 1)) : undefined;
    return { phase: t === last ? 'sample' : t - last > track.gapMs ? 'ended' : 'held', p: at(i), ...(hd !== undefined ? { hd } : {}), ...(altAt(i) !== undefined ? { alt: altAt(i) } : {}), i, last };
  }
  const next = track.t[i + 1];
  if (t === last) {
    const hd = legHd(i);
    return { phase: 'sample', p: at(i), ...(hd !== undefined ? { hd } : {}), ...(altAt(i) !== undefined ? { alt: altAt(i) } : {}), i, last, next };
  }
  if (next - last > track.gapMs) {
    const hd = i > 0 ? bearing(at(i - 1), at(i)) : undefined;
    return { phase: 'gap', p: at(i), ...(hd !== undefined ? { hd } : {}), ...(altAt(i) !== undefined ? { alt: altAt(i) } : {}), i, last, next };
  }
  const f = (t - last) / (next - last);
  const a = at(i); const b = at(i + 1);
  const long = distanceKm(a, b) > LONG_LEG_KM;
  const p = long ? slerp(a, b, f) : lerpLonLat(a, b, f);
  // On a great circle the heading turns along the leg: read it from where the point is now.
  const hd = long ? bearing(p, b) : bearing(a, b);
  const a0 = altAt(i); const a1 = altAt(i + 1);
  const alt = a0 !== undefined && a1 !== undefined ? a0 + (a1 - a0) * f : a0 ?? a1;
  return { phase: 'between', p, hd, ...(alt !== undefined ? { alt } : {}), i, last, next };
}

/** The track's positions from `from` to where it is now (`here`): its trail, the samples between. */
export function trailOf(track: Track, from: number, here: TrackAt): LonLat[] {
  if (here.phase === 'hidden') return [];
  const start = Math.max(0, indexAt(track.t, from) + (from > track.t[0] ? 1 : 0));
  const out: LonLat[] = [];
  if (from > track.t[0]) {
    const s = trackAt(track, from);
    if (s.phase === 'between' || s.phase === 'sample') out.push(s.p);
  }
  for (let j = start; j <= here.i; j++) out.push([track.x[j], track.y[j]]);
  const end = out[out.length - 1];
  if (!end || end[0] !== here.p[0] || end[1] !== here.p[1]) out.push(here.p);
  return out;
}

/** An event at `at` seen at `t` within `windowMs`: its strength (1 new, fading to `EVENT_FLOOR`), or null when not shown. */
export const EVENT_FLOOR = 0.35;
export function eventAt(at: number, t: number, windowMs: number): number | null {
  const age = t - at;
  if (age < 0 || age > windowMs) return null;
  return windowMs > 0 ? 1 - (1 - EVENT_FLOOR) * (age / windowMs) : 1;
}

// ---------------------------------------------------------------- the canvas's per-frame engine

/** A layer's timeline as the canvas reads it. */
export type TimelineData =
  | { kind: 'track'; tracks: ReadonlyMap<string, Track>; altScale: number }
  | { kind: 'event'; times: ReadonlyMap<string, number>; windowMs: number };

export interface TimelineFrame {
  add: GeoJsonFeature<DrawnProps>[];
  remove: string[];
  update: { key: string; p: LonLat; props: Partial<DrawnProps> }[];
}

interface Shown { p: LonLat; props: DrawnProps; hint: number; stale: boolean; hd?: number; alt?: number; fa?: number }

/**
 * One layer's features at a moment, kept between frames so each frame writes
 * only what changed: features that appear (`add`), go (`remove`) or move or
 * change their heading, dimming or fade (`update`).
 */
export class TimelineLayer {
  private data: TimelineData | null = null;
  private props = new Map<string, DrawnProps>();
  private readonly shown = new Map<string, Shown>();
  private readonly hints = new Map<string, number>();
  /** Events: where each one is (from its feature). */
  private anchors = new Map<string, LonLat>();
  private at = NaN;

  /** New data (tracks or events) and each feature's props. Everything is placed again on the next frame. */
  ingest(data: TimelineData, features: readonly GeoJsonFeature<DrawnProps>[]): void {
    this.data = data;
    this.props = new Map(features.map((f) => [f.properties._k, f.properties]));
    this.anchors = data.kind === 'event'
      ? new Map(features.flatMap((f) => (f.geometry?.type === 'Point' ? [[f.properties._k, f.geometry.coordinates as LonLat] as const] : [])))
      : new Map();
    this.at = NaN;
  }

  /** What changed since the last frame, at `t`; null when nothing did. */
  frame(t: number): TimelineFrame | null {
    const data = this.data;
    if (!data || t === this.at) return null;
    this.at = t;
    const track = data.kind === 'track';
    const out: TimelineFrame = { add: [], remove: [], update: [] };
    const seen = new Set<string>();
    const place = (key: string, p: LonLat, stale: boolean, hd: number | undefined, alt: number | undefined, fa: number | undefined) => {
      const base = this.props.get(key);
      if (!base) return;
      seen.add(key);
      const old = this.shown.get(key);
      if (!old) {
        const props: DrawnProps = { ...base, _st: stale ? 1 : 0 };
        if (track) {
          if (hd !== undefined) props._hd = hd; else delete props._hd;
          if (alt !== undefined) props._a = alt; else delete props._a;
        }
        if (fa !== undefined) props._fa = fa;
        this.shown.set(key, { p, props, hint: -1, stale, hd, alt, fa });
        out.add.push({ type: 'Feature', id: key, properties: props, geometry: { type: 'Point', coordinates: p } });
        return;
      }
      const ch: Partial<DrawnProps> = {};
      if (old.stale !== stale) { ch._st = stale ? 1 : 0; old.stale = stale; }
      // A heading or fade that moved less than a step is not written again (no per-frame churn for nothing).
      if (hd !== undefined && (old.hd === undefined || Math.abs(old.hd - hd) >= 0.5)) { ch._hd = hd; old.hd = hd; }
      if (alt !== undefined && (old.alt === undefined || Math.abs(old.alt - alt) >= 1)) { ch._a = alt; old.alt = alt; }
      if (fa !== undefined && (old.fa === undefined || Math.abs(old.fa - fa) >= 0.02)) { ch._fa = fa; old.fa = fa; }
      const moved = old.p[0] !== p[0] || old.p[1] !== p[1];
      if (!moved && !Object.keys(ch).length) return;
      old.p = p; Object.assign(old.props, ch);
      out.update.push({ key, p, props: ch });
    };
    if (data.kind === 'track') {
      for (const [key, tr] of data.tracks) {
        const s = trackAt(tr, t, this.hints.get(key) ?? -1);
        if (s.i >= 0) this.hints.set(key, s.i);
        if (s.phase === 'hidden') continue;
        place(key, s.p, s.phase === 'gap' || s.phase === 'ended', s.hd !== undefined ? Math.round(s.hd * 10) / 10 : undefined, s.alt !== undefined && data.altScale > 0 ? s.alt * data.altScale : undefined, undefined);
      }
    } else {
      for (const [key, at] of data.times) {
        const fa = eventAt(at, t, data.windowMs);
        if (fa === null) continue;
        const g = this.anchors.get(key);
        if (!g) continue;
        place(key, g, false, undefined, undefined, Math.round(fa * 100) / 100);
      }
    }
    for (const key of [...this.shown.keys()]) if (!seen.has(key)) { this.shown.delete(key); out.remove.push(key); }
    return out.add.length || out.remove.length || out.update.length ? out : null;
  }

  /** The features shown at the last frame (for a full write after the engine lost its data). */
  features(): GeoJsonFeature<DrawnProps>[] {
    return [...this.shown.entries()].map(([key, s]) => ({ type: 'Feature', id: key, properties: s.props, geometry: { type: 'Point', coordinates: s.p } }));
  }

  /** Where one shown feature is, and its props. */
  get(key: string): { p: LonLat; props: DrawnProps; stale: boolean } | null {
    const s = this.shown.get(key);
    return s ? { p: s.p, props: s.props, stale: s.stale } : null;
  }

  keys(): IterableIterator<string> { return this.shown.keys(); }
  get size(): number { return this.shown.size; }

  /** Each shown track's trail at the last frame: from `t − lengthMs` (all of it before `t` when null) to where it is. */
  trails(lengthMs: number | null, only?: ReadonlySet<string>): [string, LonLat[]][] {
    if (!this.data || this.data.kind !== 'track' || !Number.isFinite(this.at)) return [];
    const out: [string, LonLat[]][] = [];
    for (const [key] of this.shown) {
      if (only && !only.has(key)) continue;
      const tr = this.data.tracks.get(key);
      if (!tr) continue;
      const here = trackAt(tr, this.at, this.hints.get(key) ?? -1);
      const path = trailOf(tr, lengthMs === null ? -Infinity : this.at - lengthMs, here);
      if (path.length > 1) out.push([key, path]);
    }
    return out;
  }
}

// ---------------------------------------------------------------- the clock the bar and the canvas share

/**
 * The moment shown, shared by the time bar (which moves it as it plays or is
 * dragged) and the canvas (which redraws on each move) without a React render
 * per frame.
 */
export class TimeClock {
  private subs = new Set<(t: number) => void>();
  constructor(public t: number) {}
  set(t: number): void {
    if (t === this.t || !finite(t)) return;
    this.t = t;
    for (const s of this.subs) s(t);
  }
  subscribe(fn: (t: number) => void): () => void {
    this.subs.add(fn);
    return () => { this.subs.delete(fn); };
  }
}

// ---------------------------------------------------------------- the bar's arithmetic

/** The data's time extent and how dense it is along the bar. */
export interface TimeExtent { min: number; max: number }

/** The extent of every track's samples and every event. */
export function extentOf(data: readonly TimelineData[]): TimeExtent | null {
  let min = Infinity; let max = -Infinity;
  for (const d of data) {
    if (d.kind === 'track') for (const tr of d.tracks.values()) { min = Math.min(min, tr.t[0]); max = Math.max(max, tr.t[tr.t.length - 1]); }
    else for (const at of d.times.values()) { min = Math.min(min, at); max = Math.max(max, at); }
  }
  return finite(min) && finite(max) ? { min, max } : null;
}

/**
 * How much is happening along `[from, to]` in `bins` equal parts: tracks
 * count in each bin they are recording through, events in the bin they fall
 * in. The bar draws it as a small histogram.
 */
export function densityOf(data: readonly TimelineData[], from: number, to: number, bins: number): number[] {
  const out = Array.from({ length: bins }, () => 0);
  const span = to - from;
  if (!(span > 0) || bins < 1) return out;
  const bin = (t: number) => Math.min(bins - 1, Math.max(0, Math.floor(((t - from) / span) * bins)));
  for (const d of data) {
    if (d.kind === 'track') {
      for (const tr of d.tracks.values()) {
        const a = tr.t[0]; const b = tr.t[tr.t.length - 1];
        if (b < from || a > to) continue;
        for (let i = bin(a); i <= bin(b); i++) out[i]++;
      }
    } else for (const at of d.times.values()) if (at >= from && at <= to) out[bin(at)]++;
  }
  return out;
}

/** The steps the arrow keys and step buttons take, by the span shown. */
const NICE = [1_000, 5_000, 10_000, 15_000, 30_000, 60_000, 300_000, 600_000, 900_000, 1_800_000, 3_600_000, 7_200_000, 21_600_000, 43_200_000, 86_400_000, 7 * 86_400_000];
/** The smallest nice step at least `ms`. */
export const niceStep = (ms: number) => NICE.find((n) => n >= ms) ?? NICE[NICE.length - 1];
/** An arrow key's step (about a 120th of the span) and Page Up / Page Down's (about a 12th). */
export function stepsFor(span: number): { small: number; large: number } {
  const small = niceStep(Math.max(1, span / 120));
  return { small, large: Math.max(small * 2, niceStep(span / 12)) };
}

/** Play's speeds: how many seconds of data pass each second (Cesium's clock multiplier). */
export const SPEEDS = [1, 10, 60, 600, 3600] as const;
/** The speed Play starts at: the slowest that plays the span in two minutes or less (Kepler.gl fits the span to the play). */
export const speedFor = (span: number) => SPEEDS.find((s) => span / s <= 120_000) ?? SPEEDS[SPEEDS.length - 1];
export const speedWords = (s: number) => `${s.toLocaleString('en-US')}×`;
