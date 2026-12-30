/**
 * Phase 2 ("data loading + 3D"), the pure parts: links and tile layers
 * prepared, moving and raised points, the style they make (projection,
 * markers, flat links by dash, tiles on this origin, zoom ranges, quieter
 * borders in dark), and the motion between fixes (capped, eased, held, fix
 * to fix under reduced motion) with its rate governor.
 */
import { describe, expect, it } from 'vitest';
import { DASHES, LayerError, linkDashOf, MAX_EXTRAPOLATE_MS, prepareLayer, prepareLayers, type DrawnProps, type GeoJsonFeature, type GeoMapLayer } from './model';
import { detailZoom, GLOBE_BELOW_ZOOM, HALO_RADIUS, isDark, landingZoom, mapStyle, markerName, markerPixels, MARKER_SIZE, projectionSpec, styleUrls, type MapTokens } from './style';
import { EASE_MS, FRAME_BUDGET_MS, MotionLayer, positionAt, RateGovernor } from './motion';
import { linkHeights } from './arcs';

const light: MapTokens = {
  canvas: '#fafafa', surface: '#ffffff', sunken: '#f2f2f4', edge: '#e4e4e7', edgeStrong: '#c9c9d0', ink: '#1c1d21', inkMuted: '#5a5c65',
  selected: '#1c1d21', series: ['#2a6fc9'], tones: { success: '#1c6b4b', warning: '#8a5a00', danger: '#b42318' },
};
const dark: MapTokens = { ...light, canvas: '#111113', surface: '#18181b', sunken: '#0d0d0f', edge: '#27272a', edgeStrong: '#3f3f46', ink: '#ededef', inkMuted: '#a1a1aa' };
const toneOf = (s: string) => ({ ok: 'success', delayed: 'warning', down: 'danger' } as Record<string, string>)[s];

interface Flight { id: string; name: string; lon: number; lat: number; hd?: number; sp?: number; alt?: number; t?: number }
const flights: Flight[] = [
  { id: 'a', name: 'AB12', lon: -0.45, lat: 51.47, hd: 270, sp: 230, alt: 11000, t: 1000 },
  { id: 'b', name: 'CD34', lon: -73.78, lat: 40.64, hd: 90, sp: 240, alt: 10500 },
  { id: 'c', name: 'EF56', lon: 151.18, lat: -33.94 },
];
const flightsLayer = (extra: Record<string, unknown> = {}) => ({
  id: 'f', kind: 'points', label: 'Flights', data: flights, name: (f: Flight) => f.name,
  motion: { heading: (f: Flight) => f.hd, speed: (f: Flight) => f.sp, at: (f: Flight) => f.t },
  altitude: (f: Flight) => f.alt, ...extra,
}) as GeoMapLayer;
interface Route { id: string; from: string; to: string; state?: string; pax?: number }
const routes: Route[] = [
  { id: 'r1', from: 'a', to: 'b', state: 'ok', pax: 200 },
  { id: 'r2', from: 'b', to: 'c', state: 'delayed', pax: 50 },
  { id: 'r3', from: 'a', to: 'zz', state: 'down' },
];
const linksLayer = (extra: Record<string, unknown> = {}) => ({
  id: 'r', kind: 'links', label: 'Routes', of: 'f', data: routes, name: (r: Route) => `${r.from} to ${r.to}`, state: (r: Route) => r.state, weight: (r: Route) => r.pax, ...extra,
}) as GeoMapLayer;

describe('links', () => {
  it('joins points by key, routes on great circles, counts states and the links not drawn', () => {
    const [, p] = prepareLayers([flightsLayer({ altitude: undefined }), linksLayer()], toneOf);
    expect(p.rows.map((r) => r.located)).toEqual([true, true, false]);
    expect(p.missing).toBe(1);
    expect(p.summary).toBe('Routes: 2 links; 1 delayed, 1 down, 1 ok; 1 not drawn (an end is not on the map)');
    expect(p.states!.map((s) => [s.state, s.tone, s.dash])).toEqual([['delayed', 'warning', 1], ['down', 'danger', 2], ['ok', 'success', 0]]);
    const f = p.canvas.collection.features[0];
    const c = (f.geometry as { coordinates: [number, number][] }).coordinates;
    // The great circle London → New York bends north of both ends.
    expect(Math.max(...c.map((q) => q[1]))).toBeGreaterThan(51.47);
    expect(p.canvas.raised).toBeUndefined();
    // Weight sets the width (1–6), the heavier wider.
    expect(f.properties._w).toBeGreaterThan(p.canvas.collection.features[1].properties._w!);
    expect(p.canvas.anchors!.r1).toEqual(c[Math.floor(c.length / 2)]);
  });

  it('crosses the antimeridian the short way (no step of 180° or more)', () => {
    const [, p] = prepareLayers([flightsLayer({ altitude: undefined }), linksLayer()], toneOf);
    const c = (p.canvas.collection.features[1].geometry as { coordinates: [number, number][] }).coordinates;
    for (let i = 1; i < c.length; i++) expect(Math.abs(c[i][0] - c[i - 1][0])).toBeLessThan(180);
  });

  it('raises a link with a height or ends in the air, and keeps the ends\' heights', () => {
    const [, p] = prepareLayers([flightsLayer(), linksLayer({ height: 50_000 })], toneOf);
    expect(p.canvas.raised).toBe(true);
    const f = p.canvas.collection.features[0].properties;
    expect([f._a, f._ab, f._ap]).toEqual([11000, 10500, 50_000]);
    const h = linkHeights(5, 100, 300, 1000);
    expect(h[0]).toBe(100);
    expect(h[4]).toBe(300);
    expect(h[2]).toBeCloseTo(1200, 6);
  });

  it('fails closed on links to a layer that is not points on this map', () => {
    expect(() => prepareLayers([linksLayer()], toneOf)).toThrow(LayerError);
    expect(() => prepareLayers([flightsLayer(), linksLayer({ of: 'nope' })], toneOf)).toThrow(/not a points layer/);
  });

  it('gives each state a dash (solid fine, dashed warning, dotted danger), never colour alone', () => {
    expect([linkDashOf('success', true), linkDashOf('warning', true), linkDashOf('danger', true), linkDashOf('neutral', true), linkDashOf(undefined, false)]).toEqual([0, 1, 2, 3, 0]);
    expect(new Set([0, 1, 2, 3].map((i) => JSON.stringify(DASHES[i]))).size).toBe(4);
  });
});

describe('moving and raised points', () => {
  it('lists heading, speed and altitude, and caps the guess at twice the refresh, at most 10 s', () => {
    const p = prepareLayer(flightsLayer({ source: { load: () => [], refreshMs: 2000 }, data: undefined }), toneOf, undefined, { rows: flights });
    expect(p.rows[0].cells).toMatchObject({ heading: 270, speed: 230, altitude: 11000 });
    expect(p.rows[2].cells).toMatchObject({ heading: null, speed: null, altitude: null });
    expect(p.canvas.motion).toEqual({ maxExtrapolateMs: 4000 });
    expect(p.canvas.live).toBe(true);
    expect(p.canvas.raised).toBe(true);
    expect(p.summary).toBe('Flights: 3 tracked');
    const slow = prepareLayer(flightsLayer({ source: { load: () => [], refreshMs: 60_000 }, data: undefined }), toneOf, undefined, { rows: flights });
    expect(slow.canvas.motion!.maxExtrapolateMs).toBe(MAX_EXTRAPOLATE_MS);
    const f = p.canvas.collection.features[0].properties;
    expect([f._hd, f._sp, f._at, f._a]).toEqual([270, 230, 1000, 11000]);
  });

  it('clusters moving points from a copy (the live source stays unclustered), and refuses data with a source', () => {
    const c = prepareLayer(flightsLayer({ cluster: true }), toneOf).canvas;
    expect([c.points, c.cluster]).toEqual(['cluster', true]);
    const s = mapStyle({ tokens: light, basemap: 'none', layers: [c] });
    expect(s.sources['layer-f']).not.toHaveProperty('cluster');
    expect(s.sources['overview-f']).toMatchObject({ cluster: true });
    expect(() => prepareLayer(flightsLayer({ source: { load: () => [] } }), toneOf)).toThrow(/both data and a source/);
    expect(() => prepareLayer(flightsLayer({ data: undefined }), toneOf)).toThrow(/neither data nor a source/);
  });

  it('scales altitude for low flyers', () => {
    const p = prepareLayer(flightsLayer({ altitudeScale: 10 }), toneOf);
    expect(p.canvas.collection.features[0].properties._a).toBe(110_000);
  });
});

describe('tile layers', () => {
  it('need a label and a url; their tiles stay on this origin', () => {
    expect(() => prepareLayer({ id: 't', kind: 'tiles', label: '', url: '/t/{z}/{x}/{y}.png' } as GeoMapLayer)).toThrow(/needs a label/);
    const t = prepareLayer({ id: 't', kind: 'tiles', label: 'Radar', url: '/t/{z}/{x}/{y}.png', minZoom: 3 } as GeoMapLayer);
    expect(t.rows).toEqual([]);
    const style = mapStyle({ tokens: light, basemap: 'none', layers: [t.canvas] });
    const src = style.sources['layer-t'] as { tiles: string[] };
    // The template keeps its braces, absolute on this origin.
    expect(src.tiles[0]).toMatch(/^http:\/\/localhost(:\d+)?\/t\/\{z\}\/\{x\}\/\{y\}\.png$/);
    expect(style.layers.find((l) => l.id === 't-raster')).toMatchObject({ minzoom: 3, paint: { 'raster-opacity': 0.7 } });
    expect(styleUrls(style)).toHaveLength(1);
  });
});

describe('the style, phase 2', () => {
  const pts = prepareLayer(flightsLayer(), toneOf).canvas;
  it('sets the projection: flat, globe, or a globe below zoom 3', () => {
    expect(projectionSpec('flat')).toEqual({ type: 'mercator' });
    expect(projectionSpec('globe')).toEqual({ type: 'globe' });
    const auto = projectionSpec('auto') as { type: unknown[] };
    expect(auto.type).toContain('vertical-perspective');
    expect(auto.type[auto.type.length - 2]).toBe(GLOBE_BELOW_ZOOM);
    expect(mapStyle({ tokens: light, basemap: 'none', layers: [] }).projection).toEqual({ type: 'mercator' });
  });

  it('draws moving points as markers keyed for in-place updates: an arrow by heading, a ring for no signal, dimmed past the cap, raised by altitude', () => {
    const s = mapStyle({ tokens: light, basemap: 'none', layers: [pts] });
    expect(s.sources['layer-f']).toMatchObject({ type: 'geojson', promoteId: '_k' });
    const layer = s.layers.find((l) => l.id === 'f-points')!;
    const layout = layer.layout as Record<string, unknown>;
    expect(JSON.stringify(layout['icon-image'])).toContain(markerName('arrow'));
    expect(JSON.stringify(layout['icon-image'])).toContain(markerName('ring'));
    expect(layout['symbol-height-offset']).toEqual(['coalesce', ['get', '_a'], 0]);
    // The anchor property is accepted by 6.16 but changes nothing without terrain: left out (the offset is the fallback).
    expect(layout['symbol-height-anchor']).toBeUndefined();
    expect((layer.paint as Record<string, unknown>)['icon-opacity']).toEqual(['case', ['==', ['get', '_st'], 1], 0.35, ['coalesce', ['get', '_fa'], 1]]);
    const flat = mapStyle({ tokens: light, basemap: 'none', layers: [prepareLayer(flightsLayer({ altitude: undefined }), toneOf).canvas] });
    expect((flat.layers.find((l) => l.id === 'f-points')!.layout as Record<string, unknown>)['symbol-height-offset']).toBeUndefined();
  });

  it('draws flat links as one layer per dash, and raised ones in no style layer (the raised layer draws them)', () => {
    const [, flat] = prepareLayers([flightsLayer({ altitude: undefined }), linksLayer()], toneOf);
    const s = mapStyle({ tokens: light, basemap: 'none', layers: [flat.canvas] });
    expect(s.layers.filter((l) => l.id.startsWith('r-links-')).map((l) => (l.paint as Record<string, unknown>)['line-dasharray'] ?? null)).toEqual(DASHES.map((d) => (d ? [...d] : null)));
    const [, raised] = prepareLayers([flightsLayer(), linksLayer()], toneOf);
    const r = mapStyle({ tokens: light, basemap: 'none', layers: [raised.canvas] });
    expect(r.layers.filter((l) => l.id.startsWith('r-'))).toEqual([]);
    expect(r.sources['layer-r']).toBeTruthy();
  });

  it('applies a layer\'s zoom range to every engine layer it makes', () => {
    const c = prepareLayer(flightsLayer({ minZoom: 4, maxZoom: 12, trail: { last: 5 }, altitude: undefined }), toneOf).canvas;
    const s = mapStyle({ tokens: light, basemap: 'none', layers: [c], selected: { layer: 'f', key: 'p1' }, follow: { layer: 'f', key: 'p2' } });
    const mine = s.layers.filter((l) => l.id.startsWith('f-'));
    // A moving point's halo goes under its marker, so the heading arrow is never covered.
    expect(mine.map((l) => l.id)).toEqual(['f-trail', 'f-density', 'f-clusters', 'f-singles', 'f-points', 'f-selected', 'f-focus']);
    for (const l of mine) expect([l.minzoom, l.maxzoom]).toEqual([4, 12]);
  });

  it('rings a chosen moving point with a thin halo clear of its arrow, and takes the chosen and followed out of the bubbles', () => {
    const c = prepareLayer(flightsLayer({ points: 'auto', altitude: undefined }), toneOf).canvas;
    const s = mapStyle({ tokens: light, basemap: 'none', layers: [c], selected: { layer: 'f', key: 'a' }, follow: { layer: 'f', key: 'b' }, modes: { f: 'cluster' } });
    const sel = s.layers.find((l) => l.id === 'f-selected')!;
    expect((sel.layout as Record<string, unknown>)['icon-image']).toBe(markerName('halo'));
    const ov = s.sources['overview-f'] as { data: { features: { properties: { _k: string } }[] } };
    const keys = ov.data.features.map((f) => f.properties._k);
    expect(keys).not.toContain('a');
    expect(keys).not.toContain('b');
    expect(keys.length).toBe(c.collection.features.length - 2);
    // The focus layer (the chosen and followed, full strength) is on top in every drawing, from the unclustered source.
    const focus = s.layers.find((l) => l.id === 'f-focus')!;
    expect(focus.source).toBe('layer-f');
    expect(s.layers.indexOf(focus)).toBe(s.layers.length - 1);
  });

  it('lands Find and Follow at the basemap\'s own detail, keeping a closer zoom the person chose', () => {
    expect(landingZoom(2, 6, 5)).toBe(5);
    expect(landingZoom(5.5, 6, 5)).toBe(5.5);
    expect(landingZoom(9, 6, 5)).toBe(9);
    expect(landingZoom(2, 6, Infinity)).toBe(6);
    expect(landingZoom(2, 6, 5, 8)).toBe(8);
    expect(detailZoom({ pmtiles: '/w.pmtiles', maxZoom: 5 })).toBe(5);
    expect(detailZoom('none')).toBe(Infinity);
  });

  it('quiets the basemap borders in dark', () => {
    expect([isDark(light), isDark(dark)]).toEqual([false, true]);
    const bm = { pmtiles: '/world.pmtiles' } as const;
    const op = (t: MapTokens, id: string) => (mapStyle({ tokens: t, basemap: bm, layers: [] }).layers.find((l) => l.id === id)?.paint as Record<string, unknown> | undefined)?.['line-opacity'];
    const ids = mapStyle({ tokens: dark, basemap: bm, layers: [] }).layers.filter((l) => l.type === 'line').map((l) => l.id);
    expect(ids.length).toBeGreaterThan(0);
    for (const id of ids) expect(Number(op(dark, id) ?? 1)).toBeLessThan(Number(op(light, id) ?? 1) + 1e-9);
    expect(ids.some((id) => Number(op(dark, id) ?? 1) < 1)).toBe(true);
  });

  it('makes markers as distance fields: solid inside, clear far outside, the arrow pointing north', () => {
    for (const k of ['dot', 'arrow', 'ring', 'halo'] as const) {
      const { data, width } = markerPixels(k);
      expect(width).toBe(MARKER_SIZE);
      expect(data[3]).toBe(0);
    }
    const a = markerPixels('arrow');
    const alpha = (x: number, y: number) => a.data[(y * MARKER_SIZE + x) * 4 + 3];
    const c = MARKER_SIZE / 2;
    // The tip (north) is inked; the same distance south is the notch, fainter.
    expect(alpha(c, c - 7)).toBeGreaterThan(alpha(c, c + 4));
    // The halo is a thin ring past the arrow's tip: inked at its radius, clear where the arrow is.
    const h = markerPixels('halo');
    const ha = (x: number, y: number) => h.data[(y * MARKER_SIZE + x) * 4 + 3];
    expect(ha(c, c - HALO_RADIUS)).toBeGreaterThan(150);
    expect(ha(c, c - 4)).toBe(0);
  });
});

const fix = (key: string, lon: number, lat: number, extra: Partial<DrawnProps> = {}): GeoJsonFeature<DrawnProps> => ({
  type: 'Feature', properties: { _k: key, _n: key, ...extra }, geometry: { type: 'Point', coordinates: [lon, lat] },
});

describe('motion', () => {
  it('carries a point on along its heading up to the cap, then holds it and marks it stale', () => {
    const f = { p: [0, 0] as [number, number], hd: 90, sp: 100, t: 0 };
    const at4 = positionAt(f, 4000, 5000, false);
    const at9 = positionAt(f, 9000, 5000, false);
    const at5 = positionAt(f, 5000, 5000, false);
    expect(at4.p[0]).toBeGreaterThan(0);
    expect(at4.stale).toBe(false);
    expect(at9.p).toEqual(at5.p);
    expect(at9.stale).toBe(true);
    // Fix to fix: no guess at all.
    expect(positionAt(f, 4000, 5000, true).p).toEqual([0, 0]);
  });

  it('eases to a new fix from where the point is drawn, never overshooting, and jumps under reduced motion', () => {
    const m = new MotionLayer(10_000);
    m.ingest([fix('a', 0, 0, { _at: 0 })], 0, false);
    m.frame(0, false);
    m.ingest([fix('a', 1, 0, { _at: 100 })], 100, false);
    const xs: number[] = [];
    for (let t = 100; t <= 100 + EASE_MS + 50; t += 50) { m.frame(t, false); xs.push(m.get('a')!.p[0]); }
    for (let i = 1; i < xs.length; i++) expect(xs[i]).toBeGreaterThanOrEqual(xs[i - 1]);
    expect(Math.max(...xs)).toBeLessThanOrEqual(1 + 1e-9);
    expect(xs[0]).toBeLessThan(0.05);
    expect(xs.at(-1)).toBe(1);

    const still = new MotionLayer(10_000);
    still.ingest([fix('a', 0, 0)], 0, true);
    still.frame(0, true);
    still.ingest([fix('a', 1, 0)], 100, true);
    still.frame(100, true);
    expect(still.get('a')!.p).toEqual([1, 0]);
  });

  it('reports only what changed, flags stale once, and drops points that left', () => {
    const m = new MotionLayer(1000);
    m.ingest([fix('a', 0, 0, { _at: 0 }), fix('b', 5, 5, { _at: 0 })], 0, true);
    expect(m.frame(10, true)).toEqual([]);
    const ups = m.frame(1500, true);
    expect(ups.map((u) => [u.key, u.stale, u.staleChanged])).toEqual([['a', true, true], ['b', true, true]]);
    expect(m.frame(1600, true)).toEqual([]);
    m.ingest([fix('a', 0, 0, { _at: 0 })], 1700, true);
    expect([...m.keys()]).toEqual(['a']);
    expect(m.features()[0]).toMatchObject({ id: 'a', properties: { _st: 1 } });
  });

  it('a fix from the future is taken as now', () => {
    const m = new MotionLayer(1000);
    m.ingest([fix('a', 0, 0, { _at: 99_999, _hd: 0, _sp: 100 })], 0, false);
    expect(m.frame(500, false)[0].stale).toBe(false);
  });

  it('steps the redraw rate down when frames cost too much, and back up after ten cheap seconds', () => {
    const g = new RateGovernor();
    let t = 1;
    const run = (cost: number, ms: number) => { const end = t + ms; for (; t < end; t += 33) g.sample(cost, t); return g.rate; };
    expect(run(1, 1100)).toBe(30);
    expect(run(FRAME_BUDGET_MS * 2, 1100)).toBe(10);
    expect(run(FRAME_BUDGET_MS * 2, 1100)).toBe(0);
    expect(run(FRAME_BUDGET_MS * 2, 1100)).toBe(0);
    expect(run(0.1, 5000)).toBe(0);
    expect(run(0.1, 7000)).toBe(10);
  });
});
