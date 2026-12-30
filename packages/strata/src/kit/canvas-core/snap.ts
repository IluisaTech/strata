/**
 * Alignment snapping (the Figma/FigJam smart guides): a moving box's left, centre and right (top, middle, bottom)
 * snap to the same lines of nearby shapes within a threshold, and the matched lines come back as guides to draw.
 */
import type { Box } from './geometry';

export interface Guide {
  /** `x`: a vertical line at `at`, from `from` to `to` on y; `y`: a horizontal one. */
  axis: 'x' | 'y';
  at: number;
  from: number;
  to: number;
}

export interface SnapResult { dx: number; dy: number; guides: Guide[] }

const lines = (b: Box, axis: 'x' | 'y') => (axis === 'x' ? [b.x, b.x + b.w / 2, b.x + b.w] : [b.y, b.y + b.h / 2, b.y + b.h]);

function best(values: number[], targets: { v: number; box: Box }[], threshold: number): { d: number; v: number } | null {
  let out: { d: number; v: number } | null = null;
  for (const v of values) {
    for (const t of targets) {
      const d = t.v - v;
      if (Math.abs(d) <= threshold && (!out || Math.abs(d) < Math.abs(out.d))) out = { d, v: t.v };
    }
  }
  return out;
}

/** The gap between two boxes across the guide (0 when they overlap on that axis). */
function gapAcross(axis: 'x' | 'y', a: Box, b: Box): number {
  const [a0, a1, b0, b1] = axis === 'x' ? [a.y, a.y + a.h, b.y, b.y + b.h] : [a.x, a.x + a.w, b.x, b.x + b.w];
  return Math.max(0, b0 - a1, a0 - b1);
}

/** One guide from the moving box to the nearest shape on that line, never across every aligned shape on the board. */
function guidesFor(axis: 'x' | 'y', at: number, moving: Box, others: Box[]): Guide {
  const matched = others.filter((o) => lines(o, axis).some((v) => Math.abs(v - at) < 0.5));
  const nearest = matched.reduce<Box | null>((n, o) => (!n || gapAcross(axis, moving, o) < gapAcross(axis, moving, n) ? o : n), null);
  const span = [moving, ...(nearest ? [nearest] : [])].flatMap((b) => (axis === 'x' ? [b.y, b.y + b.h] : [b.x, b.x + b.w]));
  return { axis, at, from: Math.min(...span), to: Math.max(...span) };
}

/**
 * Snap a box being moved. `moving` is where it would be without snapping; `others` the boxes to align to (only
 * nearby ones matter, so pass the visible ones). `threshold` is in world units (screen px / zoom).
 */
export function snapBox(moving: Box, others: Box[], threshold: number, axes: { x?: boolean; y?: boolean } = { x: true, y: true }): SnapResult {
  const tx = others.flatMap((box) => lines(box, 'x').map((v) => ({ v, box })));
  const ty = others.flatMap((box) => lines(box, 'y').map((v) => ({ v, box })));
  const bx = axes.x === false ? null : best(lines(moving, 'x'), tx, threshold);
  const by = axes.y === false ? null : best(lines(moving, 'y'), ty, threshold);
  const dx = bx?.d ?? 0;
  const dy = by?.d ?? 0;
  const snapped = { x: moving.x + dx, y: moving.y + dy, w: moving.w, h: moving.h };
  const guides: Guide[] = [];
  if (bx) for (const v of new Set(lines(snapped, 'x').filter((v) => tx.some((t) => Math.abs(t.v - v) < 0.5)))) guides.push(guidesFor('x', v, snapped, others));
  if (by) for (const v of new Set(lines(snapped, 'y').filter((v) => ty.some((t) => Math.abs(t.v - v) < 0.5)))) guides.push(guidesFor('y', v, snapped, others));
  return { dx, dy, guides };
}

/** Snap single values (a resize edge): the nearest target line within the threshold, per axis. */
export function snapEdge(value: number, axis: 'x' | 'y', others: Box[], threshold: number): { value: number; snapped: boolean } {
  const r = best([value], others.flatMap((box) => lines(box, axis).map((v) => ({ v, box }))), threshold);
  return r ? { value: value + r.d, snapped: true } : { value, snapped: false };
}

/** Snap to a grid of `size` (when the grid is on). */
export const snapGrid = (v: number, size: number) => Math.round(v / size) * size;
