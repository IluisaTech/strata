/**
 * The style generated from the kit's tokens, light and dark: patterns on
 * every class past the first, a ramp that is not a status colour, no glyphs
 * or sprite, the archive read through `pmtiles://` on this origin, and
 * forced colours drawing from system colours. Slice 2: a hollow ring for a
 * point with no signal, a dash per line category, a heat ramp by lightness,
 * and extrusions whose pattern tiles are opaque (fill and ink both drawn).
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { DASHES, prepareLayer, PATTERNS, type GeoMapLayer } from './model';
import {
  contrast, heatRamp, hueOf, SEA_CONTRAST, seaOf, mapStyle, mix, parseColor, parsePatternName, patternIds, patternName, patternPixels, sequentialRamp, styleUrls, TONES, TOKEN_VARS,
  type MapTokens,
} from './style';

const CSS = readFileSync(join(__dirname, '../../../css/strata.css'), 'utf8');

/** The tokens as the page would resolve them, read from the first `:root` / `.dark` block. */
function themeTokens(selector: ':root' | '.dark'): MapTokens {
  const start = CSS.indexOf(`\n${selector} {`);
  const block = CSS.slice(start, CSS.indexOf('\n}', start));
  const val = (name: string) => {
    const m = new RegExp(`${name}:\\s*(#[0-9a-fA-F]{6})`).exec(block);
    if (!m) throw new Error(`${selector} has no hex ${name}`);
    return m[1].toLowerCase();
  };
  return {
    canvas: val(TOKEN_VARS.canvas), surface: val(TOKEN_VARS.surface), sunken: val(TOKEN_VARS.sunken),
    edge: val(TOKEN_VARS.edge), edgeStrong: val(TOKEN_VARS.edgeStrong), ink: val(TOKEN_VARS.ink), inkMuted: val(TOKEN_VARS.inkMuted),
    selected: val(TOKEN_VARS.selected),
    series: Array.from({ length: 8 }, (_, i) => val(`--chart-${i + 1}`)),
    tones: Object.fromEntries(TONES.map((n) => [n, val(`--tone-${n}-fg`)])),
  };
}

const regions = JSON.parse(readFileSync(join(__dirname, 'fixtures/regions.geojson'), 'utf8'));
const sites = JSON.parse(readFileSync(join(__dirname, 'fixtures/sites.json'), 'utf8'));
const choropleth = prepareLayer({ id: 'r', kind: 'choropleth', label: 'Open', data: regions, value: (f: { properties: { open: number } }) => f.properties.open, name: (f: { properties: { region: string } }) => f.properties.region } as GeoMapLayer).canvas;
const points = prepareLayer({ id: 's', kind: 'points', label: 'Sites', data: sites, cluster: true, name: (s: { name: string }) => s.name } as GeoMapLayer).canvas;
const routes = JSON.parse(readFileSync(join(__dirname, 'fixtures/routes.geojson'), 'utf8'));
const events = JSON.parse(readFileSync(join(__dirname, 'fixtures/events.json'), 'utf8'));
const lines = prepareLayer({ id: 'l', kind: 'lines', label: 'Routes', data: routes, category: (f: { properties: { category: string } }) => f.properties.category, value: (f: { properties: { capacity: number } }) => f.properties.capacity, name: (f: { properties: { name: string } }) => f.properties.name } as GeoMapLayer).canvas;
const heat = prepareLayer({ id: 'h', kind: 'heatmap', label: 'Events', data: events, weight: (e: { weight: number }) => e.weight, name: (e: { name: string }) => e.name } as GeoMapLayer).canvas;
const extrusion = prepareLayer({ id: 'x', kind: 'extrusion', label: 'Open', data: regions, value: (f: { properties: { open: number } }) => f.properties.open, name: (f: { properties: { region: string } }) => f.properties.region } as GeoMapLayer).canvas;

describe.each([':root', '.dark'] as const)('the style in %s', (theme) => {
  const t = themeTokens(theme);
  const style = mapStyle({ tokens: t, basemap: 'none', layers: [choropleth, points] });

  it('draws on the surface with no basemap, and fetches nothing', () => {
    expect(style.layers[0]).toMatchObject({ id: 'background', paint: { 'background-color': t.surface } });
    expect(styleUrls(style)).toEqual([]);
    expect(style).not.toHaveProperty('glyphs');
    expect(style).not.toHaveProperty('sprite');
    expect(style.layers.some((l) => l.type === 'symbol')).toBe(false);
  });

  it('gives every class past the first its own pattern, legible on its fill', () => {
    const pattern = style.layers.find((l) => l.id === 'r-pattern')!;
    expect(pattern.filter).toEqual(['>', ['get', '_c'], 0]);
    const expr = (pattern.paint as Record<string, unknown[]>)['fill-pattern'];
    const names = expr.slice(2, -1).filter((_, i) => i % 2 === 1) as string[];
    expect(names).toHaveLength(5);
    expect(names.map((n) => parsePatternName(n)!.kind)).toEqual(PATTERNS.slice(0, 5));
    const ramp = sequentialRamp(t, 5);
    names.forEach((n, i) => {
      if (i === 0) return;
      expect(contrast(parsePatternName(n)!.ink, ramp[i])).toBeGreaterThanOrEqual(3);
    });
  });

  it('ramps from near the surface to the series colour, never a status colour', () => {
    const ramp = sequentialRamp(t, 5);
    expect(new Set(ramp).size).toBe(5);
    expect(contrast(ramp[0], t.surface)).toBeLessThan(contrast(ramp[4], t.surface));
    for (const c of ramp) for (const tone of ['success', 'danger', 'warning']) expect(c).not.toBe(t.tones[tone]);
  });

  it('draws points in the kit tones by state and clusters with a count step', () => {
    const pts = style.layers.find((l) => l.id === 's-points')!;
    const paint = pts.paint as Record<string, unknown[]>;
    // A point with no signal is a ring: the tone moves to the stroke, the fill is the surface, and the stroke is thicker.
    expect(paint['circle-color']).toEqual(['case', ['==', ['get', '_o'], 1], t.surface, expect.arrayContaining(['match'])]);
    expect((paint['circle-color'][3] as unknown[])[0]).toBe('match');
    expect(paint['circle-stroke-color']).toEqual(['case', ['==', ['get', '_o'], 1], paint['circle-color'][3], t.surface]);
    expect(paint['circle-stroke-width']).toEqual(['case', ['==', ['get', '_o'], 1], 3, 1.5]);
    // `cluster: true`: the bubbles come from a clustered copy; the points layer waits, hidden.
    expect(style.layers.find((l) => l.id === 's-clusters')).toMatchObject({ source: 'overview-s', layout: { visibility: 'visible' } });
    expect(style.sources['overview-s']).toMatchObject({ cluster: true });
    expect(style.sources['layer-s']).not.toHaveProperty('cluster');
    expect(pts.layout).toEqual({ visibility: 'none' });
  });
});

describe.each([':root', '.dark'] as const)('slice 2 layers in %s', (theme) => {
  const t = themeTokens(theme);
  const style = mapStyle({ tokens: t, basemap: 'none', layers: [extrusion, lines, heat] });
  const byId = (id: string) => style.layers.find((l) => l.id === id)!;

  it('gives each line category its own engine layer and its own dash', () => {
    expect(lines.categories).toEqual(['Live', 'Planned', 'Retired']);
    const ls = [0, 1, 2].map((i) => byId(`l-lines-${i}`));
    ls.forEach((l, i) => expect(l.filter).toEqual(['==', ['get', '_d'], i]));
    const dashes = ls.map((l) => JSON.stringify((l.paint as Record<string, unknown>)['line-dasharray'] ?? null));
    expect(new Set(dashes).size).toBe(3);
    expect(dashes).toEqual(DASHES.slice(0, 3).map((d) => JSON.stringify(d ? [...d] : null)));
    expect((ls[0].paint as Record<string, unknown>)['line-width']).toEqual(['get', '_w']);
    expect(byId('l-selected')).toBeTruthy();
  });

  it('never draws a line category in a green near the success tone (green means status)', () => {
    const colours = (byId('l-lines-0').paint as Record<string, unknown>)['line-color'];
    const all = [0, 1, 2].map((i) => (byId(`l-lines-${i}`).paint as Record<string, unknown>)['line-color'] as string);
    expect(colours).toBe(all[0]);
    const ok = hueOf(t.tones.success)!;
    for (const c of all) {
      const h = hueOf(c);
      if (h !== null) expect(Math.min(Math.abs(h - ok), 360 - Math.abs(h - ok))).toBeGreaterThan(35);
    }
    expect(new Set(all).size).toBe(3);
  });

  it('ramps heat by lightness away from the surface, and draws the points from zoom 8', () => {
    const ramp = heatRamp(t);
    const c = ramp.map((x) => contrast(x, t.surface));
    for (let i = 1; i < c.length; i++) expect(c[i]).toBeGreaterThan(c[i - 1]);
    expect(c[4]).toBeGreaterThanOrEqual(3);
    for (const x of ramp) for (const tone of ['success', 'danger', 'warning']) expect(x).not.toBe(t.tones[tone]);
    const h = byId('h-heat');
    expect(h.type).toBe('heatmap');
    expect((h.paint as Record<string, unknown>)['heatmap-weight']).toEqual(['get', '_w']);
    expect(byId('h-points')).toMatchObject({ type: 'circle', minzoom: 8 });
  });

  it('raises areas by _h with an opaque pattern for every class, the plain one too', () => {
    const x = byId('x-extrusion');
    expect(x.type).toBe('fill-extrusion');
    const paint = x.paint as Record<string, unknown[]>;
    expect(paint['fill-extrusion-height']).toEqual(['get', '_h']);
    expect(paint).not.toHaveProperty('fill-extrusion-color');
    const names = paint['fill-extrusion-pattern'].slice(2).filter((_, i) => i % 2 === 1) as string[];
    names.push(paint['fill-extrusion-pattern'].at(-1) as string);
    for (const n of names) {
      const p = parsePatternName(n)!;
      expect(p.fill).toBeTruthy();
      const px = patternPixels(p.kind, p.ink, p.fill).data;
      for (let i = 3; i < px.length; i += 4) expect(px[i]).toBe(255);
    }
    expect(patternIds(style).every((id) => parsePatternName(id))).toBe(true);
  });
});

describe('basemaps and forced colours', () => {
  const t = themeTokens(':root');
  it('reads a vector archive through pmtiles:// on this origin', () => {
    const s = mapStyle({ tokens: t, basemap: { pmtiles: '/tiles/basemap.pmtiles', attribution: 'Test data' }, layers: [] });
    expect(s.sources.basemap).toEqual({ type: 'vector', url: 'pmtiles://http://localhost/tiles/basemap.pmtiles', attribution: 'Test data' });
    expect(s.layers.map((l) => l.id)).toEqual(['background', 'basemap-earth', 'basemap-coast', 'basemap-water', 'basemap-roads', 'basemap-boundaries']);
    expect(styleUrls(s)).toEqual(['http://localhost/tiles/basemap.pmtiles']);
  });
  it.each([':root', '.dark'] as const)('keeps land and sea apart in %s, the sea darker (it moves off the sunken token when that is too close)', (theme) => {
    const tk = themeTokens(theme);
    const s = mapStyle({ tokens: tk, basemap: { pmtiles: '/w.pmtiles' }, layers: [] });
    const sea = (s.layers[0].paint as Record<string, string>)['background-color'];
    const land = (s.layers.find((l) => l.id === 'basemap-earth')!.paint as Record<string, string>)['fill-color'];
    expect(land).toBe(tk.surface);
    expect(contrast(land, sea)).toBeGreaterThanOrEqual(SEA_CONTRAST);
    expect((s.layers.find((l) => l.id === 'basemap-water')!.paint as Record<string, string>)['fill-color']).toBe(sea);
    // The coastline is drawn in the edge colour, so land reads under forced colours too.
    expect((s.layers.find((l) => l.id === 'basemap-coast')!.paint as Record<string, string>)['line-color']).toBe(tk.edge);
    expect(parseColor(sea)!.reduce((a, b) => a + b)).toBeLessThan(parseColor(land)!.reduce((a, b) => a + b)); // the sea is the darker, in both themes
    if (theme === ':root') expect(sea).toBe(tk.sunken);
    else expect(contrast(tk.surface, tk.sunken)).toBeLessThan(SEA_CONTRAST); // why dark needs the move
  });
  it('leaves the sea as the sunken token under forced colours', () => {
    expect(seaOf({ ...t, surface: 'Canvas', sunken: 'Canvas', forced: true })).toBe('Canvas');
  });
  it('takes a raster archive', () => {
    const s = mapStyle({ tokens: t, basemap: { pmtiles: '/r.pmtiles', type: 'raster' }, layers: [] });
    expect(s.sources.basemap).toMatchObject({ type: 'raster' });
  });
  it('draws with system colours under forced colours, the classes in patterns', () => {
    const f: MapTokens = { ...t, canvas: '#000000', surface: '#000000', ink: '#ffffff', forced: true };
    const s = mapStyle({ tokens: f, basemap: 'none', layers: [choropleth] });
    const fill = (s.layers.find((l) => l.id === 'r-fill')!.paint as Record<string, unknown[]>)['fill-color'];
    expect(new Set(fill.slice(2, -1).filter((_, i) => i % 2 === 1))).toEqual(new Set(['#000000']));
    const pat = (s.layers.find((l) => l.id === 'r-pattern')!.paint as Record<string, unknown[]>)['fill-pattern'];
    expect(pat.slice(2, -1).filter((_, i) => i % 2 === 1).every((n) => parsePatternName(n as string)!.ink === '#ffffff')).toBe(true);
  });
  it('under forced colours tells line categories apart by dash alone, and heat by system-colour mixes', () => {
    const f: MapTokens = { ...t, canvas: '#000000', surface: '#000000', ink: '#ffffff', series: Array(8).fill('#ffffff'), forced: true };
    const s = mapStyle({ tokens: f, basemap: 'none', layers: [lines, heat] });
    const colours = [0, 1, 2].map((i) => (s.layers.find((l) => l.id === `l-lines-${i}`)!.paint as Record<string, unknown>)['line-color']);
    expect(new Set(colours)).toEqual(new Set(['#ffffff']));
    const ramp = heatRamp(f);
    const c = ramp.map((x) => contrast(x, f.canvas));
    for (let i = 1; i < c.length; i++) expect(c[i]).toBeGreaterThan(c[i - 1]);
  });
});

describe('colour helpers and pattern tiles', () => {
  it('parses hex, rgb() and color(srgb) and mixes like color-mix', () => {
    expect(parseColor('#2a6fc9')).toEqual([42, 111, 201]);
    expect(parseColor('rgb(1, 2, 3)')).toEqual([1, 2, 3]);
    expect(parseColor('color(srgb 1 0 0.5)')).toEqual([255, 0, 128]);
    expect(mix('#000000', '#ffffff', 0.5)).toBe('#808080');
  });
  it('round-trips a pattern name, refuses a strange one, and inks the right pixels', () => {
    expect(parsePatternName(patternName('cross', '#1c1d21'))).toEqual({ kind: 'cross', ink: '#1c1d21' });
    expect(parsePatternName(patternName('dots', '#1c1d21', '#ffffff'))).toEqual({ kind: 'dots', ink: '#1c1d21', fill: '#ffffff' });
    expect(parsePatternName('geomap:stars:000000')).toBeNull();
    expect(parsePatternName('geomap:dots:00000g')).toBeNull();
    expect(parsePatternName('../evil')).toBeNull();
    const plain = patternPixels('plain', '#000000');
    expect(plain.data.every((b) => b === 0)).toBe(true);
    const counts = PATTERNS.map((k) => { const d = patternPixels(k, '#ff0000').data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i]) n++; return n; });
    expect(new Set(counts.slice(1)).size).toBe(5);
  });
});
