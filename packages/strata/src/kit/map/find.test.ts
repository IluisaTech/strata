/**
 * Find and the dense click, pure: how a query matches a row (names and the
 * layer's `search` words), the results across layers, and what a click in a
 * dense live view is on (300 moving points, placed where the motion draws
 * them, picked within the hit radius, nearest first).
 */
import { describe, expect, it } from 'vitest';
import { findFeatures, FIND_LIMIT, fold, matchScore, prepareLayers, type GeoMapLayer } from './model';
import { HIT_RADIUS, pickAt, type Placed } from './camera';
import { MotionLayer } from './motion';

interface Plane { id: string; call: string; reg: string; lon: number | null; lat: number | null; hd: number; sp: number }
const planes: Plane[] = [
  { id: 'a', call: 'BAW12', reg: 'G-XWBA', lon: -0.4, lat: 51.4, hd: 90, sp: 220 },
  { id: 'b', call: 'DLH4', reg: 'D-AIXA', lon: 8.5, lat: 50, hd: 180, sp: 200 },
  { id: 'c', call: 'BAW120', reg: 'G-STBA', lon: 2, lat: 49, hd: 0, sp: 200 },
  { id: 'd', call: 'AFR9', reg: 'F-GSQA', lon: null, lat: null, hd: 0, sp: 0 },
];
const layers = [
  { id: 'f', kind: 'points', label: 'Flights', data: planes, name: (p: Plane) => p.call, search: (p: Plane) => [p.reg], position: (p: Plane) => (p.lon === null ? null : [p.lon, p.lat]) },
  { id: 'h', kind: 'points', label: 'Airports', data: [{ id: 'zrh', name: 'Zürich', lon: 8.5, lat: 47.4 }], name: (p: { name: string }) => p.name },
] as GeoMapLayer[];

describe('find', () => {
  it('folds case, accents and spaces', () => {
    expect(fold('  Zürich   HBF ')).toBe('zurich hbf');
  });

  it('scores a whole word over a start over a middle; every query word must match', () => {
    expect(matchScore({ name: 'BAW12' }, 'baw12')).toBe(3);
    expect(matchScore({ name: 'BAW120' }, 'baw12')).toBe(2);
    expect(matchScore({ name: 'XBAW12' }, 'baw12')).toBe(1);
    expect(matchScore({ name: 'BAW12', search: 'g-xwba' }, 'baw xwba')).toBe(2);
    expect(matchScore({ name: 'BAW12' }, 'baw dlh')).toBe(0);
    expect(matchScore({ name: 'BAW12' }, '   ')).toBe(0);
  });

  it('finds by name or search words across layers, best first', () => {
    const prepared = prepareLayers(layers);
    expect(findFeatures(prepared, 'baw12').found.map((f) => f.name)).toEqual(['BAW12', 'BAW120']);
    expect(findFeatures(prepared, 'g-stba').found).toEqual([{ layer: 'f', key: 'c', name: 'BAW120', layerLabel: 'Flights', located: true }]);
    expect(findFeatures(prepared, 'zurich').found.map((f) => f.layer)).toEqual(['h']);
    // A row with no location is found too, and says so.
    expect(findFeatures(prepared, 'afr9').found).toEqual([{ layer: 'f', key: 'd', name: 'AFR9', layerLabel: 'Flights', located: false }]);
    expect(findFeatures(prepared, '').found).toEqual([]);
  });

  it('lists at most FIND_LIMIT and counts the rest', () => {
    const many = Array.from({ length: FIND_LIMIT + 7 }, (_, i) => ({ id: `p${i}`, call: `UAL${i}`, reg: '', lon: 0, lat: 0, hd: 0, sp: 0 }));
    const r = findFeatures(prepareLayers([{ ...layers[0], data: many } as GeoMapLayer]), 'ual');
    expect(r.found).toHaveLength(FIND_LIMIT);
    expect(r.more).toBe(7);
  });
});

describe('a click in a dense live view (300 moving points)', () => {
  // 300 aircraft: 290 spread over a 20° box, 10 bunched within a few km of one spot.
  const fleet = Array.from({ length: 300 }, (_, i) => {
    const bunched = i < 10;
    return {
      id: `p${i}`, call: `FL${String(i).padStart(3, '0')}`,
      lon: bunched ? 2 + (i % 5) * 0.004 : -8 + ((i * 37) % 200) / 10,
      lat: bunched ? 48 + Math.floor(i / 5) * 0.004 : 40 + ((i * 53) % 200) / 10,
      hd: (i * 29) % 360, sp: 230,
    };
  });
  const layer = prepareLayers([{
    id: 'f', kind: 'points', label: 'Flights', source: { load: () => fleet }, name: (p: { call: string }) => p.call,
    motion: { heading: (p: { hd: number }) => p.hd, speed: (p: { sp: number }) => p.sp },
  } as GeoMapLayer], () => undefined, undefined, () => fleet)[0];

  // Where the motion draws each point 3 s after the fix, on a 1280 px wide frame at about zoom 5.
  const t0 = Date.now();
  const motion = new MotionLayer(layer.canvas.motion!.maxExtrapolateMs);
  motion.ingest(layer.canvas.collection.features, t0, false);
  motion.frame(t0 + 3000, false);
  const pxPerDeg = 1280 / 22;
  const project = ([lon, lat]: [number, number]) => ({ x: (lon + 9) * pxPerDeg, y: (62 - lat) * pxPerDeg });
  const placed: Placed[] = [...motion.keys()].map((k) => {
    const g = motion.get(k)!;
    return { layer: 'f', key: k, name: g.props._n, ...project(g.p) };
  });

  it('a click on the bunch lists every point within reach, nearest first', () => {
    expect(placed).toHaveLength(300);
    const spot = project([2.008, 48.004]);
    const hit = pickAt(placed, spot.x, spot.y);
    expect(hit.features.length).toBeGreaterThan(1);
    const d = hit.features.map((f) => Math.hypot(f.x - spot.x, f.y - spot.y));
    expect(d.every((x) => x <= HIT_RADIUS)).toBe(true);
    expect([...d].sort((a, b) => a - b)).toEqual(d);
    // Nothing within reach is left out.
    expect(hit.features.length).toBe(placed.filter((p) => Math.hypot(p.x - spot.x, p.y - spot.y) <= HIT_RADIUS).length);
  });

  it('a click on a lone point picks that one; a click on nothing picks nothing', () => {
    const lone = placed.find((p) => placed.every((q) => q === p || Math.hypot(q.x - p.x, q.y - p.y) > 2 * HIT_RADIUS))!;
    expect(lone).toBeTruthy();
    const hit = pickAt(placed, lone.x + 4, lone.y - 3);
    expect(hit.features.map((f) => f.key)).toEqual([lone.key]);
    expect(pickAt(placed, -500, -500).features).toEqual([]);
  });

  it('a cluster is picked only when no feature is under the click', () => {
    const withCluster: Placed[] = [{ layer: 'c', key: 'cluster-1', name: 'Sites: 40 places here', x: 10, y: 10, cluster: true }, { layer: 'c', key: 's1', name: 'S1', x: 14, y: 10 }];
    expect(pickAt(withCluster, 10, 10).features.map((f) => f.key)).toEqual(['s1']);
    expect(pickAt(withCluster.slice(0, 1), 10, 10)).toMatchObject({ features: [], cluster: { key: 'cluster-1' } });
  });
});
