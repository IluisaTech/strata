/**
 * Planted regressions, phase 2 ("data loading + 3D"): each guard passes on
 * the real code and fails on a copy with the regression planted.
 * 11. No flash: new rows on a live layer never change the style (a new style blanks the map).
 * 12. A stale answer never lands: the response to an aborted call is dropped.
 * 13. The tile cache is bounded.
 * 14. A guess is capped: a point is never carried on past its cap.
 * 15. Reduced motion draws fixes only: no guess, no easing.
 * 16. Following ends on the user's own pan (arrow keys) and Escape, not on Shift+arrows.
 * 17. Links join by key, never by name.
 * 18. A link's state is a dash as well as a tone (never colour alone).
 * 19. Tilt stays within its limit.
 * 20. A route across the antimeridian goes the short way, continuously.
 * 21. With 3D, north is always a click away (the compass), and every map can
 *     be panned and zoomed without dragging (WCAG 2.5.7).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { linkDashOf, prepareLayer, prepareLayers, type CanvasLayer, type GeoMapLayer } from './model';
import { mapStyle, type MapTokens } from './style';
import { camera3d, compassDrag, endsFollow, padButtons, structureOf, type PadMove } from './camera';
import { positionAt, MotionLayer, type Fix } from './motion';
import { greatCircle, wrapLon } from './geodesy';
import { SourceStore, type GeoSource, type GeoView } from './source-store';

const tokens: MapTokens = {
  canvas: '#fafafa', surface: '#ffffff', sunken: '#f2f2f4', edge: '#e4e4e7', edgeStrong: '#c9c9d0', ink: '#1c1d21', inkMuted: '#5a5c65',
  selected: '#1c1d21', series: ['#2a6fc9'], tones: { success: '#1c6b4b', warning: '#8a5a00', danger: '#b42318' },
};
interface Row { id: string; name: string; lon: number; lat: number; hd?: number; sp?: number }
const live = (rows: Row[]) => prepareLayer({ id: 'f', kind: 'points', label: 'Flights', source: { load: () => rows }, name: (r: Row) => r.name, motion: { heading: (r: Row) => r.hd } } as GeoMapLayer, () => undefined, undefined, { rows }).canvas;

/** Guard 11: the style for two sets of rows; violation when they differ. */
const flashes = (structure: (l: CanvasLayer) => CanvasLayer) => {
  const a = mapStyle({ tokens, basemap: 'none', layers: [structure(live([{ id: 'a', name: 'A', lon: 0, lat: 0, hd: 1 }]))] });
  const b = mapStyle({ tokens, basemap: 'none', layers: [structure(live([{ id: 'a', name: 'A', lon: 1, lat: 1, hd: 1 }, { id: 'b', name: 'B', lon: 2, lat: 2, hd: 1 }]))] });
  return JSON.stringify(a) !== JSON.stringify(b);
};

const view = (zoom = 5): GeoView => ({ bbox: [-10, 40, 10, 60], zoom, center: [0, 50] });
const flush = async () => { for (let i = 0; i < 5; i++) await Promise.resolve(); };

/** Guard 12: an aborted call answers late; violation when its rows land. */
async function staleLands(make: (s: GeoSource<Row>) => SourceStore<Row>): Promise<boolean> {
  const answers: ((rows: Row[]) => void)[] = [];
  const s = make({ debounceMs: 0, load: () => new Promise<Row[]>((res) => answers.push(res)) });
  s.setView(view(5));
  s.setView(view(6));
  vi.advanceTimersByTime(0);
  answers[1]([{ id: 'new', name: 'New', lon: 0, lat: 0 }]);
  await flush();
  answers[0]([{ id: 'old', name: 'Old', lon: 0, lat: 0 }]);
  await flush();
  const landed = s.getState().rows.some((r) => r.id === 'old');
  s.destroy();
  return landed;
}

/** Guard 13: pan across many tiles; violation when the cache outgrows its size. */
async function cacheUnbounded(make: (s: GeoSource<Row>) => SourceStore<Row>): Promise<boolean> {
  const s = make({ debounceMs: 0, tiled: { zoom: 6, cache: 8 }, load: () => [] });
  for (let i = 0; i < 12; i++) { s.setView({ bbox: [i * 6, 0, i * 6 + 5, 5], zoom: 6, center: [i * 6 + 2.5, 2.5] }); vi.advanceTimersByTime(0); await flush(); }
  const n = s.cachedTiles.length;
  s.destroy();
  return n > 8;
}

const store = (s: GeoSource<Row>) => new SourceStore<Row>(s, { keyOf: (r) => r.id });

describe('planted regressions, phase 2', () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  it('11. no flash: real passes; a style made with the rows in it fails', () => {
    expect(flashes(structureOf)).toBe(false);
    expect(flashes((l) => l)).toBe(true);
  });

  it('12. stale answers: real passes; a copy that skips the abort check fails', async () => {
    expect(await staleLands(store)).toBe(false);
    class Planted extends SourceStore<Row> {
      constructor(s: GeoSource<Row>) {
        super(s, { keyOf: (r) => r.id });
        const me = this as unknown as { loadView: (v: GeoView) => void; call: (a: object) => Promise<Row[]>; keyed: (r: Row[]) => Map<string, Row>; shown: Map<string, Row>; fresh: () => void };
        me.loadView = (v) => { void me.call({ ...v, signal: new AbortController().signal }).then((res) => { me.shown = me.keyed(res); me.fresh(); }); };
      }
    }
    expect(await staleLands((s) => new Planted(s))).toBe(true);
  });

  it('13. tile cache: real passes; a copy that never evicts fails', async () => {
    expect(await cacheUnbounded(store)).toBe(false);
    expect(await cacheUnbounded((s) => { const p = store(s); (p as unknown as { evict: () => void }).evict = () => {}; return p; })).toBe(true);
  });

  /** Guard 14: a minute without a fix; violation when the point is further than the cap allows. */
  const overshoots = (at: typeof positionAt) => {
    const f: Fix = { p: [0, 0], hd: 90, sp: 250, t: 0 };
    const capped = at(f, 5000, 5000, false).p[0];
    return at(f, 60_000, 5000, false).p[0] > capped + 1e-9;
  };
  it('14. capped guess: real passes; an uncapped copy fails', () => {
    expect(overshoots(positionAt)).toBe(false);
    expect(overshoots((f, now, _cap, still) => positionAt(f, now, Infinity, still))).toBe(true);
  });

  /** Guard 15: under reduced motion, a point is only ever drawn at a fix. */
  const movesWhenStill = (make: () => MotionLayer, still = true) => {
    const m = make();
    const fixAt = (lon: number) => ({ type: 'Feature' as const, properties: { _k: 'a', _n: 'A', _hd: 90, _sp: 250, _at: 0 }, geometry: { type: 'Point' as const, coordinates: [lon, 0] as [number, number] } });
    m.ingest([fixAt(0)], 0, still);
    m.frame(0, still);
    m.ingest([{ ...fixAt(1), properties: { ...fixAt(1).properties, _at: 1000 } }], 1000, still);
    const xs = [1100, 1300, 2000, 4000].map((t) => { m.frame(t, still); return m.get('a')!.p[0]; });
    return xs.some((x) => x !== 1);
  };
  it('15. reduced motion: real passes; a copy that guesses and eases anyway fails', () => {
    expect(movesWhenStill(() => new MotionLayer(5000))).toBe(false);
    class Planted extends MotionLayer {
      ingest(f: Parameters<MotionLayer['ingest']>[0], now: number): void { super.ingest(f, now, false); }
      frame(now: number): ReturnType<MotionLayer['frame']> { return super.frame(now, false); }
    }
    expect(movesWhenStill(() => new Planted(5000))).toBe(true);
  });

  /** Guard 16: the keys that must end following, and the ones that must not. */
  const followViolations = (ends: typeof endsFollow) => [
    ...['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Escape'].filter((key) => !ends({ key })),
    ...['ArrowLeft', 'ArrowUp'].filter((key) => ends({ key, shiftKey: true })),
  ];
  it('16. follow: real passes; a copy that keeps following through an arrow-key pan fails', () => {
    expect(followViolations(endsFollow)).toEqual([]);
    expect(followViolations((e) => (e.key === 'Escape' ? 'escape' : null))).toEqual(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
  });

  /** Guard 17: two places share a name; violation when a link reaches the wrong one. */
  const wrongEnd = (prepare: typeof prepareLayers) => {
    const pts = [{ id: 'pwm', name: 'Portland', lon: -70.3, lat: 43.6 }, { id: 'sea', name: 'Seattle', lon: -122.3, lat: 47.4 }, { id: 'pdx', name: 'Portland', lon: -122.6, lat: 45.5 }];
    const [, links] = prepare([
      { id: 'a', kind: 'points', label: 'Airports', data: pts, name: (p: { name: string }) => p.name },
      { id: 'l', kind: 'links', label: 'Routes', of: 'a', data: [{ id: 'r', from: 'sea', to: 'pwm' }], name: () => 'Seattle to Portland, Maine' },
    ] as GeoMapLayer[]);
    const c = (links.canvas.collection.features[0].geometry as { coordinates: [number, number][] }).coordinates;
    return Math.abs(c[c.length - 1][0] - -70.3) > 1e-6;
  };
  it('17. links by key: real passes; a copy that joins by name fails', () => {
    expect(wrongEnd(prepareLayers)).toBe(false);
    const byName: typeof prepareLayers = (layers, toneOf, time) => {
      const pts = layers[0] as GeoMapLayer & { data: { id: string; name: string }[] };
      // Planted: the points keyed by their names, so the last "Portland" (Oregon) wins and links are matched by name.
      const named = { ...pts, rowKey: (p: { name: string }) => p.name } as GeoMapLayer;
      const ids = new Map(pts.data.map((p) => [p.id, p.name]));
      const links = layers[1] as GeoMapLayer & { data: { from: string; to: string }[] };
      const relinked = { ...links, data: links.data.map((r) => ({ ...r, from: ids.get(r.from), to: ids.get(r.to) })) } as GeoMapLayer;
      return prepareLayers([named, relinked], toneOf, time);
    };
    expect(wrongEnd(byName)).toBe(true);
  });

  /** Guard 18: distinct tones of state get distinct dashes. */
  const colourOnly = (dash: typeof linkDashOf) => new Set(['success', 'warning', 'danger'].map((t) => dash(t, true))).size < 3;
  it('18. link states: real passes; one dash for every state fails', () => {
    expect(colourOnly(linkDashOf)).toBe(false);
    expect(colourOnly(() => 0)).toBe(true);
  });

  /** Guard 19: a 3D map with defaults and with a silly ask stays at or under 60° / 85°. */
  const tiltViolations = (cam: typeof camera3d) => [
    cam(true, false, false).maxPitch > 60 ? 'default over 60' : '',
    cam({ maxPitch: 400, pitch: 400 }, false, false).maxPitch > 85 ? 'past the engine' : '',
    cam({ maxPitch: 30, pitch: 50 }, false, false).pitch > 30 ? 'opens past its limit' : '',
    cam(false, false, false).maxPitch !== 0 ? 'a flat map tilts' : '',
  ].filter(Boolean);
  it('19. tilt limit: real passes; a copy that lets any tilt through fails', () => {
    expect(tiltViolations(camera3d)).toEqual([]);
    expect(tiltViolations((v, e, r) => ({ ...camera3d(v, e, r), maxPitch: 85, pitch: typeof v === 'object' ? v.pitch ?? 0 : 0 }))).toEqual(['default over 60', 'opens past its limit', 'a flat map tilts']);
  });

  /** Guard 20: Sydney to Los Angeles; violation when a step jumps 180° or more. */
  const jumps = (route: typeof greatCircle) => { const g = route([151.2, -33.9], [-118.2, 34]); return g.some((p, i) => i > 0 && Math.abs(p[0] - g[i - 1][0]) >= 180); };
  it('20. antimeridian: real passes; a copy that wraps each point fails', () => {
    expect(jumps(greatCircle)).toBe(false);
    expect(jumps((a, b, n) => greatCircle(a, b, n).map(([x, y]) => [wrapLon(x), y]))).toBe(true);
  });

  /** Guard 21: violation when a 3D map has no compass, or a map lacks a pan or zoom button (no single-pointer route). */
  const SINGLE: PadMove[] = ['in', 'out', 'north', 'west', 'east', 'south'];
  const violates21 = (pad: typeof padButtons) => {
    const has = (c: boolean, how: PadMove) => pad(c).some(([h]: readonly [PadMove, string, string]) => h === how);
    return !has(true, 'compass') || [true, false].some((c) => SINGLE.some((how) => !has(c, how)));
  };
  it('21. north and single-pointer moves: real passes; a pad without the compass fails; a pad without the pans fails', () => {
    expect(violates21(padButtons)).toBe(false);
    expect(violates21((c) => padButtons(c).filter(([how]) => how !== 'compass'))).toBe(true);
    expect(violates21((c) => padButtons(c).filter(([how]) => how !== 'west'))).toBe(true);
    // The compass drag keeps the tilt within its limit.
    expect(compassDrag({ bearing: 0, pitch: 10 }, 0, -1000, 60).pitch).toBe(60);
    expect(compassDrag({ bearing: 0, pitch: 10 }, 0, 1000, 60).pitch).toBe(0);
    expect(compassDrag({ bearing: 10, pitch: 0 }, 20, 0, 60).bearing).toBe(20);
  });
});
