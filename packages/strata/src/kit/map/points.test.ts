/**
 * How points are drawn by density (`points`), shaded by a value (`color`),
 * the chosen and followed on top, names beside markers, the zoom the map's
 * own moves stop at, and the CSV behind "Download CSV".
 */
import { describe, expect, it } from 'vitest';
import { COLOR_STEPS, prepareLayer, worldBasemap, type GeoMapLayer, type PreparedLayer } from './model';
import {
  contrast, densityStep, detailCap, mapStyle, pointMode, pointModeOf, POINT_MODE_AT, shadeRamp, targetZoom, OVERZOOM, type MapTokens, type StyleDoc,
} from './style';
import { placeLabels, LABEL_CHAR_PX, LABEL_GAP_PX, LABEL_GAP_RING_PX } from './camera';
import { tablesCsv } from './GeoMap';
import { keyForModes, type LegendLayer } from './Legend';

const light: MapTokens = {
  canvas: '#fafafa', surface: '#ffffff', sunken: '#f2f2f4', edge: '#e4e4e7', edgeStrong: '#c9c9d0', ink: '#1c1d21', inkMuted: '#5a5c65',
  selected: '#1c1d21', series: ['#2a6fc9'], tones: { success: '#1c6b4b', warning: '#8a5a00', danger: '#b42318' },
};

interface Pt { id: string; name: string; lon: number; lat: number; alt?: number | null }
const grid = (n: number): Pt[] => Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `P${i}`, lon: -170 + (i % 100) * 3.4, lat: -60 + Math.floor(i / 100) * 0.5, alt: i % 7 === 0 ? null : (i * 97) % 12000 }));
const layer = (data: Pt[], extra: Record<string, unknown> = {}) => prepareLayer({ id: 'p', kind: 'points', label: 'Planes', data, name: (p: Pt) => p.name, ...extra } as GeoMapLayer);
const byId = (s: StyleDoc, id: string) => s.layers.find((l) => l.id === id);
const visible = (s: StyleDoc, id: string) => (byId(s, id)?.layout as { visibility?: string } | undefined)?.visibility !== 'none' && !!byId(s, id);

describe('auto: how many points are in view chooses the drawing', () => {
  it('density past 5000, bubbles past 600, dots past 120, markers under that', () => {
    expect(POINT_MODE_AT).toEqual({ density: 5000, cluster: 600, dot: 120 });
    expect([0, 120, 121, 600, 601, 5000, 5001].map((n) => pointMode(n))).toEqual(['icon', 'icon', 'dot', 'dot', 'cluster', 'cluster', 'density']);
  });

  it('moves only once the count is well past the line, so panning along it never flickers', () => {
    expect(pointMode(130, 'icon')).toBe('icon');
    expect(pointMode(140, 'icon')).toBe('dot');
    expect(pointMode(110, 'dot')).toBe('dot');
    expect(pointMode(100, 'dot')).toBe('icon');
    expect(pointMode(6000, 'icon')).toBe('density');
    expect(pointMode(5, 'density')).toBe('icon');
  });

  it('is the default; `cluster: true` is `points: "cluster"`; a fixed strategy ignores the count', () => {
    expect(layer(grid(10)).canvas.points).toBe('auto');
    expect(pointModeOf(layer(grid(10)).canvas)).toBe('icon');
    expect(pointModeOf(layer(grid(700)).canvas)).toBe('cluster');
    expect(pointModeOf(layer(grid(700)).canvas, { p: 'dot' })).toBe('dot');
    expect(pointModeOf(layer(grid(10), { cluster: true }).canvas)).toBe('cluster');
    expect(pointModeOf(layer(grid(700), { points: 'icon' }).canvas, { p: 'density' })).toBe('icon');
  });
});

describe('the style for each drawing', () => {
  const c = layer(grid(300)).canvas;
  const at = (mode: 'icon' | 'dot' | 'cluster' | 'density') => mapStyle({ tokens: light, basemap: 'none', layers: [c], modes: { p: mode } });

  it('keeps every drawing as a layer and shows one, so a change is a visibility switch, not a new source', () => {
    for (const mode of ['icon', 'dot', 'cluster', 'density'] as const) {
      const s = at(mode);
      expect(Object.keys(s.sources).sort()).toEqual(['layer-p', 'overview-p']);
      expect(['p-density', 'p-clusters', 'p-singles', 'p-points'].filter((id) => visible(s, id))).toEqual(
        mode === 'density' ? ['p-density'] : mode === 'cluster' ? ['p-clusters', 'p-singles'] : ['p-points'],
      );
    }
    expect(byId(at('density'), 'p-density')).toMatchObject({ type: 'heatmap', source: 'layer-p' });
    expect(at('cluster').sources['overview-p']).toMatchObject({ cluster: true });
    expect((byId(at('dot'), 'p-points')!.paint as Record<string, unknown>)['circle-radius']).toBe(3);
  });

  it('halves the density weight each time the count in view doubles past 2000, so 10 000 is a gradient, not a block', () => {
    expect([100, 2000, 2800, 4000, 10000, 40000].map(densityStep)).toEqual([0, 0, 0, 1, 2, 4]);
    const w = (k: number) => (byId(mapStyle({ tokens: light, basemap: 'none', layers: [c], modes: { p: 'density' }, heat: { p: k } }), 'p-density')!.paint as Record<string, unknown>)['heatmap-weight'];
    expect([w(0), w(4)]).toEqual([1, 1 / 16]);
  });

  it('a fixed strategy makes only its own layers', () => {
    const s = mapStyle({ tokens: light, basemap: 'none', layers: [layer(grid(300), { points: 'icon' }).canvas] });
    expect(s.sources['overview-p']).toBeUndefined();
    expect(byId(s, 'p-density')).toBeUndefined();
    expect(visible(s, 'p-points')).toBe(true);
  });

  it('draws the chosen and the followed over every layer at full strength; the rest step back while following', () => {
    const s = mapStyle({ tokens: light, basemap: 'none', layers: [c], modes: { p: 'density' }, selected: { layer: 'p', key: 'p3' }, follow: { layer: 'p', key: 'p9' } });
    expect(s.layers.slice(-2).map((l) => l.id)).toEqual(['p-focus', 'p-selected']);
    expect(byId(s, 'p-focus')!.filter).toEqual(['in', ['get', '_k'], ['literal', ['p9', 'p3']]]);
    expect((byId(s, 'p-focus')!.paint as Record<string, unknown>)['circle-opacity']).toBe(1);
    const fade = JSON.stringify((byId(mapStyle({ tokens: light, basemap: 'none', layers: [c], modes: { p: 'icon' }, follow: { layer: 'p', key: 'p9' } }), 'p-points')!.paint as Record<string, unknown>)['circle-opacity']);
    expect(fade).toContain('"p9"');
    expect(fade).toContain('0.35');
    // Nothing chosen or followed: no layer on top.
    expect(byId(at('icon'), 'p-focus')).toBeUndefined();
  });
});

describe('shaded by a value', () => {
  const p = layer(grid(50), { color: { value: (r: Pt) => r.alt, label: 'Altitude', domain: [0, 12000], format: (n: number) => `${Math.round(n / 1000)} km` } });

  it('puts each point in one of five steps; one with no value keeps its tone', () => {
    const steps = p.canvas.collection.features.map((f) => f.properties._cv);
    expect(new Set(steps.filter((s) => s! >= 0)).size).toBeLessThanOrEqual(COLOR_STEPS);
    expect(steps.filter((s) => s === -1)).toHaveLength(grid(50).filter((g) => g.alt === null).length);
    expect(p.shades!.title).toBe('Altitude');
    expect(p.shades!.steps.map((s) => s.label)).toEqual(['0 km to 2 km', '2 km to 5 km', '5 km to 7 km', '7 km to 10 km', '10 km to 12 km']);
    expect(p.shades!.steps.reduce((n, s) => n + s.count, 0)).toBe(steps.filter((s) => s! >= 0).length);
    expect(p.rows.find((r) => r.key === 'p1')!.cells.shade).toBe(97);
  });

  it('colours by the step in the kit sequential ramp, in every drawing', () => {
    const s = mapStyle({ tokens: light, basemap: 'none', layers: [p.canvas], modes: { p: 'icon' } });
    const colour = (byId(s, 'p-points')!.paint as Record<string, unknown[]>)['circle-color'][3] as unknown[];
    expect(colour.slice(0, 2)).toEqual(['match', ['coalesce', ['get', '_cv'], -1]]);
    expect(colour.slice(2, 12).filter((_, i) => i % 2 === 1)).toEqual(shadeRamp(light));
    // A rim in the strongest step, so the palest step still stands 3:1 off the land.
    const rim = (byId(s, 'p-points')!.paint as Record<string, unknown[]>)['circle-stroke-color'][3];
    expect(rim).toBe(shadeRamp(light)[COLOR_STEPS - 1]);
    expect(contrast(rim as unknown as string, light.surface)).toBeGreaterThanOrEqual(3);
  });
});

describe('the key follows the drawing', () => {
  const legend: LegendLayer[] = [
    { id: 'f', label: 'Flights', kind: 'moving', capMs: 2000, hollow: 1, filled: 9 },
    { id: 'f', label: 'Flights', kind: 'shades', title: 'Altitude', steps: [] },
    { id: 's', label: 'Sites', kind: 'points', filled: 3, hollow: 0 },
  ];
  it('density: the heat bar, no shades; dots and bubbles: no heading arrows; markers: as given', () => {
    expect(keyForModes(legend, { f: 'density' }).map((k) => `${k.id}:${k.kind}`)).toEqual(['f:heat', 's:points']);
    expect(keyForModes(legend, { f: 'dot' }).map((k) => `${k.id}:${k.kind}`)).toEqual(['f:points', 'f:shades', 's:points']);
    expect(keyForModes([{ ...legend[0], hollow: 0 } as LegendLayer], { f: 'cluster' })).toEqual([]);
    expect(keyForModes(legend, { f: 'icon' })).toEqual(legend);
  });
});

describe('the zoom the map moves to by itself', () => {
  it('stops a little past the deepest basemap zoom; none without a basemap that says', () => {
    expect(worldBasemap('/w.pmtiles').maxZoom).toBe(5);
    expect(detailCap(worldBasemap('/w.pmtiles'))).toBe(5 + OVERZOOM);
    expect(detailCap('none')).toBe(Infinity);
    expect(detailCap({ pmtiles: '/x.pmtiles' })).toBe(Infinity);
  });

  it('keeps the current zoom when it is close enough, goes in when not, and never past the cap', () => {
    expect(targetZoom(3, 6, 7)).toBe(6);
    expect(targetZoom(6.5, 6, 7)).toBe(6.5);
    expect(targetZoom(12, 6, 7)).toBe(7);
    expect(targetZoom(3, 12, 7)).toBe(7);
  });
});

describe('names beside markers', () => {
  it('keeps a name only where it overlaps no kept name, no other marker and no edge; first come first served', () => {
    const items = [
      { x: 100, y: 100, name: 'FIRST' },
      { x: 100, y: 108, name: 'CLASH' },
      { x: 300, y: 100, name: 'SHADOWED' },
      { x: 318, y: 100, name: 'NEXT' },
      { x: 100, y: 200, name: 'CLEAR' },
      { x: 795, y: 300, name: 'EDGE' },
    ];
    // CLASH's name would sit on FIRST's; SHADOWED's would cover the NEXT marker.
    expect(placeLabels(items, 800, 400)).toEqual([true, false, false, true, true, false]);
    expect(LABEL_CHAR_PX).toBeGreaterThan(5);
  });

  it('starts the chosen or followed name past its ring, and keeps the room for it', () => {
    expect(LABEL_GAP_RING_PX).toBeGreaterThan(12); // the selected ring: radius 6 + 4, stroke 2.5
    // A marker 10 px past where a plain name would end, but inside the wider box of a ringed one.
    const near = [{ x: 100, y: 100, name: 'AB', ring: true }, { x: 100 + LABEL_GAP_PX + 2 * LABEL_CHAR_PX + 4 + 10, y: 100, name: 'CD' }];
    expect(placeLabels(near, 800, 400)[0]).toBe(false);
    expect(placeLabels(near.map((p) => ({ ...p, ring: false })), 800, 400)[0]).toBe(true);
  });
});

describe('Download CSV', () => {
  it('has every layer\'s rows, quotes what needs it and defuses formulas', () => {
    const p = prepareLayer({ id: 's', kind: 'points', label: 'Sites', data: [{ n: 'Plain', lon: 0, lat: 0 }, { n: 'A, "quoted"', lon: 1, lat: 1 }, { n: '=HYPERLINK("x")' }], name: (r: { n: string }) => r.n } as GeoMapLayer);
    const lines = tablesCsv([p as PreparedLayer]).split('\r\n');
    expect(lines[0]).toBe('Layer,Name,On the map');
    expect(lines.slice(1, 4)).toEqual(['Sites,Plain,Yes', 'Sites,"A, ""quoted""",Yes', 'Sites,"\'=HYPERLINK(""x"")",No']);
  });
});
