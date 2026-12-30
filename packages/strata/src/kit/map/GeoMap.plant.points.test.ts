/**
 * Planted regressions, points by density and the follow zoom: each guard
 * passes on the real code and fails on a copy with the regression planted.
 * 26. `auto` does not flip back and forth at a threshold (slack).
 * 27. The chosen and followed points are drawn over every other layer.
 * 28. The map's own moves never zoom past what the basemap can show.
 * 29. Names beside markers never overlap each other.
 * 30. "Download CSV" defuses a cell a spreadsheet would run as a formula.
 */
import { describe, expect, it } from 'vitest';
import { prepareLayer, type GeoMapLayer, type PreparedLayer } from './model';
import { mapStyle, pointMode, targetZoom, type MapStyleInput, type MapTokens } from './style';
import { placeLabels } from './camera';
import { tablesCsv } from './GeoMap';

const light: MapTokens = {
  canvas: '#fafafa', surface: '#ffffff', sunken: '#f2f2f4', edge: '#e4e4e7', edgeStrong: '#c9c9d0', ink: '#1c1d21', inkMuted: '#5a5c65',
  selected: '#1c1d21', series: ['#2a6fc9'], tones: { success: '#1c6b4b', warning: '#8a5a00', danger: '#b42318' },
};
const pts = Array.from({ length: 800 }, (_, i) => ({ id: `p${i}`, name: `P${i}`, lon: (i % 40) - 20, lat: Math.floor(i / 40) - 10 }));
const canvas = prepareLayer({ id: 'p', kind: 'points', label: 'Planes', data: pts, name: (p: { name: string }) => p.name } as GeoMapLayer).canvas;

describe('planted: points by density, the follow zoom', () => {
  /** Guard 26: a count just under the dot line while showing dots; violation when it flips to markers. */
  const flickers = (pm: typeof pointMode) => pm(115, 'dot') !== 'dot' || pm(125, 'icon') !== 'icon';
  it('26. slack: real passes; a copy with no slack fails', () => {
    expect(flickers(pointMode)).toBe(false);
    expect(flickers((n) => pointMode(n))).toBe(true);
  });

  /** Guard 27: two layers, a point of the first followed; violation when anything is drawn over its focus layer. */
  const input: MapStyleInput = { tokens: light, basemap: 'none', layers: [canvas, { ...canvas, id: 'q' }], modes: { p: 'cluster', q: 'density' }, follow: { layer: 'p', key: 'p7' } };
  const buried = (style: typeof mapStyle) => style(input).layers.at(-1)!.id !== 'p-focus';
  it('27. on top: real passes; a copy that draws the focus with its own layer fails', () => {
    expect(buried(mapStyle)).toBe(false);
    const inPlace: typeof mapStyle = (i) => {
      const s = mapStyle(i);
      const focus = s.layers.filter((l) => l.id.endsWith('-focus'));
      const rest = s.layers.filter((l) => !l.id.endsWith('-focus'));
      const at = rest.findIndex((l) => l.id === 'p-points');
      return { ...s, layers: [...rest.slice(0, at + 1), ...focus, ...rest.slice(at + 1)] };
    };
    expect(buried(inPlace)).toBe(true);
  });

  /** Guard 28: following from zoom 12 over a basemap that stops at 5 (cap 7); violation past the cap. */
  const pastCap = (tz: typeof targetZoom) => tz(12, 6, 7) > 7 || tz(3, 12, 7) > 7;
  it('28. zoom cap: real passes; a copy that keeps any closer zoom fails', () => {
    expect(pastCap(targetZoom)).toBe(false);
    expect(pastCap((current, want) => Math.max(current, want))).toBe(true);
  });

  /** Guard 29: a dense row of markers; violation when two kept names overlap. */
  const row = Array.from({ length: 30 }, (_, i) => ({ x: 20 + i * 14, y: 100 + (i % 3) * 6, name: `FLIGHT${i}` }));
  const overlaps = (place: typeof placeLabels) => {
    const keep = place(row, 800, 400);
    const boxes = row.flatMap((p, i) => (keep[i] ? [[p.x + 9, p.y - 8, p.x + 9 + p.name.length * 6.6 + 4, p.y + 8]] : []));
    return boxes.some((a, i) => boxes.some((b, j) => i < j && a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3]));
  };
  it('29. no overlap: real passes; a copy that names every marker fails', () => {
    expect(overlaps(placeLabels)).toBe(false);
    expect(overlaps((items) => items.map(() => true))).toBe(true);
  });

  /** Guard 30: a name that starts with "="; violation when a cell starts with it unquoted. */
  const formula = [prepareLayer({ id: 's', kind: 'points', label: 'Sites', data: [{ n: '=1+1', lon: 0, lat: 0 }], name: (r: { n: string }) => r.n } as GeoMapLayer)] as PreparedLayer[];
  const runs = (csv: typeof tablesCsv) => csv(formula).split('\r\n')[1].split(',')[1].startsWith('=');
  it('30. formulas defused: real passes; a copy that writes the name as is fails', () => {
    expect(runs(tablesCsv)).toBe(false);
    expect(runs((t) => tablesCsv(t).replace(/'=/g, '='))).toBe(true);
  });
});
