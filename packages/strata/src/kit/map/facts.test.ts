/** The words a screen reader gets in place of a table: a feature's values, and what the view holds. */
import { describe, expect, it } from 'vitest';
import { prepareLayers, type GeoMapLayer } from './model';
import { inViewWords, Nearest, rowFacts, SUMMARY_NAMES } from './facts';

describe('rowFacts', () => {
  it('reads a point\'s altitude and shade, its own columns, and says when it has no location', () => {
    const [p] = prepareLayers([{
      id: 'f', kind: 'points', label: 'Flights', name: (r: { n: string }) => r.n,
      data: [{ n: 'A', lon: 1, lat: 2, alt: 11280.4, v: 0.5, gate: 'B12' }, { n: 'B', lon: null, lat: null, alt: null, v: null, gate: '' }],
      altitude: (r: { alt: number | null }) => r.alt, color: { value: (r: { v: number | null }) => r.v, label: 'Load' },
      columns: [{ key: 'gate', header: 'Gate', value: (r: { gate: string }) => r.gate }],
    } as unknown as GeoMapLayer]);
    const byName = Object.fromEntries(p.rows.map((r) => [r.name, rowFacts(p, r)]));
    expect(byName.A).toBe('Load 0.5, altitude 11,280 m, gate B12');
    expect(byName.B).toBe('No location');
  });
});

describe('the in-view summary', () => {
  it('says each layer\'s count and the names nearest the centre, nearest first, at most SUMMARY_NAMES', () => {
    const n = new Nearest([0, 0]);
    for (let i = 10; i >= 1; i--) n.add(`P${i}`, [i, 0]);
    expect(n.names()).toEqual(['P1', 'P2', 'P3', 'P4', 'P5'].slice(0, SUMMARY_NAMES));
    expect(inViewWords({ counts: [{ label: 'Flights', count: 1212 }, { label: 'Airports', count: 0 }], nearest: n.names().slice(0, 2) }))
      .toBe('In view: Flights 1,212. Nearest the centre: P1, P2.');
    expect(inViewWords({ counts: [], nearest: [] })).toBe('Nothing in view.');
  });

  it('measures across the antimeridian the short way', () => {
    const n = new Nearest([179, 0], 1);
    n.add('West of the line', [-179.5, 0]);
    n.add('Far east', [170, 0]);
    expect(n.names()).toEqual(['West of the line']);
  });
});
