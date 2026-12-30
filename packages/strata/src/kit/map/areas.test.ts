/**
 * Areas by id (`kind: 'areas'`): the join, the counts both ways, the classes
 * on the feature state, the style (a pattern layer per class, "No data" with
 * its own), outlines only, zoom levels, time, and the arrow-key walk.
 */
import { describe, expect, it } from 'vitest';
import {
  LayerError, PATTERNS, NO_DATA_PATTERN, areaShapes, layersBounds, prepareLayer, prepareLayers,
  type GeoJsonCollection, type GeoMapAreaEntry, type GeoMapAreasLayer, type LonLat,
} from './model';
import { AREA_CLASS, inked, mapStyle, parsePatternName, patternName, type MapTokens } from './style';
import { structureKey, walkDirOf, walkTo } from './camera';
import { rowFacts } from './facts';
import { positionText } from './MapMenu';

const T: MapTokens = {
  canvas: '#ffffff', surface: '#fafafa', sunken: '#f0f0f0', edge: '#e0e0e0', edgeStrong: '#a0a0a0', ink: '#111111', inkMuted: '#666666',
  series: ['#3366cc', '#dd8844', '#8844cc', '#cc4488', '#44aacc', '#aa8833', '#7788aa', '#cc6666'], tones: {}, selected: '#111111',
};

const square = (x: number, y: number): GeoJsonCollection['features'][number]['geometry'] => ({ type: 'Polygon', coordinates: [[[x, y], [x + 1, y], [x + 1, y + 1], [x, y + 1], [x, y]]] });
const shapes: GeoJsonCollection<{ GEOID: string; NAME: string }> = {
  type: 'FeatureCollection',
  features: [
    { type: 'Feature', properties: { GEOID: '01001', NAME: 'Autauga' }, geometry: square(0, 0) },
    { type: 'Feature', properties: { GEOID: '01003', NAME: 'Baldwin' }, geometry: square(1, 0) },
    { type: 'Feature', properties: { GEOID: '01005', NAME: 'Barbour' }, geometry: square(2, 0) },
    { type: 'Feature', properties: { GEOID: '01007', NAME: 'Bibb' }, geometry: square(3, 0) },
  ],
};
interface Row { fips: string; v: number | null; monthly?: number[] }
const geo = { geojson: shapes, id: (f: (typeof shapes)['features'][number]) => f.properties.GEOID, name: (f: (typeof shapes)['features'][number]) => `${f.properties.NAME} County` };
const layer = (rows: Row[], extra: Partial<GeoMapAreasLayer<Row, { GEOID: string; NAME: string }>> = {}): GeoMapAreasLayer<Row, { GEOID: string; NAME: string }> => ({
  kind: 'areas', id: 'counties', label: 'Counties', shapes: geo, data: rows, rowId: (r) => r.fips, value: (r) => r.v, classes: 3, ...extra,
});

/** A county-scale index: 3,143 tiled shapes on a grid. */
const COUNTY_INDEX: GeoMapAreaEntry[] = Array.from({ length: 3143 }, (_, i) => ({ id: String(1000 + i).padStart(5, '0'), name: `County ${i + 1}`, at: [-125 + (i % 60), 25 + Math.floor(i / 60) * 0.4] as LonLat }));
const tiled = (rows: Row[], extra: Partial<GeoMapAreasLayer<Row>> = {}): GeoMapAreasLayer<Row> => ({
  kind: 'areas', id: 'counties', label: 'Counties', data: rows, rowId: (r) => r.fips, value: (r) => r.v, classes: 5,
  shapes: { pmtiles: '/us-areas.pmtiles', sourceLayer: 'counties', idProperty: 'GEOID', index: COUNTY_INDEX }, ...extra,
});

describe('areas: the join by id', () => {
  const rows: Row[] = [{ fips: '01001', v: 10 }, { fips: '01003', v: 40 }, { fips: '01007', v: null }, { fips: '99999', v: 5 }, { fips: '', v: 3 }];
  const p = prepareLayer(layer(rows));

  it('joins rows to shapes on the id; a shape with no row (or a null value) is "No data"', () => {
    expect(p.canvas.areas!.state).toEqual({ '01001': 0, '01003': 1, '01005': -1, '01007': -1 });
    expect(p.noData).toBe(2);
    expect(p.rows.map((r) => [r.key, r.name, r.cells.value])).toEqual([
      ['01001', 'Autauga County', 10], ['01003', 'Baldwin County', 40], ['01005', 'Barbour County', null], ['01007', 'Bibb County', null],
    ]);
    expect(p.rows[2].classLabel).toBe('No data');
  });

  it('counts the rows that match no shape and says so, naming the first ids', () => {
    expect(p.unmatched).toEqual({ count: 2, ids: ['99999'] });
    expect(p.summary).toContain('2 rows match no area (99999, …)');
    expect(p.summary).toContain('2 with no data');
  });

  it('joins on ids, not names: a row carrying a name does not join', () => {
    const byName = prepareLayer(layer([{ fips: 'Autauga County', v: 1 }]));
    expect(byName.unmatched?.count).toBe(1);
    expect(byName.canvas.areas!.state['01001']).toBe(-1);
  });

  it('fails closed: duplicate ids, rows without rowId, shapes without names or ids, tiles without an index or a .pmtiles URL', () => {
    expect(() => prepareLayer(layer([{ fips: '01001', v: 1 }, { fips: '01001', v: 2 }]))).toThrow(LayerError);
    expect(() => prepareLayer(layer([{ fips: '01001', v: 1 }], { rowId: undefined }))).toThrow(/no rowId/);
    const dup = { ...shapes, features: [...shapes.features, shapes.features[0]] };
    expect(() => prepareLayer(layer([], { shapes: { ...geo, geojson: dup } }))).toThrow(/two shapes have the id "01001"/);
    expect(() => prepareLayer(layer([], { shapes: { ...geo, geojson: { ...shapes }, name: () => '' } }))).toThrow(/no name/);
    expect(() => prepareLayer(tiled([], { shapes: { pmtiles: '/us.pmtiles', sourceLayer: 'counties', idProperty: 'GEOID', index: undefined as never } }))).toThrow(/no index/);
    expect(() => prepareLayer(tiled([], { shapes: { pmtiles: '/us/{z}/{x}/{y}.pbf', sourceLayer: 'counties', idProperty: 'GEOID', index: COUNTY_INDEX } }))).toThrow(/\.pmtiles/);
  });

  it('the card says the value and its class, or "no data"', () => {
    expect(rowFacts(p, p.rows[1])).toBe('Value 40, class 40 or more');
    expect(rowFacts(p, p.rows[2])).toBe('No data');
  });
});

describe('areas: values ride on the feature state', () => {
  it('a new value keeps the same collection and the same structure key (no new style, no geometry sent again)', () => {
    const a = prepareLayer(layer([{ fips: '01001', v: 1 }, { fips: '01003', v: 2 }, { fips: '01005', v: 4 }]));
    const b = prepareLayer(layer([{ fips: '01001', v: 9 }, { fips: '01003', v: 2 }, { fips: '01005', v: 4 }]));
    expect(b.canvas.classCount).toBe(a.canvas.classCount);
    expect(b.canvas.collection).toBe(a.canvas.collection);
    expect(structureKey(b.canvas)).toBe(structureKey(a.canvas));
    expect(b.canvas.areas!.state).not.toEqual(a.canvas.areas!.state);
  });

  it('new shapes are a new structure', () => {
    const a = prepareLayer(layer([]));
    const b = prepareLayer(layer([], { shapes: { ...geo, geojson: { ...shapes, features: shapes.features.slice(0, 2) } } }));
    expect(structureKey(b.canvas)).not.toBe(structureKey(a.canvas));
  });

  it('the drawn shapes carry only the key and the name: the class is never a property', () => {
    const p = prepareLayer(layer([{ fips: '01001', v: 1 }]));
    expect(p.canvas.collection.features[0].properties).toEqual({ _k: '01001', _n: 'Autauga County' });
  });

  it('the shapes book is kept per shapes object', () => {
    expect(areaShapes(layer([]))).toBe(areaShapes(layer([])));
  });

  it('bounds come from the shapes once, and from the index for tiles', () => {
    expect(layersBounds([prepareLayer(layer([])).canvas])).toEqual([[0, 0], [4, 1]]);
    const b = layersBounds([prepareLayer(tiled([])).canvas])!;
    expect(b[0]).toEqual([-125, 25]);
  });
});

describe('areas: the style', () => {
  it('GeoJSON shapes: one source with promoteId _k; the fill colour reads the feature state', () => {
    const p = prepareLayer(layer([{ fips: '01001', v: 1 }, { fips: '01003', v: 5 }, { fips: '01005', v: 9 }]));
    const s = mapStyle({ tokens: T, basemap: 'none', layers: [p.canvas] });
    expect(s.sources['layer-counties']).toMatchObject({ type: 'geojson', promoteId: '_k' });
    const fill = s.layers.find((l) => l.id === 'counties-fill')!;
    expect(JSON.stringify(fill.paint)).toContain(JSON.stringify(AREA_CLASS));
    expect(JSON.stringify(s)).not.toContain('["get","_c"]');
  });

  it('tiles: a vector source over pmtiles with the id property promoted for its source layer', () => {
    const p = prepareLayer(tiled([{ fips: '01000', v: 1 }]));
    const s = mapStyle({ tokens: T, basemap: 'none', layers: [p.canvas] });
    expect(s.sources['layer-counties']).toMatchObject({ type: 'vector', promoteId: { counties: 'GEOID' } });
    expect(String(s.sources['layer-counties'].url)).toMatch(/^pmtiles:\/\/.*\/us-areas\.pmtiles$/);
    for (const l of s.layers.filter((x) => x.id.startsWith('counties-'))) expect(l['source-layer']).toBe('counties');
  });

  it('a pattern layer per class (not the plain lowest), shown only where the state is that class; "No data" has its own', () => {
    const p = prepareLayer(tiled(COUNTY_INDEX.map((e, i) => ({ fips: e.id, v: i % 7 === 0 ? null : i }))));
    expect(p.classes!.count).toBe(5);
    const s = mapStyle({ tokens: T, basemap: 'none', layers: [p.canvas] });
    const pats = s.layers.filter((l) => /^counties-pattern-\d$/.test(l.id));
    expect(pats.map((l) => l.id)).toEqual(['counties-pattern-1', 'counties-pattern-2', 'counties-pattern-3', 'counties-pattern-4']);
    pats.forEach((l, j) => {
      const paint = l.paint as Record<string, unknown>;
      expect(parsePatternName(paint['fill-pattern'] as string)!.kind).toBe(PATTERNS[j + 1]);
      expect(paint['fill-opacity']).toEqual(['case', ['==', AREA_CLASS, j + 1], 1, 0]);
    });
    const none = s.layers.find((l) => l.id === 'counties-pattern-none')!;
    expect(parsePatternName((none.paint as Record<string, string>)['fill-pattern'])!.kind).toBe(NO_DATA_PATTERN);
    // County scale: every class holds areas, and no data is its own count.
    expect(p.classCounts!.every((n) => n > 0)).toBe(true);
    expect(p.noData).toBe(Math.ceil(3143 / 7));
    expect(p.classCounts!.reduce((a, b) => a + b, 0) + p.noData!).toBe(3143);
  });

  it('the no-data pattern differs from every class pattern', () => {
    const cells = (k: Parameters<typeof inked>[0]) => Array.from({ length: 64 }, (_, i) => inked(k, i % 8, Math.floor(i / 8))).join('');
    const nd = cells(NO_DATA_PATTERN);
    expect(nd).toContain('true');
    for (const k of PATTERNS) expect(cells(k)).not.toBe(nd);
    expect(parsePatternName(patternName(NO_DATA_PATTERN, '#666666'))).toEqual({ kind: 'no-data', ink: '#666666' });
  });

  it('outlines only (no value): borders and an unseen fill for the pointer, no classes, no patterns', () => {
    const p = prepareLayer(layer([], { value: undefined }));
    expect(p.classes).toBeUndefined();
    expect(p.summary).toBe('Counties: 4 areas, outlines');
    const s = mapStyle({ tokens: T, basemap: 'none', layers: [p.canvas] });
    const ids = s.layers.filter((l) => l.id.startsWith('counties-')).map((l) => l.id);
    expect(ids).toEqual(['counties-fill', 'counties-line', 'counties-hover', 'counties-selected']);
    expect((s.layers.find((l) => l.id === 'counties-fill')!.paint as Record<string, unknown>)['fill-opacity']).toBe(0);
  });

  it('zoom levels: states below zoom 4, counties from 4, every engine layer of each carries its range; the outline layer drawn last is on top', () => {
    const states = prepareLayer(layer([{ fips: '01001', v: 1 }], { id: 'states', label: 'States', maxZoom: 4 }));
    const counties = prepareLayer(tiled([{ fips: '01000', v: 1 }], { minZoom: 4 }));
    const borders = prepareLayer(layer([], { id: 'borders', label: 'State borders', value: undefined }));
    const s = mapStyle({ tokens: T, basemap: 'none', layers: [states.canvas, counties.canvas, borders.canvas] });
    for (const l of s.layers.filter((x) => x.id.startsWith('states-'))) expect(l.maxzoom).toBe(4);
    for (const l of s.layers.filter((x) => x.id.startsWith('counties-'))) expect(l.minzoom).toBe(4);
    const order = s.layers.map((l) => l.id);
    expect(order.indexOf('borders-line')).toBeGreaterThan(order.indexOf('counties-fill'));
  });

  it('hover and the chosen area: borders by feature state and by id', () => {
    const p = prepareLayer(tiled([]));
    const s = mapStyle({ tokens: T, basemap: 'none', layers: [p.canvas], selected: { layer: 'counties', key: '01005' } });
    const hover = s.layers.find((l) => l.id === 'counties-hover')!;
    expect(JSON.stringify(hover.paint)).toContain('"feature-state","hover"');
    expect(s.layers.find((l) => l.id === 'counties-selected')!.filter).toEqual(['==', ['to-string', ['get', 'GEOID']], '01005']);
  });
});

describe('areas: time', () => {
  const rows: Row[] = [{ fips: '01001', v: 0, monthly: [1, 2, 3] }, { fips: '01003', v: 0, monthly: [10, 20, 30] }, { fips: '01005', v: 0, monthly: [5, 50, 500] }];
  const at = (step: number) => prepareLayers([layer(rows, { value: (r, s) => r.monthly![s ?? 0] })], undefined, { step, count: 3 })[0];

  it('value(row, step) follows the step; the classes are made over every step, so a class means the same at each', () => {
    const a = at(0); const c = at(2);
    expect(a.classes).toEqual(c.classes);
    expect(a.rows[2].cells.value).toBe(5);
    expect(c.rows[2].cells.value).toBe(500);
    expect(a.canvas.areas!.state['01005']).toBeLessThan(c.canvas.areas!.state['01005']);
    expect(structureKey(a.canvas)).toBe(structureKey(c.canvas));
  });
});

describe('areas: Find and the keyboard', () => {
  it('every area is a row Find reaches by its name or its index words, with or without data', () => {
    const idx: GeoMapAreaEntry[] = [{ id: '17031', name: 'Cook County, IL', at: [-87.8, 41.8], search: 'Illinois IL' }];
    const p = prepareLayer({ kind: 'areas', id: 'c', label: 'Counties', shapes: { pmtiles: '/a.pmtiles', sourceLayer: 'counties', idProperty: 'GEOID', index: idx } });
    expect(p.rows[0]).toMatchObject({ key: '17031', name: 'Cook County, IL', located: true, search: 'illinois il' });
    expect(p.canvas.anchors!['17031']).toEqual([-87.8, 41.8]);
  });

  it('the arrow keys walk to the nearest button that way; none that way stays put', () => {
    const grid = [{ x: 100, y: 100 }, { x: 200, y: 100 }, { x: 300, y: 110 }, { x: 100, y: 200 }, { x: 210, y: 190 }];
    expect(walkTo({ x: 100, y: 100 }, grid.slice(1), 'right')).toBe(0);
    expect(walkTo({ x: 200, y: 100 }, grid, 'down')).toBe(4);
    expect(walkTo({ x: 100, y: 100 }, grid.slice(1), 'left')).toBe(-1);
    expect(walkTo({ x: 100, y: 200 }, grid, 'up')).toBe(0);
    expect(walkDirOf({ key: 'ArrowLeft' })).toBe('left');
    expect(walkDirOf({ key: 'ArrowLeft', shiftKey: true })).toBeNull();
    expect(walkDirOf({ key: 'Enter' })).toBeNull();
  });
});

describe('positions as people read them', () => {
  it('three decimals and a hemisphere', () => {
    expect(positionText([-32.82812, 55.12391])).toBe('55.124° N, 32.828° W');
    expect(positionText([190, -10])).toBe('10.000° S, 170.000° W');
    expect(positionText([0.0001, -0.0001])).toBe('0.000° N, 0.000° E');
  });
});
