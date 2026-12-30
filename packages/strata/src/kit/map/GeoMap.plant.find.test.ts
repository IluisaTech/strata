/**
 * Planted regressions, Find and the dense click: each guard passes on the
 * real code and fails on a copy with the regression planted.
 * 22. A click picks the nearest feature, not the first one listed.
 * 23. A click on several features lists them all (none hidden behind the nearest).
 * 24. Find matches the layer's `search` words, not the name alone.
 * 25. Find keys results by row key: two features with one name are both found, apart.
 */
import { describe, expect, it } from 'vitest';
import { findFeatures, prepareLayers, type GeoMapLayer, type PreparedLayer } from './model';
import { pickAt, type Placed } from './camera';

const placed: Placed[] = [
  { layer: 'f', key: 'far', name: 'AAL1', x: 110, y: 100 },
  { layer: 'f', key: 'near', name: 'ZZZ9', x: 101, y: 100 },
  { layer: 'f', key: 'mid', name: 'MMM5', x: 105, y: 104 },
  { layer: 'f', key: 'out', name: 'OUT', x: 160, y: 100 },
];

describe('planted: Find and the dense click', () => {
  /** Guard 22: the first feature chosen; violation when it is not the nearest. */
  const notNearest = (pick: typeof pickAt) => pick(placed, 100, 100).features[0]?.key !== 'near';
  it('22. nearest: real passes; a copy that takes them in name order fails', () => {
    expect(notNearest(pickAt)).toBe(false);
    expect(notNearest((p, x, y, r) => { const h = pickAt(p, x, y, r); return { ...h, features: [...h.features].sort((a, b) => a.name.localeCompare(b.name)) }; })).toBe(true);
  });

  /** Guard 23: three within reach; violation when fewer are offered. */
  const hidesSome = (pick: typeof pickAt) => pick(placed, 100, 100).features.length !== 3;
  it('23. all within reach: real passes; a copy that offers only the nearest fails', () => {
    expect(hidesSome(pickAt)).toBe(false);
    expect(hidesSome((p, x, y, r) => { const h = pickAt(p, x, y, r); return { ...h, features: h.features.slice(0, 1) }; })).toBe(true);
  });

  const fleet = [
    { id: 'a', call: 'Speedbird 12', reg: 'G-XWBA', lon: 0, lat: 51 },
    { id: 'b', call: 'Speedbird 12', reg: 'G-STBA', lon: 2, lat: 49 },
  ];
  const layers = [{ id: 'f', kind: 'points', label: 'Flights', data: fleet, name: (p: { call: string }) => p.call, search: (p: { reg: string }) => p.reg }] as GeoMapLayer[];

  /** Guard 24: a registration that is not in the name; violation when it finds nothing. */
  const missesSearchWords = (find: typeof findFeatures) => find(prepareLayers(layers), 'g-stba').found.length !== 1;
  it('24. search words: real passes; a copy that matches names only fails', () => {
    expect(missesSearchWords(findFeatures)).toBe(false);
    const namesOnly: typeof findFeatures = (prepared, q, limit) => findFeatures(prepared.map((p): PreparedLayer => ({ ...p, rows: p.rows.map(({ search: _s, ...r }) => r) })), q, limit);
    expect(missesSearchWords(namesOnly)).toBe(true);
  });

  /** Guard 25: two flights with one callsign; violation when they are not both found, by key. */
  const merges = (find: typeof findFeatures) => find(prepareLayers(layers), 'speedbird').found.map((f) => f.key).sort().join() !== 'a,b';
  it('25. by key: real passes; a copy that keys results by name fails', () => {
    expect(merges(findFeatures)).toBe(false);
    const byName: typeof findFeatures = (prepared, q, limit) => {
      const r = findFeatures(prepared, q, limit);
      const seen = new Map(r.found.map((f) => [f.name, { ...f, key: f.name }]));
      return { ...r, found: [...seen.values()] };
    };
    expect(merges(byName)).toBe(true);
  });
});
