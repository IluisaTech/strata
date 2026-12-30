/**
 * Planted regressions: each guard passes on the real output and fails on a
 * copy with the regression planted. A guard that passes on both guards nothing.
 *  1. Every choropleth class past the first has its own pattern (colour is never alone).
 *  2. Nothing the style fetches leaves the origin (no third-party tiles, glyphs or sprite).
 *  3. Every row of the data is in the layer's table, located or not.
 * Slice 2, one per new encoding:
 *  4. Each line category has its own dash (colour is never alone).
 *  5. The heat ramp gets steadily further from the surface (density is lightness).
 *  6. An extrusion is patterned on every class, with opaque tiles (the pattern is its only paint).
 *  7. A point with no signal is a hollow ring (a shape, not only a tone).
 *  8. Every new layer's source stays on this origin.
 *  9. At a time step, the table and the map hold the same features.
 * World basemap:
 * 10. Land and sea stand apart (contrast >= SEA_CONTRAST, the sea darker) in light and dark.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { isSameOrigin, prepareLayer, type GeoMapLayer, type PreparedLayer, type TimeState } from './model';
import { contrast, mapStyle, SEA_CONTRAST, parsePatternName, patternPixels, styleUrls, type MapTokens, type StyleDoc } from './style';

const regions = JSON.parse(readFileSync(join(__dirname, 'fixtures/regions.geojson'), 'utf8'));
const sites = JSON.parse(readFileSync(join(__dirname, 'fixtures/sites.json'), 'utf8')) as unknown[];
const tokens: MapTokens = {
  canvas: '#fafafa', surface: '#ffffff', sunken: '#f2f2f4', edge: '#e4e4e7', edgeStrong: '#c9c9d0', ink: '#1c1d21', inkMuted: '#5a5c65',
  selected: '#1c1d21', series: ['#2a6fc9'], tones: { success: '#1c6b4b' },
};
const choroplethLayer = { id: 'r', kind: 'choropleth', label: 'Open', data: regions, value: (f: { properties: { open: number } }) => f.properties.open, name: (f: { properties: { region: string } }) => f.properties.region } as GeoMapLayer;
const pointsLayer = { id: 's', kind: 'points', label: 'Sites', data: sites, name: (s: { name: string }) => s.name } as GeoMapLayer;
const routes = JSON.parse(readFileSync(join(__dirname, 'fixtures/routes.geojson'), 'utf8'));
const events = JSON.parse(readFileSync(join(__dirname, 'fixtures/events.json'), 'utf8')) as unknown[];
const linesLayer = { id: 'l', kind: 'lines', label: 'Routes', data: routes, at: (f: { properties: { opened: number } }) => f.properties.opened, category: (f: { properties: { category: string } }) => f.properties.category, name: (f: { properties: { name: string } }) => f.properties.name } as GeoMapLayer;
const heatLayer = { id: 'h', kind: 'heatmap', label: 'Events', data: events, at: (e: { month: number }) => e.month, weight: (e: { weight: number }) => e.weight, name: (e: { name: string }) => e.name } as GeoMapLayer;
const extrusionLayer = { id: 'x', kind: 'extrusion', label: 'Open', data: regions, value: (f: { properties: { monthly: number[] } }, step = 5) => f.properties.monthly[step], name: (f: { properties: { region: string } }) => f.properties.region } as GeoMapLayer;
const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v));
const paintOf = (style: StyleDoc, id: string) => (style.layers.find((l) => l.id === id)?.paint ?? {}) as Record<string, unknown>;
/** Swap a pattern name's kind, keeping its ink and fill. */
const swapKind = (v: unknown, kind: string, only?: RegExp) => (typeof v === 'string' && v.startsWith('geomap:') && (!only || only.test(v)) ? v.replace(/^geomap:[a-z-]+:/, `geomap:${kind}:`) : v);

/** Guard 1: the patterns, by class, for each choropleth layer; violations listed. */
function patternViolations(style: StyleDoc, layerId: string, classCount: number): string[] {
  const layer = style.layers.find((l) => l.id === `${layerId}-pattern`);
  if (!layer) return [`${layerId}: no pattern layer`];
  const expr = (layer.paint as Record<string, unknown> | undefined)?.['fill-pattern'];
  if (!Array.isArray(expr)) return [`${layerId}: no fill-pattern`];
  const kinds: string[] = [];
  for (let i = 1; i < classCount; i++) {
    const at = expr.indexOf(i, 2);
    const name = at > 0 ? parsePatternName(String(expr[at + 1])) : null;
    if (!name || name.kind === 'plain') return [`${layerId}: class ${i} has no pattern`];
    kinds.push(name.kind);
  }
  return new Set(kinds).size === kinds.length ? [] : [`${layerId}: two classes share a pattern`];
}

/** Guard 2: every URL the style would fetch, off this origin. */
const offOrigin = (style: StyleDoc, base: string) => styleUrls(style).filter((u) => !isSameOrigin(u, base));

/** Guard 3: rows missing from the table. */
const missingRows = (p: PreparedLayer, data: unknown[]) => data.length - p.rows.length;

const BASE = 'http://localhost/';
const real = prepareLayer(choroplethLayer);
const realStyle = mapStyle({ tokens, basemap: { pmtiles: '/basemap.pmtiles' }, layers: [real.canvas] });

describe('planted regressions', () => {
  it('1. patterns: real passes, colour-only fails, a repeated pattern fails', () => {
    expect(patternViolations(realStyle, 'r', real.canvas.classCount!)).toEqual([]);
    const plantedPlain: StyleDoc = JSON.parse(JSON.stringify(realStyle));
    const pl = plantedPlain.layers.find((l) => l.id === 'r-pattern')!;
    (pl.paint as Record<string, unknown[]>)['fill-pattern'] = (pl.paint as Record<string, unknown[]>)['fill-pattern'].map((v) => swapKind(v, 'plain'));
    expect(patternViolations(plantedPlain, 'r', real.canvas.classCount!)).not.toEqual([]);
    const plantedSame: StyleDoc = JSON.parse(JSON.stringify(realStyle));
    const ps = plantedSame.layers.find((l) => l.id === 'r-pattern')!;
    (ps.paint as Record<string, unknown[]>)['fill-pattern'] = (ps.paint as Record<string, unknown[]>)['fill-pattern'].map((v) => swapKind(v, 'hatch', /^geomap:(cross|dense-dots):/));
    expect(patternViolations(plantedSame, 'r', real.canvas.classCount!)).not.toEqual([]);
    const plantedNoLayer: StyleDoc = { ...realStyle, layers: realStyle.layers.filter((l) => l.id !== 'r-pattern') };
    expect(patternViolations(plantedNoLayer, 'r', real.canvas.classCount!)).not.toEqual([]);
  });

  it('2. origin: real passes, a third-party archive, glyphs or sprite fails', () => {
    expect(offOrigin(realStyle, BASE)).toEqual([]);
    const host = ['https://tiles', 'example', 'com'].join('.');
    const plantedTiles = mapStyle({ tokens, basemap: { pmtiles: `${host}/planet.pmtiles` }, layers: [real.canvas] });
    expect(offOrigin(plantedTiles, BASE)).toEqual([`${host}/planet.pmtiles`]);
    const plantedGlyphs = { ...realStyle, glyphs: `${host}/fonts/{fontstack}/{range}.pbf` } as StyleDoc;
    expect(offOrigin(plantedGlyphs, BASE)).toHaveLength(1);
    const plantedSprite = { ...realStyle, sprite: `${host}/sprite` } as StyleDoc;
    expect(offOrigin(plantedSprite, BASE)).toHaveLength(1);
  });

  it('3. table parity: real passes, dropping unlocated places fails', () => {
    const p = prepareLayer(pointsLayer);
    expect(missingRows(p, sites)).toBe(0);
    expect(p.unplaced.length).toBeGreaterThan(0);
    const planted: PreparedLayer = { ...p, rows: p.rows.filter((r) => r.located) };
    expect(missingRows(planted, sites)).toBeGreaterThan(0);
  });

  it('4. line dashes: real passes, one dash for two categories fails, a missing category layer fails', () => {
    const p = prepareLayer(linesLayer);
    const style = mapStyle({ tokens, basemap: 'none', layers: [p.canvas] });
    expect(dashViolations(style, 'l', p.canvas.categories!.length)).toEqual([]);
    const same = clone(style);
    (same.layers.find((l) => l.id === 'l-lines-1')!.paint as Record<string, unknown>)['line-dasharray'] = (paintOf(style, 'l-lines-2')['line-dasharray']);
    expect(dashViolations(same, 'l', 3)).not.toEqual([]);
    const gone = { ...style, layers: style.layers.filter((l) => l.id !== 'l-lines-2') };
    expect(dashViolations(gone, 'l', 3)).not.toEqual([]);
  });

  it('5. heat ramp: real passes, a flat or reversed ramp fails', () => {
    const style = mapStyle({ tokens, basemap: 'none', layers: [prepareLayer(heatLayer).canvas] });
    expect(heatViolations(style, 'h')).toEqual([]);
    const flat = clone(style);
    const fe = paintOf(flat, 'h-heat')['heatmap-color'] as unknown[];
    for (let i = 6; i < fe.length; i += 2) fe[i] = fe[6];
    expect(heatViolations(flat, 'h')).not.toEqual([]);
    const rev = clone(style);
    const re = paintOf(rev, 'h-heat')['heatmap-color'] as unknown[];
    const colours = re.filter((_, i) => i >= 6 && i % 2 === 0).reverse();
    colours.forEach((c, j) => { re[6 + j * 2] = c; });
    expect(heatViolations(rev, 'h')).not.toEqual([]);
  });

  it('6. extrusion: real passes, a colour-only, repeated or see-through pattern fails', () => {
    const p = prepareLayer(extrusionLayer);
    const style = mapStyle({ tokens, basemap: 'none', layers: [p.canvas] });
    expect(extrusionViolations(style, 'x', p.canvas.classCount!)).toEqual([]);
    const colourOnly = clone(style);
    const cp = paintOf(colourOnly, 'x-extrusion');
    delete cp['fill-extrusion-pattern']; cp['fill-extrusion-color'] = '#2a6fc9';
    expect(extrusionViolations(colourOnly, 'x', p.canvas.classCount!)).not.toEqual([]);
    const repeated = clone(style);
    const rp = paintOf(repeated, 'x-extrusion');
    rp['fill-extrusion-pattern'] = (rp['fill-extrusion-pattern'] as unknown[]).map((v) => swapKind(v, 'hatch', /^geomap:(cross|dense-dots):/));
    expect(extrusionViolations(repeated, 'x', p.canvas.classCount!)).not.toEqual([]);
    const clear = clone(style);
    const xp = paintOf(clear, 'x-extrusion');
    xp['fill-extrusion-pattern'] = (xp['fill-extrusion-pattern'] as unknown[]).map((v) => (typeof v === 'string' ? v.replace(/:[0-9a-f]{6}$/, '') : v));
    expect(extrusionViolations(clear, 'x', p.canvas.classCount!)).not.toEqual([]);
  });

  it('7. no signal: real passes, a filled dot in the same tone fails', () => {
    const p = prepareLayer(pointsLayer, () => 'warning');
    const style = mapStyle({ tokens: { ...tokens, tones: { ...tokens.tones, warning: '#8a5a00' } }, basemap: 'none', layers: [p.canvas] });
    expect(hollowViolations(style, 's')).toEqual([]);
    const filled = clone(style);
    const fp = paintOf(filled, 's-points');
    fp['circle-color'] = (fp['circle-color'] as unknown[])[3];
    fp['circle-stroke-width'] = 1.5;
    expect(hollowViolations(filled, 's')).not.toEqual([]);
  });

  it('8. origin, per layer kind: real passes, a third-party URL as any layer\'s data fails', () => {
    const layers = [prepareLayer(linesLayer).canvas, prepareLayer(heatLayer).canvas, prepareLayer(extrusionLayer).canvas, prepareLayer(pointsLayer).canvas];
    const style = mapStyle({ tokens, basemap: { pmtiles: '/basemap.pmtiles' }, layers });
    expect(offOrigin(style, BASE)).toEqual([]);
    const host = ['https://data', 'example', 'com'].join('.');
    for (const id of ['l', 'h', 'x', 's']) {
      const planted = clone(style);
      (planted.sources[`layer-${id}`] as Record<string, unknown>).data = `${host}/${id}.geojson`;
      expect(offOrigin(planted, BASE)).toEqual([`${host}/${id}.geojson`]);
    }
    // A pattern name cannot smuggle a URL in: it is parsed, never fetched.
    expect(parsePatternName(`${host}/p.png`)).toBeNull();
  });

  it('9. parity at a time step: real passes, a map drawn at another step fails', () => {
    const at: TimeState = { step: 2, count: 6 };
    for (const layer of [heatLayer, linesLayer]) {
      const p = prepareLayer(layer, undefined, at);
      expect(stepViolations(p)).toEqual([]);
      const other = prepareLayer(layer, undefined, { step: 4, count: 6, mode: 'upTo' });
      expect(stepViolations({ ...p, canvas: other.canvas })).not.toEqual([]);
    }
  });
});

/** Guard 4: a dash per line category, all different. */
function dashViolations(style: StyleDoc, id: string, n: number): string[] {
  const dashes: string[] = [];
  for (let i = 0; i < n; i++) {
    const l = style.layers.find((x) => x.id === `${id}-lines-${i}`);
    if (!l) return [`${id}: category ${i} has no layer`];
    dashes.push(JSON.stringify((l.paint as Record<string, unknown>)['line-dasharray'] ?? 'solid'));
  }
  return new Set(dashes).size === n ? [] : [`${id}: two categories share a dash`];
}

/** Guard 5: the heat colours, stop by stop, each further from the surface than the last. */
function heatViolations(style: StyleDoc, id: string): string[] {
  const e = paintOf(style, `${id}-heat`)['heatmap-color'] as unknown[] | undefined;
  if (!Array.isArray(e)) return [`${id}: no heat colour`];
  // ['interpolate', ['linear'], ['heatmap-density'], 0, transparent, stop, colour, …]: the colours past the transparent floor.
  const colours = e.filter((_, i) => i >= 6 && i % 2 === 0) as string[];
  const c = colours.map((x) => contrast(x, tokens.surface));
  for (let i = 1; i < c.length; i++) if (!(c[i] > c[i - 1])) return [`${id}: stop ${i} is not darker than stop ${i - 1}`];
  return c.at(-1)! >= 3 ? [] : [`${id}: the densest stop is under 3:1 on the surface`];
}

/** Guard 6: every class patterned (distinct past the first), each tile opaque. */
function extrusionViolations(style: StyleDoc, id: string, n: number): string[] {
  const e = paintOf(style, `${id}-extrusion`)['fill-extrusion-pattern'] as unknown[] | undefined;
  if (!Array.isArray(e)) return [`${id}: no extrusion pattern`];
  const kinds: string[] = [];
  for (let i = 0; i < n; i++) {
    const at = e.indexOf(i, 2);
    const p = at > 0 ? parsePatternName(String(e[at + 1])) : null;
    if (!p) return [`${id}: class ${i} has no pattern`];
    if (!p.fill) return [`${id}: class ${i}'s tile is see-through`];
    const px = patternPixels(p.kind, p.ink, p.fill).data;
    for (let k = 3; k < px.length; k += 4) if (px[k] !== 255) return [`${id}: class ${i}'s tile is see-through`];
    if (i > 0) kinds.push(p.kind);
  }
  return new Set(kinds).size === kinds.length && !kinds.includes('plain') ? [] : [`${id}: two classes share a pattern`];
}

/** Guard 7: a hollow point has the surface for its fill, the tone for its stroke, and a thicker stroke. */
function hollowViolations(style: StyleDoc, id: string): string[] {
  const p = paintOf(style, `${id}-points`);
  const isCase = (v: unknown) => Array.isArray(v) && v[0] === 'case' && JSON.stringify(v[1]) === JSON.stringify(['==', ['get', '_o'], 1]);
  const fill = p['circle-color'] as unknown[]; const stroke = p['circle-stroke-color'] as unknown[]; const width = p['circle-stroke-width'] as unknown[];
  if (!isCase(fill) || !isCase(stroke) || !isCase(width)) return [`${id}: no hollow case`];
  if (fill[2] !== tokens.surface || JSON.stringify(stroke[2]) !== JSON.stringify(fill[3])) return [`${id}: the ring is not the tone on the surface`];
  return (width[2] as number) > (width[3] as number) ? [] : [`${id}: the ring is no thicker than a dot's edge`];
}

/** Guard 9: the drawn features are exactly the located rows. */
function stepViolations(p: PreparedLayer): string[] {
  const drawn = p.canvas.collection.features.map((f) => f.properties._k).sort();
  const listed = p.rows.filter((r) => r.located).map((r) => r.key).sort();
  return JSON.stringify(drawn) === JSON.stringify(listed) ? [] : [`${p.layer.id}: map and table differ`];
}

/** Guard 10: on a basemap, land (earth) and sea (background, water) stand apart. */
function seaViolations(style: StyleDoc): string[] {
  const sea = paintOf(style, 'background')['background-color'] as string;
  const land = paintOf(style, 'basemap-earth')['fill-color'] as string;
  const water = paintOf(style, 'basemap-water')['fill-color'] as string;
  const out: string[] = [];
  if (contrast(land, sea) < SEA_CONTRAST) out.push(`land ${land} and sea ${sea} are ${contrast(land, sea).toFixed(2)}:1`);
  const sum = (c: string) => parseInt(c.slice(1, 3), 16) + parseInt(c.slice(3, 5), 16) + parseInt(c.slice(5, 7), 16);
  if (sum(sea) >= sum(land)) out.push(`the sea ${sea} is not darker than the land ${land}`);
  if (water !== sea) out.push(`lakes ${water} are not the sea ${sea}`);
  return out;
}

describe('planted regressions: world basemap', () => {
  // The dark theme's surface and sunken tokens, a shade apart (#1f1f23, #202024).
  const dark: MapTokens = { ...tokens, canvas: '#18181b', surface: '#1f1f23', sunken: '#202024', edge: '#2e2e34', edgeStrong: '#4b4b54' };
  it('10. land and sea: real passes in light and dark; the sunken token as the sea fails in dark', () => {
    for (const t of [tokens, dark]) expect(seaViolations(mapStyle({ tokens: t, basemap: { pmtiles: '/w.pmtiles' }, layers: [] }))).toEqual([]);
    const planted = clone(mapStyle({ tokens: dark, basemap: { pmtiles: '/w.pmtiles' }, layers: [] }));
    (planted.layers[0].paint as Record<string, unknown>)['background-color'] = dark.sunken;
    (planted.layers.find((l) => l.id === 'basemap-water')!.paint as Record<string, unknown>)['fill-color'] = dark.sunken;
    expect(seaViolations(planted).some((v) => v.startsWith('land #1f1f23 and sea #202024'))).toBe(true);
    const plantedLakes = clone(mapStyle({ tokens: dark, basemap: { pmtiles: '/w.pmtiles' }, layers: [] }));
    (plantedLakes.layers.find((l) => l.id === 'basemap-water')!.paint as Record<string, unknown>)['fill-color'] = dark.surface;
    expect(seaViolations(plantedLakes)).toHaveLength(1);
    // Contrast alone is not enough: a sea lighter than the land reads as land.
    const plantedLight = clone(mapStyle({ tokens: dark, basemap: { pmtiles: '/w.pmtiles' }, layers: [] }));
    (plantedLight.layers[0].paint as Record<string, unknown>)['background-color'] = '#2e2e34';
    (plantedLight.layers.find((l) => l.id === 'basemap-water')!.paint as Record<string, unknown>)['fill-color'] = '#2e2e34';
    expect(seaViolations(plantedLight)).toEqual(['the sea #2e2e34 is not darker than the land #1f1f23']);
  });
});
