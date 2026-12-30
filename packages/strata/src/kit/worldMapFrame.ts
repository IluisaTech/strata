/**
 * The map's frame, apart from the canvas so it can be tested and named without
 * drawing. Imported only by `WorldMapCanvas` (the lazy chunk) and tests — never
 * by the light `WorldMap` wrapper, which would pull d3 into whatever imports it.
 *
 * The map is a dot matrix: Equal Earth centred on 10° E, 960 units wide, cropped to
 * latitudes −56°…80°. The land dots are precomputed (`worldMap/worldDots.ts`,
 * from `worldMap/gen-dots.mjs`); the projection here only places pins and
 * reads a clicked point back.
 */
import { geoEqualEarth, type GeoProjection } from 'd3-geo';
import { DOT_MAP } from './worldMap/worldDots';

/** The projection, by name. */
export const MAP_PROJECTION = 'equal-earth' as const;
/** The latitudes the frame keeps, south to north. */
export const MAP_LATITUDES: readonly [number, number] = [DOT_MAP.latitudes[0], DOT_MAP.latitudes[1]];
/** The frame's width and height, in map units. */
export const MAP_WIDTH = DOT_MAP.width;
export const MAP_HEIGHT = DOT_MAP.height;

/** The projection the dots were generated with. Pure, so a test can check it without drawing. */
export function flatFrame(): { projection: GeoProjection; width: number; height: number } {
  const projection = geoEqualEarth()
    .rotate([DOT_MAP.rotate, 0])
    .scale(DOT_MAP.scale)
    .translate([DOT_MAP.translate[0], DOT_MAP.translate[1]]);
  return { projection, width: DOT_MAP.width, height: DOT_MAP.height };
}

/** One `[x, y, width, height]` view box in map units. */
export type ViewBox = readonly [number, number, number, number];

/**
 * The view box that frames the given points ("Fitted to the places shown"):
 * padded, never narrower than `minWidth` units, kept at the full map's aspect
 * where the frame allows, and clamped inside the map.
 */
export function fitBox(points: ReadonlyArray<readonly [number, number]>, { pad = 56, minWidth = 240 } = {}): ViewBox {
  const W = DOT_MAP.width;
  const H = DOT_MAP.height;
  if (points.length === 0) return [0, 0, W, H];
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  let x0 = Math.min(...xs) - pad;
  let x1 = Math.max(...xs) + pad;
  let y0 = Math.min(...ys) - pad;
  let y1 = Math.max(...ys) + pad;
  const aspect = W / H;
  let w = Math.max(minWidth, x1 - x0);
  let h = y1 - y0;
  if (w / h > aspect) h = w / aspect; else w = h * aspect;
  w = Math.min(W, w);
  h = Math.min(H, h);
  const cx = (x0 + x1) / 2;
  const cy = (y0 + y1) / 2;
  x0 = Math.max(0, Math.min(W - w, cx - w / 2));
  y0 = Math.max(0, Math.min(H - h, cy - h / 2));
  x1 = x0 + w;
  y1 = y0 + h;
  const r = (n: number) => Math.round(n * 10) / 10;
  return [r(x0), r(y0), r(x1 - x0), r(y1 - y0)];
}
