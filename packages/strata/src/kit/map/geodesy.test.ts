import { describe, expect, it } from 'vitest';
import {
  arcHeights, deadReckon, distanceKm, greatCircle, inBBox, lerpLonLat, segmentsFor, straightRoute, tileBBox, tileKey, tilesFor, unwrapPath, viewBBox, wrapLon,
} from './geodesy';
import type { LonLat } from './model';

const close = (a: number, b: number, eps = 1e-6) => expect(Math.abs(a - b)).toBeLessThan(eps);

describe('geodesy', () => {
  it('wraps longitudes into [-180, 180)', () => {
    expect(wrapLon(190)).toBe(-170);
    expect(wrapLon(-190)).toBe(170);
    expect(wrapLon(180)).toBe(-180);
    expect(wrapLon(540)).toBe(-180);
  });

  it('measures the great-circle distance (London to New York about 5570 km)', () => {
    const km = distanceKm([-0.1276, 51.5072], [-74.006, 40.7128]);
    expect(km).toBeGreaterThan(5540);
    expect(km).toBeLessThan(5600);
  });

  it('draws a great circle with exact ends, a point per 50 km, and a northern bulge London → New York', () => {
    const a: LonLat = [-0.1276, 51.5072]; const b: LonLat = [-74.006, 40.7128];
    const g = greatCircle(a, b);
    expect(g.length).toBe(segmentsFor(distanceKm(a, b)) + 1);
    expect(g[0]).toEqual(a);
    expect(g[g.length - 1]).toEqual(b);
    // The shortest way bends north of both ends (over the Atlantic, toward Greenland).
    expect(Math.max(...g.map((p) => p[1]))).toBeGreaterThan(51.5);
  });

  it('crosses the antimeridian the short way (Sydney → Los Angeles never steps more than 180°)', () => {
    const g = greatCircle([151.2, -33.9], [-118.2, 34]);
    for (let i = 1; i < g.length; i++) expect(Math.abs(g[i][0] - g[i - 1][0])).toBeLessThan(180);
    // Continuous: it ends past 180 east instead of jumping back across the world.
    expect(g[g.length - 1][0]).toBeGreaterThan(180);
    // The last point, wrapped, is still Los Angeles.
    close(wrapLon(g[g.length - 1][0]), -118.2, 1e-9);
  });

  it('draws antipodal ends straight instead of guessing a route', () => {
    const g = greatCircle([0, 0], [180, 0]);
    expect(g).toEqual(straightRoute([0, 0], [180, 0]));
  });

  it('unwraps a path so no step exceeds 180°', () => {
    expect(unwrapPath([[170, 0], [-170, 0], [-160, 0]])).toEqual([[170, 0], [190, 0], [200, 0]]);
  });

  it('raises an arc as a half sine: zero at the ends, the apex in the middle', () => {
    const h = arcHeights(5, 1000);
    expect(h[0]).toBe(0);
    expect(h[4]).toBe(0);
    close(h[2], 1000);
    expect(arcHeights(5, 0)).toEqual([0, 0, 0, 0, 0]);
  });

  it('dead-reckons along the heading at the speed', () => {
    // 1000 m/s north for 111.2 s is about one degree of latitude.
    const p = deadReckon([10, 0], 0, 1000, 111_195);
    close(p[0], 10, 1e-6);
    close(p[1], 1, 1e-3);
    // East along the equator.
    const q = deadReckon([10, 0], 90, 1000, 111_195);
    close(q[0], 11, 1e-3);
    close(q[1], 0, 1e-9);
  });

  it('holds a point with no heading, speed or time', () => {
    expect(deadReckon([1, 2], null, 100, 1000)).toEqual([1, 2]);
    expect(deadReckon([1, 2], 90, undefined, 1000)).toEqual([1, 2]);
    expect(deadReckon([1, 2], 90, 100, 0)).toEqual([1, 2]);
  });

  it('blends two positions the short way round', () => {
    expect(lerpLonLat([170, 0], [-170, 10], 0.5)).toEqual([-180, 5]);
    expect(lerpLonLat([0, 0], [10, 10], 0.25)).toEqual([2.5, 2.5]);
  });

  it('plans the tiles of a view, refuses a cover over the cap, and wraps the antimeridian', () => {
    const t = tilesFor([-10, 40, 10, 55], 4)!;
    expect(t.length).toBeGreaterThan(0);
    for (const x of t) {
      const [w, s, e, n] = tileBBox(x);
      expect(e > -10 && w < 10 && n > 40 && s < 55).toBe(true);
    }
    expect(tilesFor([-180, -85, 180, 85], 8, 64)).toBeNull();
    const across = tilesFor([170, -10, -170, 10], 3)!;
    const xs = new Set(across.map((x) => x.x));
    expect(xs.has(0)).toBe(true);
    expect(xs.has(7)).toBe(true);
    expect(tileKey({ z: 3, x: 1, y: 2 })).toBe('3/1/2');
  });

  it('takes every column once when the bounds are wider than the world', () => {
    const t = tilesFor([-400, -60, 400, 60], 1)!;
    expect(new Set(t.map(tileKey)).size).toBe(t.length);
    expect(new Set(t.map((x) => x.x))).toEqual(new Set([0, 1]));
  });

  it('tests bounds across the antimeridian', () => {
    expect(inBBox([175, 0], [170, -10, -170, 10])).toBe(true);
    expect(inBBox([-175, 0], [170, -10, -170, 10])).toBe(true);
    expect(inBBox([0, 0], [170, -10, -170, 10])).toBe(false);
  });

  it('estimates a view: the whole width of the world when zoomed out, a small box zoomed in', () => {
    expect(viewBBox([0, 0], 0, 1024, 600)[0]).toBe(-180);
    const b = viewBBox([10, 50], 8, 1024, 600);
    expect(b[0]).toBeLessThan(10);
    expect(b[2]).toBeGreaterThan(10);
    expect(b[2] - b[0]).toBeLessThan(5);
    expect(b[1]).toBeLessThan(50);
    expect(b[3]).toBeGreaterThan(50);
  });
});
