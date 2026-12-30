/**
 * Planted regressions, the time bar: each guard passes on the real code and
 * fails on a copy with the regression planted.
 * 45. A long gap holds the last sample, dimmed; the point is not slid across
 *     the gap as if it had been seen.
 * 46. Before its first sample a track is not drawn (not parked at its first
 *     position).
 * 47. A long leg follows the great circle (London to New York passes north of
 *     both), not a straight line on the map.
 * 48. Each frame writes only what changed: a held track is not written again,
 *     and the frame is not the whole layer.
 * 49. No feature button sits under the frame's own controls (the time bar,
 *     the search): its 24px target must clear them (WCAG 2.5.8).
 * (Play saying nothing per frame is guarded in `GeoMap.timeline.test.tsx`.)
 */
import { describe, expect, it } from 'vitest';
import { TimelineLayer, toTrack, trackAt, type Track, type TrackAt, type TimelineData } from './timeline';
import type { DrawnProps, GeoJsonFeature } from './model';
import { underChrome } from './GeoMapCanvas';

const MIN = 60_000;
const T0 = Date.UTC(2026, 0, 15, 14);

describe('planted: the time bar', () => {
  // Samples a minute apart, then 40 minutes with none.
  const gappy = toTrack([
    { t: T0, lng: 0, lat: 50 }, { t: T0 + MIN, lng: 0.1, lat: 50 }, { t: T0 + 2 * MIN, lng: 0.2, lat: 50 },
    { t: T0 + 42 * MIN, lng: 4, lat: 50 }, { t: T0 + 43 * MIN, lng: 4.1, lat: 50 },
  ])!;
  /** Guard 45: violation when mid-gap the point is not held at its last sample, dimmed. */
  const slidesAcross = (at: (tr: Track, t: number) => TrackAt) => {
    const s = at(gappy, T0 + 22 * MIN);
    return !(s.phase === 'gap' && s.p[0] === 0.2);
  };
  it('45. a gap: real passes; a copy that interpolates across gaps fails', () => {
    expect(slidesAcross(trackAt)).toBe(false);
    expect(slidesAcross((tr, t) => trackAt({ ...tr, gapMs: Infinity }, t))).toBe(true);
  });

  /** Guard 46: violation when the track is drawn before its first sample. */
  const shownEarly = (at: (tr: Track, t: number) => TrackAt) => at(gappy, T0 - 5 * MIN).phase !== 'hidden';
  it('46. before the first sample: real passes; a copy that clamps to the first sample fails', () => {
    expect(shownEarly(trackAt)).toBe(false);
    const clamped = (tr: Track, t: number) => trackAt(tr, Math.max(tr.t[0], t));
    expect(shownEarly(clamped)).toBe(true);
  });

  /** Guard 47: violation when London to New York's middle is not north of both ends. */
  const ocean = toTrack([{ t: T0, lng: -0.45, lat: 51.47 }, { t: T0 + 7 * 60 * MIN, lng: -73.78, lat: 40.64 }], 8 * 60 * MIN)!;
  const straight = (at: (tr: Track, t: number) => TrackAt) => at(ocean, T0 + 3.5 * 60 * MIN).p[1] <= 51.47;
  it('47. long legs: real passes; a copy that draws a straight line fails', () => {
    expect(straight(trackAt)).toBe(false);
    const lerp = (tr: Track, t: number): TrackAt => {
      const f = (t - tr.t[0]) / (tr.t[1] - tr.t[0]);
      return { phase: 'between', p: [tr.x[0] + (tr.x[1] - tr.x[0]) * f, tr.y[0] + (tr.y[1] - tr.y[0]) * f], i: 0 };
    };
    expect(straight(lerp)).toBe(true);
  });

  /** Guard 48: violation when a frame rewrites a track that did not change, or adds what is already shown. */
  const tracks = new Map<string, Track>([
    ['moving', toTrack([{ t: T0, lng: 0, lat: 0 }, { t: T0 + 10 * MIN, lng: 1, lat: 0 }])!],
    ['parked', toTrack([{ t: T0, lng: 5, lat: 5 }, { t: T0 + MIN, lng: 5, lat: 5 }], 60 * MIN)!],
  ]);
  const data: TimelineData = { kind: 'track', tracks, altScale: 0 };
  const features = [...tracks.keys()].map((k): GeoJsonFeature<DrawnProps> => ({ type: 'Feature', id: k, properties: { _k: k, _n: k } as DrawnProps, geometry: { type: 'Point', coordinates: [0, 0] } }));
  const churns = (Make: new () => TimelineLayer) => {
    const tl = new Make();
    tl.ingest(data, features);
    tl.frame(T0 + 2 * MIN);
    const f = tl.frame(T0 + 3 * MIN);
    return !f || f.add.length > 0 || f.update.some((u) => u.key === 'parked') || !f.update.some((u) => u.key === 'moving');
  };
  it('48. frames write the diff: real passes; a copy that writes the whole layer each frame fails', () => {
    expect(churns(TimelineLayer)).toBe(false);
    class Whole extends TimelineLayer {
      frame(t: number) {
        super.frame(t);
        return { add: this.features(), remove: [], update: [] };
      }
    }
    expect(churns(Whole)).toBe(true);
  });

  /** Guard 49: violation when a button 6px above the time bar, or one clear of everything, is judged wrongly. */
  const box = (l: number, t: number, w: number, h: number) => ({ left: l, top: t, right: l + w, bottom: t + h, width: w, height: h }) as DOMRect;
  const el = (r: DOMRect) => ({ getBoundingClientRect: () => r }) as HTMLElement;
  // A 900 by 480 map at (100, 50) on the page, its time bar the bottom 48px.
  const container = el(box(100, 50, 900, 480));
  const frame = { querySelectorAll: () => [el(box(100, 482, 900, 48)), el(box(108, 58, 320, 36))] } as unknown as HTMLElement;
  const misjudged = (make: typeof underChrome) => {
    const covered = make(frame, container);
    return !covered(450, 426) || !covered(300, 20) || covered(450, 300) || covered(600, 20);
  };
  it('49. buttons clear the controls: real passes; a copy that only tests the controls\' own boxes fails', () => {
    expect(misjudged(underChrome)).toBe(false);
    const bare: typeof underChrome = (f, c) => {
      const o = c.getBoundingClientRect();
      const rs = [...f!.querySelectorAll<HTMLElement>('*')].map((e) => e.getBoundingClientRect());
      return (x, y) => rs.some((r) => x + o.left > r.left && x + o.left < r.right && y + o.top > r.top && y + o.top < r.bottom);
    };
    expect(misjudged(bare)).toBe(true);
  });
});
