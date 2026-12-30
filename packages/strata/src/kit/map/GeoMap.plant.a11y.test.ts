/**
 * Planted regressions, the map with no table on screen: each guard passes on
 * the real code and fails on a copy with the regression planted.
 * 32. The in-view summary names the features nearest the centre, not the
 *     first ones in the data.
 * 33. A chosen feature is said with its values (a moving point's heading and
 *     speed, a link's ends by name), not its name alone.
 */
import { describe, expect, it } from 'vitest';
import { prepareLayers, type GeoMapLayer } from './model';
import { inViewWords, Nearest, rowFacts } from './facts';

describe('planted: the map with no table on screen', () => {
  const centre: [number, number] = [0, 51];
  const data: [string, [number, number]][] = [['Far', [20, 60]], ['Mid', [3, 50]], ['Near', [0.2, 51.1]], ['Farther', [-40, 10]]];
  /** Guard 32: violation when the summary's first name is not the nearest. */
  const notNearest = (Make: typeof Nearest) => {
    const n = new Make(centre, 2);
    for (const [name, p] of data) n.add(name, p);
    return !inViewWords({ counts: [{ label: 'Sites', count: 4 }], nearest: n.names() }).includes('Nearest the centre: Near, Mid.');
  };
  it('32. nearest names: real passes; a copy that keeps the first ones added fails', () => {
    expect(notNearest(Nearest)).toBe(false);
    class FirstIn extends Nearest {
      private kept: string[] = [];
      add(name: string) { if (this.kept.length < 2) this.kept.push(name); }
      names() { return this.kept; }
    }
    expect(notNearest(FirstIn)).toBe(true);
  });

  const layers = [
    { id: 'f', kind: 'points', label: 'Flights', data: [{ id: 'a', call: 'DLH4', lon: 8, lat: 50, hd: 357, sp: 252 }], name: (p: { call: string }) => p.call, motion: { heading: (p: { hd: number }) => p.hd, speed: (p: { sp: number }) => p.sp } },
    { id: 'h', kind: 'points', label: 'Airports', data: [{ id: 'lhr', name: 'Heathrow', lon: -0.45, lat: 51.47 }, { id: 'jfk', name: 'Kennedy', lon: -73.78, lat: 40.64 }], name: (h: { name: string }) => h.name },
    { id: 'r', kind: 'links', label: 'Routes', of: 'h', data: [{ id: 'LJ', from: 'lhr', to: 'jfk' }], name: (r: { id: string }) => r.id },
  ] as GeoMapLayer[];
  /** Guard 33: violation when the words leave out the heading, the speed or an end's name. */
  const nameOnly = (facts: typeof rowFacts) => {
    const [f, h, r] = prepareLayers(layers);
    const names = new Map(h.rows.map((x) => [x.key, x.name]));
    const plane = facts(f, f.rows[0]);
    const link = facts(r, r.rows[0], names);
    return !(plane.includes('357°') && plane.includes('252 m/s') && link.includes('Heathrow') && link.includes('Kennedy'));
  };
  it('33. values said: real passes; a copy that says nothing past the name fails', () => {
    expect(nameOnly(rowFacts)).toBe(false);
    expect(nameOnly(() => '')).toBe(true);
  });
});
