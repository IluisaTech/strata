/**
 * Planted regressions, areas by id: each guard passes on the real code and
 * fails on a copy with the regression planted.
 * 50. Join by id, unmatched both ways: a shape with no row is "No data" (not
 *     the lowest class), and a row with no shape is counted, not dropped.
 * 51. A new value never sends geometry again: the structure key (and so the
 *     style and the source) is the same across values.
 * 52. Zoom levels: every engine layer of an areas layer carries its zoom
 *     range (a pattern layer left without it would draw counties at zoom 2).
 * 53. The keyboard walk goes the way of the arrow (not to the nearest button
 *     in any direction).
 * 54. A pattern per class, and "No data" its own: each class's pattern layer
 *     shows only where the state is that class.
 * 55. Time: the classes are made over every step, so a class means the same
 *     as the slider moves.
 */
import { describe, expect, it } from 'vitest';
import { PATTERNS, classify, prepareLayer, prepareLayers, type CanvasLayer, type GeoMapAreaEntry, type GeoMapAreasLayer, type LonLat, type PreparedLayer } from './model';
import { AREA_CLASS, mapStyle, parsePatternName, type MapTokens, type StyleDoc } from './style';
import { structureKey, walkTo, type WalkDir } from './camera';

const T: MapTokens = {
  canvas: '#ffffff', surface: '#fafafa', sunken: '#f0f0f0', edge: '#e0e0e0', edgeStrong: '#a0a0a0', ink: '#111111', inkMuted: '#666666',
  series: ['#3366cc', '#dd8844', '#8844cc', '#cc4488', '#44aacc', '#aa8833', '#7788aa', '#cc6666'], tones: {}, selected: '#111111',
};
const INDEX: GeoMapAreaEntry[] = Array.from({ length: 300 }, (_, i) => ({ id: `c${i}`, name: `County ${i}`, at: [-100 + (i % 20), 30 + Math.floor(i / 20)] as LonLat }));
interface Row { id: string; m: number[] }
const ROWS: Row[] = INDEX.slice(0, 280).map((e, i) => ({ id: e.id, m: [i, i * 2, i * 3 + (i % 4 ? 0 : 400)] }));
const counties = (extra: Partial<GeoMapAreasLayer<Row>> = {}): GeoMapAreasLayer<Row> => ({
  kind: 'areas', id: 'counties', label: 'Counties', data: [...ROWS, { id: 'gone', m: [1, 1, 1] }], rowId: (r) => r.id, value: (r, s) => r.m[s ?? 0], classes: 5,
  shapes: { pmtiles: '/us.pmtiles', sourceLayer: 'counties', idProperty: 'GEOID', index: INDEX }, ...extra,
});

describe('planted: areas by id', () => {
  /** Guard 50: violation when a shape with no row is classed, or an unmatched row goes uncounted. */
  const joinBroken = (prep: (l: GeoMapAreasLayer<Row>) => PreparedLayer) => {
    const p = prep(counties());
    return !(p.canvas.areas!.state.c290 === -1 && p.noData === 20 && p.unmatched?.count === 1 && /1 row matches no area/.test(p.summary));
  };
  it('50. join: real passes; a copy that classes no-data shapes as the lowest, or drops unmatched rows, fails', () => {
    expect(joinBroken((l) => prepareLayer(l))).toBe(false);
    const lowest = (l: GeoMapAreasLayer<Row>) => { const p = prepareLayer(l); const state = Object.fromEntries(Object.entries(p.canvas.areas!.state).map(([k, c]) => [k, Math.max(0, c)])); return { ...p, canvas: { ...p.canvas, areas: { ...p.canvas.areas!, state } } }; };
    const dropped = (l: GeoMapAreasLayer<Row>) => { const p = prepareLayer(l); return { ...p, unmatched: undefined, summary: p.summary.replace(/; 1 row matches no area.*/, '') }; };
    expect(joinBroken(lowest)).toBe(true);
    expect(joinBroken(dropped)).toBe(true);
  });

  /** Guard 51: violation when two values of the same shapes make different structure keys. */
  const reloads = (key: (l: CanvasLayer) => unknown) => {
    const [a] = prepareLayers([counties()], undefined, { step: 0, count: 3 });
    const [b] = prepareLayers([counties()], undefined, { step: 2, count: 3 });
    return key(a.canvas) !== key(b.canvas) || a.canvas.collection !== b.canvas.collection;
  };
  it('51. values keep the structure: real passes; a copy keyed on the values (or by the layer object) fails', () => {
    expect(reloads(structureKey)).toBe(false);
    expect(reloads((l) => JSON.stringify({ ...l, collection: null }))).toBe(true);
    expect(reloads((l) => l)).toBe(true);
  });

  /** Guard 52: violation when any engine layer of a zoom-limited areas layer lacks its range. */
  const leaks = (style: (c: CanvasLayer[]) => StyleDoc) => {
    const p = prepareLayer(counties({ minZoom: 4 }));
    return style([p.canvas]).layers.filter((l) => l.id.startsWith('counties-')).some((l) => l.minzoom !== 4);
  };
  it('52. zoom levels: real passes; a copy whose pattern layers lose the range fails', () => {
    const real = (c: CanvasLayer[]) => mapStyle({ tokens: T, basemap: 'none', layers: c });
    expect(leaks(real)).toBe(false);
    const planted = (c: CanvasLayer[]) => { const s = real(c); return { ...s, layers: s.layers.map((l) => (/-pattern-/.test(l.id) ? (({ minzoom: _m, ...rest }) => rest)(l) as typeof l : l)) }; };
    expect(leaks(planted)).toBe(true);
  });

  /** Guard 53: violation when the walk leaves the arrow's way. */
  const strays = (walk: (from: { x: number; y: number }, others: { x: number; y: number }[], dir: WalkDir) => number) => {
    const others = [{ x: 90, y: 100 }, { x: 160, y: 100 }];
    return walk({ x: 100, y: 100 }, others, 'right') !== 1;
  };
  it('53. the arrow walk: real passes; a copy that goes to the nearest in any direction fails', () => {
    expect(strays(walkTo)).toBe(false);
    const nearest = (from: { x: number; y: number }, others: { x: number; y: number }[]) => others.reduce((b, o, i) => (Math.hypot(o.x - from.x, o.y - from.y) < Math.hypot(others[b].x - from.x, others[b].y - from.y) ? i : b), 0);
    expect(strays(nearest)).toBe(true);
  });

  /** Guard 54: violation when a class's pattern layer is not tied to that class, patterns repeat, or "No data" has none. */
  const blurred = (style: (c: CanvasLayer[]) => StyleDoc) => {
    const p = prepareLayer(counties());
    const s = style([p.canvas]);
    const pats = s.layers.filter((l) => /^counties-pattern-/.test(l.id));
    const kinds = pats.map((l) => parsePatternName((l.paint as Record<string, string>)['fill-pattern'])?.kind);
    const tied = pats.every((l) => {
      const op = JSON.stringify((l.paint as Record<string, unknown>)['fill-opacity']);
      const k = l.id.slice('counties-pattern-'.length);
      return k === 'none' ? op === JSON.stringify(['case', ['<', AREA_CLASS, 0], 1, 0]) : op === JSON.stringify(['case', ['==', AREA_CLASS, Number(k)], 1, 0]);
    });
    return !(tied && new Set(kinds).size === pats.length && pats.length === p.classes!.count && kinds.includes('no-data') && kinds.every((k, i) => k === 'no-data' || k === PATTERNS[i + 1]));
  };
  it('54. pattern per class: real passes; a copy that draws every pattern at once, or none for no data, fails', () => {
    const real = (c: CanvasLayer[]) => mapStyle({ tokens: T, basemap: 'none', layers: c });
    expect(blurred(real)).toBe(false);
    const always = (c: CanvasLayer[]) => { const s = real(c); return { ...s, layers: s.layers.map((l) => (/-pattern-/.test(l.id) ? { ...l, paint: { ...(l.paint as object), 'fill-opacity': 1 } } : l)) }; };
    const noNone = (c: CanvasLayer[]) => { const s = real(c); return { ...s, layers: s.layers.filter((l) => !l.id.endsWith('-pattern-none')) }; };
    expect(blurred(always)).toBe(true);
    expect(blurred(noNone)).toBe(true);
  });

  /** Guard 55: violation when the classes differ between steps. */
  const drifts = (prep: (step: number) => PreparedLayer) => JSON.stringify(prep(0).classes) !== JSON.stringify(prep(2).classes);
  it('55. time: real passes; a copy that classes each step on its own fails', () => {
    expect(drifts((step) => prepareLayers([counties()], undefined, { step, count: 3 })[0])).toBe(false);
    const perStep = (step: number) => {
      const p = prepareLayers([counties()], undefined, { step, count: 3 })[0];
      return { ...p, classes: classify(ROWS.map((r) => r.m[step]), 'quantile', 5) };
    };
    expect(drifts(perStep)).toBe(true);
  });
});
