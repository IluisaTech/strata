/**
 * The map's pure model: class breaks and their words, a layer's table rows
 * and canvas features, places with no coordinates, the generated
 * description, a layer with no `name` failing closed, and the origin rule.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  anchorOf, byName, classify, classLabel, classOf, describeMap, graduatedRadius, isSameOrigin, LayerError, layersBounds, prepareLayer,
  type GeoMapLayer,
} from './model';

const FIX = join(__dirname, 'fixtures');
const regions = JSON.parse(readFileSync(join(FIX, 'regions.geojson'), 'utf8'));
const sites = JSON.parse(readFileSync(join(FIX, 'sites.json'), 'utf8'));

describe('classify', () => {
  it('makes quantile breaks with no empty class', () => {
    const c = classify([3, 18, 7, 42, 0, 11, 25, 5], 'quantile', 4);
    expect(c.count).toBe(4);
    const counts = [0, 0, 0, 0];
    for (const v of [3, 18, 7, 42, 0, 11, 25, 5]) counts[classOf(v, c)]++;
    expect(counts.every((n) => n > 0)).toBe(true);
  });

  it('drops duplicate breaks rather than leave a class empty', () => {
    const c = classify([1, 1, 1, 1, 1, 9], 'quantile', 5);
    expect(new Set(c.breaks).size).toBe(c.breaks.length);
    expect(c.count).toBeLessThan(5);
  });

  it('makes equal breaks, explicit breaks, and caps the classes at six', () => {
    expect(classify([0, 100], 'equal', 4).breaks).toEqual([25, 50, 75]);
    expect(classify([0, 100], [50, 10]).breaks).toEqual([10, 50]);
    expect(classify([0, 100], 'equal', 12).count).toBe(6);
    expect(classify([0, 100], 'equal', 1).count).toBe(2);
  });

  it('puts missing values in no class and says so', () => {
    const c = classify([0, 10, 20], 'equal', 2);
    expect(classOf(null, c)).toBe(-1);
    expect(classOf(Number.NaN, c)).toBe(-1);
    expect(classLabel(-1, c)).toBe('No data');
    expect(classLabel(0, c)).toBe('0 to under 10');
    expect(classLabel(1, c)).toBe('10 or more');
    expect(classLabel(0, classify([4, 4], 'quantile', 3))).toBe('4 to 4');
  });
});

describe('prepareLayer', () => {
  const points: GeoMapLayer = { id: 'sites', kind: 'points', label: 'Sites', data: sites, name: (s: { name: string }) => s.name, size: (s: { weight: number }) => s.weight };

  it('lists every place and draws only the located ones', () => {
    const p = prepareLayer(points, (s) => (s === 'healthy' ? 'success' : undefined));
    expect(p.rows).toHaveLength(14);
    expect(p.unplaced.map((r) => r.key)).toEqual(['s13', 's14']);
    expect(p.canvas.collection.features).toHaveLength(12);
    expect(p.summary).toBe('Sites: 14 places; 1 not reporting; 2 without a location, listed');
    const first = p.canvas.collection.features[0].properties;
    expect(first._t).toBe('success');
    expect(first._r).toBeGreaterThanOrEqual(4);
    expect(Math.max(...p.canvas.collection.features.map((f) => f.properties._r!))).toBeCloseTo(16);
  });

  it('classes areas, keeps their keys, names the highest and anchors each button', () => {
    const layer: GeoMapLayer = { id: 'r', kind: 'choropleth', label: 'Open', data: regions, value: (f: { properties: { open: number } }) => f.properties.open, name: (f: { properties: { region: string } }) => f.properties.region };
    const p = prepareLayer(layer);
    expect(p.rows.map((r) => r.key)).toEqual(['1', '2', '3', '4', '5', '6', '7', '8']);
    expect(p.summary).toBe('Open: 8 areas in 5 classes; highest Dunmere');
    expect(Object.keys(p.canvas.anchors!)).toHaveLength(8);
    expect(p.canvas.collection.features.every((f) => (f.properties._c ?? -1) >= 0)).toBe(true);
    expect(describeMap([p])).toBe('Open: 8 areas in 5 classes; highest Dunmere.');
    expect(layersBounds([p.canvas])).toEqual([[-100, 36], [-90, 42]]);
  });

  it('fails closed on a layer whose features would have no name', () => {
    expect(() => prepareLayer({ id: 'x', kind: 'points', label: 'X', data: sites } as unknown as GeoMapLayer)).toThrow(LayerError);
    expect(() => prepareLayer({ kind: 'points', label: 'X', data: [], name: String } as unknown as GeoMapLayer)).toThrow(LayerError);
    expect(() => prepareLayer({ id: 'x', kind: 'hexbin', label: 'X', data: [], name: String } as unknown as GeoMapLayer)).toThrow(LayerError);
  });

  it('sizes graduated points by area, and clamps', () => {
    expect(graduatedRadius(0, 10)).toBe(4);
    expect(graduatedRadius(10, 10)).toBe(16);
    expect(graduatedRadius(2.5, 10)).toBe(10);
    expect(graduatedRadius(99, 10)).toBe(16);
  });

  it('anchors a multipolygon on its largest part', () => {
    const big = [[[0, 0], [10, 0], [10, 10], [0, 10], [0, 0]]];
    const small = [[[20, 20], [21, 20], [21, 21], [20, 21], [20, 20]]];
    expect(anchorOf({ type: 'MultiPolygon', coordinates: [small, big] })).toEqual([5, 5]);
  });
});

describe('byName', () => {
  it('orders names with numbers as numbers', () => {
    expect(['Site 10', 'Site 2', 'site 1'].sort(byName)).toEqual(['site 1', 'Site 2', 'Site 10']);
  });
});

describe('isSameOrigin', () => {
  const base = 'https://console.example.org/app/';
  it('allows relative, same-origin, data and blob URLs', () => {
    expect(isSameOrigin('/files/basemap.pmtiles', base)).toBe(true);
    expect(isSameOrigin('basemap.pmtiles', base)).toBe(true);
    expect(isSameOrigin('https://console.example.org/x', base)).toBe(true);
    expect(isSameOrigin('data:application/json,{}', base)).toBe(true);
    expect(isSameOrigin('blob:https://console.example.org/1', base)).toBe(true);
  });
  it('refuses other hosts, ports, schemes and protocol-relative URLs', () => {
    expect(isSameOrigin('https://tiles.example.com/a.pmtiles', base)).toBe(false);
    expect(isSameOrigin('https://console.example.org:8443/a', base)).toBe(false);
    expect(isSameOrigin('http://console.example.org/a', base)).toBe(false);
    expect(isSameOrigin('//cdn.example.com/w.js', base)).toBe(false);
  });
});

const routes = JSON.parse(readFileSync(join(FIX, 'routes.geojson'), 'utf8'));
const events = JSON.parse(readFileSync(join(FIX, 'events.json'), 'utf8')) as { id: string; name: string; lon: number; lat: number; weight: number; month: number }[];

describe('slice 2 layers', () => {
  const linesLayer = {
    id: 'l', kind: 'lines', label: 'Routes', data: routes,
    category: (f: { properties: { category: string } }) => f.properties.category,
    value: (f: { properties: { capacity: number } }) => f.properties.capacity,
    name: (f: { properties: { name: string } }) => f.properties.name,
  } as GeoMapLayer;

  it('lines: categories in name order with a dash index, widths by value, length in the table, a midpoint anchor', () => {
    const p = prepareLayer(linesLayer);
    expect(p.canvas.categories).toEqual(['Live', 'Planned', 'Retired']);
    expect(p.categoryCounts).toEqual([4, 3, 2]);
    expect(p.rows).toHaveLength(9);
    const ws = p.canvas.collection.features.map((f) => f.properties._w!);
    expect(Math.min(...ws)).toBeGreaterThanOrEqual(1.5);
    expect(Math.max(...ws)).toBeCloseTo(6);
    expect(p.rows.every((r) => typeof r.cells.length === 'number' && (r.cells.length as number) > 100)).toBe(true);
    expect(Object.keys(p.canvas.anchors!)).toHaveLength(9);
    expect(p.summary).toMatch(/^Routes: 9 lines; 4 live, 3 planned, 2 retired; longest /);
  });

  it('lines: more categories than dashes fails closed', () => {
    const many = { ...routes, features: routes.features.map((f: { properties: object }, i: number) => ({ ...f, properties: { ...f.properties, category: `C${i}` } })) };
    expect(() => prepareLayer({ ...linesLayer, data: many } as GeoMapLayer)).toThrow(LayerError);
  });

  it('heatmap: weights normalised to 0–1, every row listed, the densest place named', () => {
    const p = prepareLayer({ id: 'h', kind: 'heatmap', label: 'Events', data: events, weight: (e: { weight: number }) => e.weight, name: (e: { name: string }) => e.name } as GeoMapLayer);
    expect(p.rows).toHaveLength(120);
    const ws = p.canvas.collection.features.map((f) => f.properties._w!);
    expect(Math.max(...ws)).toBe(1);
    expect(Math.min(...ws)).toBeGreaterThan(0);
    expect(p.summary).toMatch(/^Events: 120 points; densest around Event \d+$/);
  });

  it('extrusion: height follows the value, the highest at maxHeight, no data flat', () => {
    const p = prepareLayer({ id: 'x', kind: 'extrusion', label: 'Open', data: regions, maxHeight: 5000, value: (f: { properties: { open: number } }) => (f.properties.open === 0 ? null : f.properties.open), name: (f: { properties: { region: string } }) => f.properties.region } as GeoMapLayer);
    const h = Object.fromEntries(p.canvas.collection.features.map((f) => [f.properties._n, f.properties._h]));
    expect(h.Dunmere).toBe(5000);
    expect(h.Ashford).toBeCloseTo((3 / 42) * 5000);
    expect(h.Elmstead).toBe(0);
    expect(p.summary).toContain('height by value');
  });

  it('points: a point with no signal is hollow and counted', () => {
    const p = prepareLayer({ id: 's', kind: 'points', label: 'Sites', data: sites, name: (s: { name: string }) => s.name } as GeoMapLayer, () => 'neutral');
    expect(p.hollow).toBe(1);
    const open = p.canvas.collection.features.filter((f) => f.properties._o === 1).map((f) => f.properties._n);
    expect(open).toEqual([expect.stringMatching(/^Site 5: not reporting/)]);
  });
});

describe('time', () => {
  const heat = { id: 'h', kind: 'heatmap', label: 'Events', data: events, at: (e: { month: number }) => e.month, name: (e: { name: string }) => e.name } as GeoMapLayer;
  it('shows the rows of a step, or every step up to it', () => {
    expect(prepareLayer(heat, undefined, { step: 2, count: 6 }).rows).toHaveLength(20);
    expect(prepareLayer(heat, undefined, { step: 2, count: 6, mode: 'upTo' }).rows).toHaveLength(60);
    expect(prepareLayer(heat).rows).toHaveLength(120);
  });
  it('lines open at their step, and a category keeps its dash at every step', () => {
    const l = { id: 'l', kind: 'lines', label: 'Routes', data: routes, at: (f: { properties: { opened: number } }) => f.properties.opened, category: (f: { properties: { category: string } }) => f.properties.category, name: (f: { properties: { name: string } }) => f.properties.name } as GeoMapLayer;
    const may = prepareLayer(l, undefined, { step: 0, count: 6, mode: 'upTo' });
    const oct = prepareLayer(l, undefined, { step: 5, count: 6, mode: 'upTo' });
    expect(may.rows).toHaveLength(3);
    expect(oct.rows).toHaveLength(9);
    expect(may.canvas.categories).toEqual(oct.canvas.categories);
    const dashOf = (p: typeof may) => Object.fromEntries(p.canvas.collection.features.map((f) => [f.properties._k, f.properties._d]));
    const a = dashOf(may); const b = dashOf(oct);
    for (const k of Object.keys(a)) expect(a[k]).toBe(b[k]);
    expect(may.categoryCounts).toEqual([2, 0, 1]);
    expect(may.summary).toMatch(/; 2 live, 1 retired; /);
  });
  it('areas keep the same classes at every step, made over all of them', () => {
    const c = { id: 'r', kind: 'choropleth', label: 'Open', data: regions, value: (f: { properties: { monthly: number[] } }, s = 5) => f.properties.monthly[s], name: (f: { properties: { region: string } }) => f.properties.region } as GeoMapLayer;
    const at = [0, 3, 5].map((step) => prepareLayer(c, undefined, { step, count: 6 }));
    expect(new Set(at.map((p) => JSON.stringify(p.classes!.breaks))).size).toBe(1);
    const all = classify(regions.features.flatMap((f: { properties: { monthly: number[] } }) => f.properties.monthly));
    expect(at[0].classes!.breaks).toEqual(all.breaks);
    expect(at[0].rows.map((r) => r.cells.value)).toEqual(regions.features.map((f: { properties: { monthly: number[] } }) => f.properties.monthly[0]));
  });
});
