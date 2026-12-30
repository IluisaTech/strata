/**
 * `GeoMap`'s motion between fixes, for the canvas chunk: where each moving
 * point is drawn now, and how often the map redraws them.
 *
 * Rules it keeps:
 *  - **capped dead reckoning**: a point is carried on along its heading at its
 *    speed for at most the layer's cap, then held where it got to and dimmed
 *    until the next fix (a guess is never drawn as fact for long);
 *  - **no jump on a fix**: a new fix eases the point from where it is drawn
 *    to where it should be over `EASE_MS`;
 *  - **reduced motion** draws each fix where it is, with no carrying on and no
 *    easing; the dimming past the cap still applies;
 *  - **adaptive rate**: 30 redraws a second, 10 when a frame costs too much,
 *    then fix to fix; it climbs back when frames are cheap again.
 */
import { deadReckon, lerpLonLat } from './geodesy';
import type { DrawnProps, GeoJsonFeature, LonLat } from './model';

/** How long a point takes to ease to a new fix. */
export const EASE_MS = 500;

export interface Fix {
  p: LonLat;
  hd?: number;
  sp?: number;
  /** When the fix was taken (ms since the epoch). */
  t: number;
}

/** Where a fix puts its point at `now`, and whether that is past the cap (dimmed). */
export function positionAt(fix: Fix, now: number, capMs: number, still: boolean): { p: LonLat; stale: boolean } {
  const elapsed = Math.max(0, now - fix.t);
  const stale = elapsed > capMs;
  if (still) return { p: fix.p, stale };
  return { p: deadReckon(fix.p, fix.hd, fix.sp, Math.min(elapsed, capMs)), stale };
}

const smooth = (x: number) => x * x * (3 - 2 * x);

interface Track {
  fix: Fix;
  /** The fix's props (name, tone, size…), drawn with the moving position. */
  props: DrawnProps;
  ease: { from: LonLat; start: number } | null;
  /** Last drawn. */
  drawn: LonLat;
  stale: boolean;
}

export interface MotionUpdate {
  key: string;
  p: LonLat;
  stale: boolean;
  /** The stale flag changed (its property needs writing too). */
  staleChanged: boolean;
}

/** The moving points of one layer. */
export class MotionLayer {
  private readonly tracks = new Map<string, Track>();
  constructor(public capMs: number) {}

  /**
   * New fixes arrived (the layer's features). A point that moved eases from
   * where it is drawn; a fix that has not changed keeps its time.
   */
  ingest(features: readonly GeoJsonFeature<DrawnProps>[], now: number, still: boolean): void {
    const seen = new Set<string>();
    for (const f of features) {
      if (!f.geometry || f.geometry.type !== 'Point') continue;
      const key = f.properties._k;
      seen.add(key);
      const p = f.geometry.coordinates as LonLat;
      const at = f.properties._at;
      const t = typeof at === 'number' && Number.isFinite(at) ? Math.min(at, now) : now;
      const fix: Fix = { p: [p[0], p[1]], hd: f.properties._hd, sp: f.properties._sp, t };
      const old = this.tracks.get(key);
      if (!old) {
        const pos = positionAt(fix, now, this.capMs, still);
        this.tracks.set(key, { fix, props: f.properties, ease: null, drawn: pos.p, stale: pos.stale });
        continue;
      }
      const same = old.fix.p[0] === fix.p[0] && old.fix.p[1] === fix.p[1] && old.fix.hd === fix.hd && old.fix.sp === fix.sp
        && (typeof at !== 'number' || old.fix.t === fix.t);
      old.props = f.properties;
      if (same) continue;
      old.fix = fix;
      old.ease = still ? null : { from: old.drawn, start: now };
    }
    for (const k of [...this.tracks.keys()]) if (!seen.has(k)) this.tracks.delete(k);
  }

  /** Where every point is drawn at `now`; only the ones that changed are returned. */
  frame(now: number, still: boolean): MotionUpdate[] {
    const out: MotionUpdate[] = [];
    for (const [key, tr] of this.tracks) {
      const target = positionAt(tr.fix, now, this.capMs, still);
      let p = target.p;
      if (tr.ease && !still) {
        const k = (now - tr.ease.start) / EASE_MS;
        if (k >= 1) tr.ease = null;
        else p = lerpLonLat(tr.ease.from, target.p, smooth(Math.max(0, k)));
      } else tr.ease = null;
      const staleChanged = target.stale !== tr.stale;
      if (!staleChanged && p[0] === tr.drawn[0] && p[1] === tr.drawn[1]) continue;
      tr.drawn = p; tr.stale = target.stale;
      out.push({ key, p, stale: target.stale, staleChanged });
    }
    return out;
  }

  /** The features as drawn now (for a full redraw after the engine lost its data). */
  features(): GeoJsonFeature<DrawnProps>[] {
    return [...this.tracks.values()].map((tr) => ({
      type: 'Feature', id: tr.props._k,
      properties: { ...tr.props, _st: tr.stale ? 1 : 0 },
      geometry: { type: 'Point', coordinates: tr.drawn },
    }));
  }

  /** Where one point is drawn, and its props. */
  get(key: string): { p: LonLat; props: DrawnProps; stale: boolean } | null {
    const tr = this.tracks.get(key);
    return tr ? { p: tr.drawn, props: tr.props, stale: tr.stale } : null;
  }

  keys(): IterableIterator<string> { return this.tracks.keys(); }
  get size(): number { return this.tracks.size; }
}

/** The redraw rates, fastest first; 0 is fix to fix. */
export const RATES = [30, 10, 0] as const;
export type Rate = (typeof RATES)[number];

/** A frame that costs more than this (ms of main-thread work) is too slow at the rate it runs. */
export const FRAME_BUDGET_MS = 8;

/**
 * Picks the redraw rate from what frames cost: over each second, a mean cost
 * above `FRAME_BUDGET_MS` steps down (30 → 10 → fix to fix); ten seconds under
 * a third of it steps back up.
 */
export class RateGovernor {
  rate: Rate = 30;
  private sum = 0;
  private n = 0;
  private windowStart = 0;
  private cheapSince: number | null = null;

  sample(costMs: number, now: number): Rate {
    if (!this.windowStart) this.windowStart = now;
    this.sum += costMs; this.n++;
    if (now - this.windowStart < 1000) return this.rate;
    const mean = this.sum / Math.max(1, this.n);
    this.sum = 0; this.n = 0; this.windowStart = now;
    const i = RATES.indexOf(this.rate);
    if (mean > FRAME_BUDGET_MS && i < RATES.length - 1) { this.rate = RATES[i + 1]; this.cheapSince = null; return this.rate; }
    if (mean < FRAME_BUDGET_MS / 3 && i > 0) {
      if (this.cheapSince === null) this.cheapSince = now;
      else if (now - this.cheapSince >= 10_000) { this.rate = RATES[i - 1]; this.cheapSince = null; }
    } else this.cheapSince = null;
    return this.rate;
  }
}
