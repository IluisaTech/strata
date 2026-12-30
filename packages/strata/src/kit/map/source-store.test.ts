import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_DEBOUNCE_MS, MAX_IN_FLIGHT, SourceStore, TrailBook, diffFeatures, type GeoLoadArgs, type GeoSource, type GeoUpdate, type GeoView, type Visibility } from './source-store';
import type { BBox } from './geodesy';

interface Row { id: string; lon: number; lat: number }

const view = (zoom = 5, bbox: BBox = [-10, 40, 10, 55]): GeoView => ({ bbox, zoom, center: [(bbox[0] + bbox[2]) / 2, (bbox[1] + bbox[3]) / 2] });

function deferred<T>() {
  let resolve!: (v: T) => void; let reject!: (e: unknown) => void;
  const promise = new Promise<T>((ok, no) => { resolve = ok; reject = no; });
  return { promise, resolve, reject };
}

function fakeVisibility() {
  let hidden = false; const cbs = new Set<() => void>();
  const v: Visibility = { hidden: () => hidden, listen: (cb) => { cbs.add(cb); return () => cbs.delete(cb); } };
  return { v, set(h: boolean) { hidden = h; for (const cb of cbs) cb(); } };
}

const flush = async () => { for (let i = 0; i < 5; i++) await Promise.resolve(); };

function store(source: GeoSource<Row>, extra: { minZoom?: number; maxZoom?: number; visibility?: Visibility } = {}) {
  return new SourceStore<Row>(source, { keyOf: (r) => r.id, visibility: extra.visibility ?? fakeVisibility().v, ...extra });
}

describe('SourceStore', () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  it('needs load or subscribe', () => {
    expect(() => store({} as GeoSource<Row>)).toThrow(/load, subscribe/);
  });

  it('loads the first view at once and later views after the debounce, once', async () => {
    const calls: GeoLoadArgs[] = [];
    const s = store({ load: (a) => { calls.push(a); return [{ id: 'a', lon: 0, lat: 0 }]; } });
    s.setView(view());
    await flush();
    expect(calls).toHaveLength(1);
    expect(s.getState().rows).toHaveLength(1);
    s.setView(view(6)); s.setView(view(7)); s.setView(view(8));
    await flush();
    expect(calls).toHaveLength(1);
    vi.advanceTimersByTime(DEFAULT_DEBOUNCE_MS);
    await flush();
    expect(calls).toHaveLength(2);
    expect(calls[1].zoom).toBe(8);
    s.destroy();
  });

  it('aborts the call before and drops its answer even when the app ignores the signal', async () => {
    const first = deferred<Row[]>(); const second = deferred<Row[]>();
    const signals: AbortSignal[] = [];
    let n = 0;
    const s = store({ load: ({ signal }) => { signals.push(signal); return n++ === 0 ? first.promise : second.promise; }, debounceMs: 0 });
    s.setView(view());
    s.setView(view(6));
    vi.advanceTimersByTime(0);
    expect(signals[0].aborted).toBe(true);
    second.resolve([{ id: 'new', lon: 0, lat: 0 }]);
    await flush();
    first.resolve([{ id: 'old', lon: 0, lat: 0 }]);
    await flush();
    expect(s.getState().rows.map((r) => r.id)).toEqual(['new']);
    s.destroy();
  });

  it('keeps the rows on screen while the next view loads (no empty flash)', async () => {
    const next = deferred<Row[]>();
    let n = 0;
    const s = store({ load: () => (n++ === 0 ? [{ id: 'a', lon: 0, lat: 0 }] : next.promise), debounceMs: 0 });
    s.setView(view());
    await flush();
    const seen: number[] = [];
    s.subscribe(() => seen.push(s.getState().rows.length));
    s.setView(view(6));
    vi.advanceTimersByTime(0);
    await flush();
    expect(s.getState().loading).toBe(true);
    expect(s.getState().rows).toHaveLength(1);
    next.resolve([{ id: 'b', lon: 1, lat: 1 }, { id: 'c', lon: 2, lat: 2 }]);
    await flush();
    expect(seen.every((x) => x > 0)).toBe(true);
    expect(s.getState().rows).toHaveLength(2);
    s.destroy();
  });

  it('keeps the last good rows on an error, and Retry loads again', async () => {
    let fail = false;
    const s = store({ load: () => (fail ? Promise.reject(new Error('503')) : [{ id: 'a', lon: 0, lat: 0 }]), debounceMs: 0 });
    s.setView(view());
    await flush();
    fail = true;
    s.setView(view(6));
    vi.advanceTimersByTime(0);
    await flush();
    expect((s.getState().error as Error).message).toBe('503');
    expect(s.getState().rows).toHaveLength(1);
    fail = false;
    s.retry();
    await flush();
    expect(s.getState().error).toBeNull();
    s.destroy();
  });

  it('calls nothing outside the zoom range and says which way to zoom', async () => {
    const load = vi.fn(() => [{ id: 'a', lon: 0, lat: 0 }]);
    const s = store({ load, debounceMs: 0 }, { minZoom: 6, maxZoom: 12 });
    s.setView(view(4));
    await flush();
    expect(load).not.toHaveBeenCalled();
    expect(s.getState().zoom).toBe('in');
    s.setView(view(14));
    vi.advanceTimersByTime(0);
    expect(s.getState().zoom).toBe('out');
    s.setView(view(8));
    vi.advanceTimersByTime(0);
    await flush();
    expect(load).toHaveBeenCalledTimes(1);
    expect(s.getState().zoom).toBeNull();
    s.destroy();
  });

  it('loads per tile, at most six at once, and holds the old rows until the cover is complete', async () => {
    const pending = new Map<string, ReturnType<typeof deferred<Row[]>>>();
    let maxOut = 0;
    const s = store({
      tiled: true, debounceMs: 0,
      load: ({ tile }) => {
        const d = deferred<Row[]>();
        pending.set(`${tile!.z}/${tile!.x}/${tile!.y}`, d);
        maxOut = Math.max(maxOut, [...pending.values()].length);
        return d.promise;
      },
    });
    s.setView(view(5, [-20, 30, 20, 60]));
    expect(pending.size).toBeLessThanOrEqual(MAX_IN_FLIGHT);
    // Answer every tile as it is asked for.
    const answer = async () => {
      for (const [k, d] of [...pending]) { pending.delete(k); d.resolve([{ id: k, lon: 0, lat: 0 }]); }
      await flush();
    };
    while (pending.size) await answer();
    const first = s.getState().rows.length;
    expect(first).toBeGreaterThan(MAX_IN_FLIGHT);
    expect(maxOut).toBeLessThanOrEqual(MAX_IN_FLIGHT);
    // Move: the old rows stay until every new tile is in.
    s.setView(view(6, [-5, 40, 5, 50]));
    vi.advanceTimersByTime(0);
    await flush();
    expect(s.getState().rows.length).toBeGreaterThanOrEqual(first);
    while (pending.size) await answer();
    expect(s.getState().rows.every((r) => r.id.startsWith('6/'))).toBe(true);
    s.destroy();
  });

  it('serves a tile it has from the cache, and the cache never grows past its size', async () => {
    const load = vi.fn(({ tile }: GeoLoadArgs) => [{ id: `${tile!.z}/${tile!.x}/${tile!.y}`, lon: 0, lat: 0 }]);
    const s = store({ tiled: { cache: 4 }, debounceMs: 0, load });
    s.setView(view(4, [0, 0, 1, 1]));
    await flush();
    const n = load.mock.calls.length;
    s.setView(view(4, [0.1, 0.1, 0.9, 0.9]));
    vi.advanceTimersByTime(0);
    await flush();
    expect(load.mock.calls.length).toBe(n);
    for (let i = 0; i < 10; i++) { s.setView(view(8, [i * 10, 0, i * 10 + 0.5, 0.5])); vi.advanceTimersByTime(0); await flush(); }
    expect(s.cachedTiles.length).toBeLessThanOrEqual(4);
    s.destroy();
  });

  it('polls at refreshMs (never under a second) and says the data is stale when it stops arriving', async () => {
    let fail = false;
    const load = vi.fn(() => (fail ? Promise.reject(new Error('down')) : [{ id: 'a', lon: 0, lat: 0 }]));
    const s = store({ load, refreshMs: 10 });
    s.setView(view());
    await flush();
    vi.advanceTimersByTime(999);
    await flush();
    expect(load).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(1);
    await flush();
    expect(load).toHaveBeenCalledTimes(2);
    fail = true;
    for (let i = 0; i < 4; i++) { vi.advanceTimersByTime(1000); await flush(); }
    expect(s.getState().stale).toBe(true);
    expect(s.getState().rows).toHaveLength(1);
    s.destroy();
  });

  it('polls nothing while the page is hidden and loads once on return', async () => {
    const vis = fakeVisibility();
    const load = vi.fn(() => [{ id: 'a', lon: 0, lat: 0 }]);
    const s = store({ load, refreshMs: 1000 }, { visibility: vis.v });
    s.setView(view());
    await flush();
    vis.set(true);
    vi.advanceTimersByTime(10_000);
    await flush();
    expect(load).toHaveBeenCalledTimes(1);
    vis.set(false);
    await flush();
    expect(load).toHaveBeenCalledTimes(2);
    s.destroy();
  });

  it('opens a stream per view, closes the last one, and applies upserts and removals by key', () => {
    const closed: number[] = [];
    let push!: (u: GeoUpdate<Row>) => void;
    let opened = 0;
    const s = store({ debounceMs: 0, subscribe: (_v, p) => { const me = ++opened; push = p; return () => closed.push(me); } });
    s.setView(view());
    push({ replace: [{ id: 'a', lon: 0, lat: 0 }, { id: 'b', lon: 1, lat: 1 }] });
    push({ upsert: [{ id: 'a', lon: 5, lat: 5 }, { id: 'c', lon: 2, lat: 2 }], remove: ['b'] });
    expect(s.getState().rows.map((r) => [r.id, r.lon])).toEqual([['a', 5], ['c', 2]]);
    const stale = push;
    s.setView(view(6));
    vi.advanceTimersByTime(0);
    expect(closed).toEqual([1]);
    stale({ upsert: [{ id: 'zombie', lon: 0, lat: 0 }] });
    expect(s.getState().rows.find((r) => r.id === 'zombie')).toBeUndefined();
    s.destroy();
    expect(closed).toEqual([1, 2]);
  });

  it('stops every timer and stream on destroy', async () => {
    const load = vi.fn(() => [{ id: 'a', lon: 0, lat: 0 }]);
    const s = store({ load, refreshMs: 1000 });
    s.setView(view());
    await flush();
    s.destroy();
    vi.advanceTimersByTime(10_000);
    await flush();
    expect(load).toHaveBeenCalledTimes(1);
  });
});

describe('diffFeatures', () => {
  it('names each key once: added, changed or removed, and leaves the same ones alone', () => {
    const prev = new Map([['a', { k: 'a', v: 1 }], ['b', { k: 'b', v: 1 }], ['c', { k: 'c', v: 1 }]]);
    const d = diffFeatures(prev, [{ k: 'a', v: 1 }, { k: 'b', v: 2 }, { k: 'd', v: 1 }, { k: 'd', v: 9 }], (f) => f.k);
    expect(d.add.map((f) => f.k)).toEqual(['d']);
    expect(d.update.map((f) => f.k)).toEqual(['b']);
    expect(d.remove).toEqual(['c']);
  });
});

describe('TrailBook', () => {
  it('keeps the last N positions, skipping a fix that did not move', () => {
    const t = new TrailBook({ last: 3 });
    for (let i = 0; i < 5; i++) t.record('a', [i, 0], i);
    t.record('a', [4, 0], 9);
    expect(t.get('a').map((p) => p.p[0])).toEqual([2, 3, 4]);
  });

  it('keeps a time window, and forgets features that are gone', () => {
    const t = new TrailBook({ windowMs: 1000 });
    t.record('a', [0, 0], 0); t.record('a', [1, 0], 700); t.record('a', [2, 0], 1600);
    expect(t.get('a').map((p) => p.t)).toEqual([700, 1600]);
    t.record('b', [0, 0], 0);
    t.keepOnly(new Set(['a']));
    expect(t.get('b')).toEqual([]);
  });
});
