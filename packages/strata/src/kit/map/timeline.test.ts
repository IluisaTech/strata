/**
 * The timeline's rules: where a recorded track is at a moment (interpolated,
 * hidden before, last seen (dimmed) after, held, uncertain across a gap), point events in
 * their window, the per-frame diff, and the bar's arithmetic.
 */
import { describe, expect, it } from 'vitest';
import {
  bearing, defaultGap, densityOf, eventAt, extentOf, indexAt, MIN_GAP_MS, niceStep, slerp, speedFor, stepsFor, TimeClock,
  TimelineLayer, toTrack, trackAt, trailOf, type TimelineData,
} from './timeline';
import { prepareLayer, type GeoMapLayer } from './model';
import { distanceKm } from './geodesy';

const T0 = Date.UTC(2026, 10, 4, 14, 0, 0);
const MIN = 60_000;
/** A flight east along 51°N, one sample a minute, ten minutes. */
const east = Array.from({ length: 11 }, (_, i) => ({ t: T0 + i * MIN, lng: -1 + i * 0.1, lat: 51, alt: 1000 + i * 100 }));

describe('toTrack', () => {
  it('sorts, drops samples with no time or place, keeps one sample per time', () => {
    const tr = toTrack([{ t: T0 + MIN, lng: 1, lat: 1 }, { t: new Date(T0), lng: 0, lat: 0 }, { t: NaN, lng: 5, lat: 5 }, { t: T0 + MIN, lng: 2, lat: 2 }, { t: T0 + 2 * MIN, lng: 3, lat: 99 }])!;
    expect([...tr.t]).toEqual([T0, T0 + MIN]);
    expect([...tr.x]).toEqual([0, 2]);
    expect(tr.a).toBeNull();
    expect(toTrack([])).toBeNull();
    expect(toTrack([{ t: 'x' as unknown as number, lng: 0, lat: 0 }])).toBeNull();
  });
  it('the gap threshold: the larger of a minute and four median intervals; or as given', () => {
    expect(defaultGap(new Float64Array([0, 1000, 2000, 3000]))).toBe(MIN_GAP_MS);
    expect(defaultGap(new Float64Array([0, MIN, 2 * MIN, 3 * MIN]))).toBe(4 * MIN);
    expect(toTrack(east, 90_000)!.gapMs).toBe(90_000);
  });
});

describe('indexAt', () => {
  const t = new Float64Array([10, 20, 30, 40]);
  it('is the last sample at or before; −1 before the first; the hint is only a hint', () => {
    expect(indexAt(t, 5)).toBe(-1);
    expect(indexAt(t, 10)).toBe(0);
    expect(indexAt(t, 29)).toBe(1);
    expect(indexAt(t, 40)).toBe(3);
    expect(indexAt(t, 99)).toBe(3);
    expect(indexAt(t, 35, 0)).toBe(2);
    expect(indexAt(t, 25, 1)).toBe(1);
    expect(indexAt(t, 25, 2)).toBe(1);
  });
});

describe('trackAt', () => {
  const tr = toTrack(east)!;
  it('hidden before the first sample', () => {
    expect(trackAt(tr, T0 - 1).phase).toBe('hidden');
  });
  it('on a sample: recorded, with the leg heading and altitude', () => {
    const s = trackAt(tr, T0 + 2 * MIN);
    expect(s.phase).toBe('sample');
    expect(s.p).toEqual([-0.8, 51]);
    expect(s.alt).toBe(1200);
    expect(s.hd).toBeGreaterThan(80);
    expect(s.hd).toBeLessThan(100);
  });
  it('between: interpolated (an estimate), altitude linear, between which samples', () => {
    const s = trackAt(tr, T0 + 2.5 * MIN);
    expect(s.phase).toBe('between');
    expect(s.p[0]).toBeCloseTo(-0.75, 6);
    expect(s.p[1]).toBeCloseTo(51, 6);
    expect(s.alt).toBeCloseTo(1250, 6);
    expect(s.last).toBe(T0 + 2 * MIN);
    expect(s.next).toBe(T0 + 3 * MIN);
  });
  it('held after the last sample for its gap threshold, then last seen there (dimmed), never hidden', () => {
    expect(trackAt(tr, T0 + 10 * MIN + MIN).phase).toBe('held');
    expect(trackAt(tr, T0 + 10 * MIN + MIN).p).toEqual([0, 51]);
    const end = trackAt(tr, T0 + 10 * MIN + tr.gapMs + 1);
    expect(end.phase).toBe('ended');
    expect(end.p).toEqual([0, 51]);
  });
  it('a gap longer than the threshold: held at the last sample, uncertain, never bridged', () => {
    const g = toTrack([{ t: T0, lng: 0, lat: 0 }, { t: T0 + MIN, lng: 0.1, lat: 0 }, { t: T0 + 30 * MIN, lng: 5, lat: 0 }])!;
    expect(g.gapMs).toBe(4 * MIN);
    const s = trackAt(g, T0 + 10 * MIN);
    expect(s.phase).toBe('gap');
    expect(s.p).toEqual([0.1, 0]);
    expect(s.next).toBe(T0 + 30 * MIN);
  });
  it('a long leg follows the great circle; a short one is straight', () => {
    const lhr: [number, number] = [-0.45, 51.47]; const jfk: [number, number] = [-73.78, 40.64];
    const long = toTrack([{ t: T0, lng: lhr[0], lat: lhr[1] }, { t: T0 + 7 * 3_600_000, lng: jfk[0], lat: jfk[1] }], 8 * 3_600_000)!;
    const mid = trackAt(long, T0 + 3.5 * 3_600_000);
    // Halfway along the great circle is far north of the straight (lerped) midpoint.
    expect(mid.p[1]).toBeGreaterThan(51.47);
    expect(distanceKm(mid.p, lhr)).toBeCloseTo(distanceKm(mid.p, jfk), 0);
    // The heading turns along the leg: west-north-west leaving, south-west arriving.
    expect(trackAt(long, T0 + 1).hd).toBeGreaterThan(280);
    expect(trackAt(long, T0 + 7 * 3_600_000 - 1000).hd).toBeLessThan(270);
  });
  it('crosses the antimeridian the short way', () => {
    const tr2 = toTrack([{ t: T0, lng: 179.9, lat: 0 }, { t: T0 + MIN, lng: -179.9, lat: 0 }])!;
    const p = trackAt(tr2, T0 + MIN / 2).p;
    expect(Math.abs(Math.abs(p[0]) - 180)).toBeLessThan(0.01);
  });
});

describe('geometry helpers', () => {
  it('bearing and slerp', () => {
    expect(bearing([0, 0], [0, 1])).toBeCloseTo(0, 6);
    expect(bearing([0, 0], [1, 0])).toBeCloseTo(90, 6);
    expect(slerp([0, 0], [90, 0], 0.5)[0]).toBeCloseTo(45, 6);
  });
  it('trailOf: the samples behind, ending where it is', () => {
    const tr = toTrack(east)!;
    const here = trackAt(tr, T0 + 2.5 * MIN);
    const all = trailOf(tr, -Infinity, here);
    expect(all).toHaveLength(4);
    expect(all.at(-1)).toEqual(here.p);
    const short = trailOf(tr, T0 + 1.5 * MIN, here);
    expect(short[0][0]).toBeCloseTo(-0.85, 6);
    expect(short).toHaveLength(3);
    expect(trailOf(tr, -Infinity, trackAt(tr, T0 - 1))).toEqual([]);
  });
});

describe('events', () => {
  it('show from their time for the window, fading to the floor', () => {
    expect(eventAt(T0, T0 - 1, MIN)).toBeNull();
    expect(eventAt(T0, T0, MIN)).toBe(1);
    expect(eventAt(T0, T0 + MIN, MIN)).toBeCloseTo(0.35, 6);
    expect(eventAt(T0, T0 + MIN + 1, MIN)).toBeNull();
  });
});

describe('TimelineLayer: a diff per frame', () => {
  const layer = { id: 'f', kind: 'points', label: 'Flights', data: [{ id: 'a', n: 'A', s: east }, { id: 'b', n: 'B', s: east.map((x) => ({ ...x, t: x.t + 5 * MIN })) }], name: (r: { n: string }) => r.n, track: (r: { s: typeof east }) => r.s } as unknown as GeoMapLayer;
  const p = prepareLayer(layer);
  it('prepares tracks as live, moving, with a timeline', () => {
    expect(p.canvas.live).toBe(true);
    expect(p.canvas.timeline?.kind).toBe('track');
    expect(p.summary).toBe('Flights: 2 recorded tracks');
    expect(p.rows.every((r) => r.located)).toBe(true);
  });
  it('adds what appears, updates what moves (and dims what ended), removes what goes; nothing when the time has not moved', () => {
    const tl = new TimelineLayer();
    tl.ingest(p.canvas.timeline!, p.canvas.collection.features);
    const f1 = tl.frame(T0 + MIN)!;
    expect(f1.add.map((f) => f.id)).toEqual(['a']);
    expect(f1.add[0].properties._hd).toBeDefined();
    expect(tl.frame(T0 + MIN)).toBeNull();
    const f2 = tl.frame(T0 + 6 * MIN)!;
    expect(f2.add.map((f) => f.id)).toEqual(['b']);
    expect(f2.update.map((u) => u.key)).toEqual(['a']);
    expect([...tl.keys()].sort()).toEqual(['a', 'b']);
    // Past its end, a track stays where it was last seen, dimmed: only the change is written.
    const f3 = tl.frame(T0 + 15 * MIN + 4 * MIN + 1)!;
    expect(f3.update.find((u) => u.key === 'a')?.props._st).toBe(1);
    expect(tl.get('a')!.stale).toBe(true);
    // Back before its first sample, it goes.
    const f4 = tl.frame(T0 - 1)!;
    expect(f4.remove.sort()).toEqual(['a', 'b']);
    expect(tl.get('a')).toBeNull();
  });
  it('dims across a gap (_st) and writes only the change', () => {
    const g = prepareLayer({ ...layer, data: [{ id: 'g', n: 'G', s: [{ t: T0, lng: 0, lat: 0 }, { t: T0 + MIN, lng: 0.1, lat: 0 }, { t: T0 + 30 * MIN, lng: 1, lat: 0 }] }] } as GeoMapLayer);
    const tl = new TimelineLayer();
    tl.ingest(g.canvas.timeline!, g.canvas.collection.features);
    tl.frame(T0 + 30_000);
    const f = tl.frame(T0 + 10 * MIN)!;
    expect(f.update[0].props._st).toBe(1);
    expect(tl.get('g')!.stale).toBe(true);
  });
  it('events: shown in their window, fading (_fa)', () => {
    const ev = prepareLayer({ id: 'e', kind: 'points', label: 'Incidents', data: [{ id: 'x', n: 'X', at: T0, lon: 1, lat: 2 }], name: (r: { n: string }) => r.n, time: (r: { at: number }) => r.at } as unknown as GeoMapLayer);
    expect(ev.canvas.timeline?.kind).toBe('event');
    expect(ev.summary).toBe('Incidents: 1 event');
    const tl = new TimelineLayer();
    tl.ingest({ ...ev.canvas.timeline!, windowMs: 10 * MIN } as TimelineData, ev.canvas.collection.features);
    expect(tl.frame(T0 - 1)).toBeNull();
    expect(tl.frame(T0)!.add[0].properties._fa).toBe(1);
    expect(tl.frame(T0 + 5 * MIN)!.update[0].props._fa).toBeCloseTo(0.68, 2);
    expect(tl.frame(T0 + 11 * MIN)!.remove).toEqual(['x']);
  });
  it('trails: every shown track for a length, or only the ones asked for', () => {
    const tl = new TimelineLayer();
    tl.ingest(p.canvas.timeline!, p.canvas.collection.features);
    tl.frame(T0 + 8 * MIN);
    expect(tl.trails(null).map(([k]) => k).sort()).toEqual(['a', 'b']);
    expect(tl.trails(null, new Set(['b'])).map(([k]) => k)).toEqual(['b']);
    expect(tl.trails(2 * MIN).find(([k]) => k === 'a')![1]).toHaveLength(3);
  });
});

describe('the bar', () => {
  const data: TimelineData[] = [
    { kind: 'track', tracks: new Map([['a', toTrack(east)!]]), altScale: 0 },
    { kind: 'event', times: new Map([['x', T0 + 20 * MIN]]), windowMs: MIN },
  ];
  it('extent covers tracks and events', () => {
    expect(extentOf(data)).toEqual({ min: T0, max: T0 + 20 * MIN });
    expect(extentOf([])).toBeNull();
  });
  it('density: tracks count in each part they record through, events in theirs', () => {
    const d = densityOf(data, T0, T0 + 20 * MIN, 4);
    expect(d).toEqual([1, 1, 1, 1]);
    expect(densityOf(data, T0, T0 + 20 * MIN, 2)).toEqual([1, 2]);
  });
  it('steps and speeds read the span', () => {
    expect(niceStep(40_000)).toBe(60_000);
    expect(stepsFor(2 * 3_600_000)).toEqual({ small: 60_000, large: 600_000 });
    expect(speedFor(2 * 3_600_000)).toBe(60);
    expect(speedFor(60_000)).toBe(1);
    expect(speedFor(1e12)).toBe(3600);
  });
  it('the clock tells its subscribers, once per change', () => {
    const c = new TimeClock(0);
    const got: number[] = [];
    const off = c.subscribe((t) => got.push(t));
    c.set(1); c.set(1); c.set(NaN); c.set(2);
    off(); c.set(3);
    expect(got).toEqual([1, 2]);
  });
});
