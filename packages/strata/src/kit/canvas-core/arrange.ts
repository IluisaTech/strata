/**
 * Align, distribute and tidy up (FigJam's selection bar, Lucid's Arrange): pure functions from boxes to moves.
 * The caller decides what moves as a unit (a group, a section with its contents) and applies the deltas, so the
 * same maths serves the canvas, a keyboard shortcut and an agent's tool.
 */
import type { Box } from './geometry';

export type AlignHow = 'left' | 'hcenter' | 'right' | 'top' | 'vcenter' | 'bottom';
export interface ArrangeItem { id: string; box: Box }
export type ArrangeMoves = Record<string, { dx: number; dy: number }>;

const r = (n: number) => Math.round(n);

/** Line every box up on the selection's edge or centre. Boxes already there get no entry. */
export function alignBoxes(items: readonly ArrangeItem[], how: AlignHow): ArrangeMoves {
  const out: ArrangeMoves = {};
  if (items.length < 2) return out;
  const x0 = Math.min(...items.map((i) => i.box.x));
  const x1 = Math.max(...items.map((i) => i.box.x + i.box.w));
  const y0 = Math.min(...items.map((i) => i.box.y));
  const y1 = Math.max(...items.map((i) => i.box.y + i.box.h));
  for (const { id, box: b } of items) {
    let dx = 0; let dy = 0;
    if (how === 'left') dx = x0 - b.x;
    else if (how === 'right') dx = x1 - (b.x + b.w);
    else if (how === 'hcenter') dx = (x0 + x1) / 2 - (b.x + b.w / 2);
    else if (how === 'top') dy = y0 - b.y;
    else if (how === 'bottom') dy = y1 - (b.y + b.h);
    else dy = (y0 + y1) / 2 - (b.y + b.h / 2);
    if (r(dx) || r(dy)) out[id] = { dx: r(dx), dy: r(dy) };
  }
  return out;
}

/**
 * Equal gaps between boxes along an axis (Figma's "distribute spacing"): the first and last stay put, the rest
 * move so every gap is the same. Needs three or more.
 */
export function distributeBoxes(items: readonly ArrangeItem[], axis: 'x' | 'y'): ArrangeMoves {
  const out: ArrangeMoves = {};
  if (items.length < 3) return out;
  const pos = (b: Box) => (axis === 'x' ? b.x : b.y);
  const len = (b: Box) => (axis === 'x' ? b.w : b.h);
  const sorted = [...items].sort((a, b) => pos(a.box) + len(a.box) / 2 - (pos(b.box) + len(b.box) / 2) || (a.id < b.id ? -1 : 1));
  const start = pos(sorted[0].box);
  const end = Math.max(...sorted.map((i) => pos(i.box) + len(i.box)));
  const total = sorted.reduce((n, i) => n + len(i.box), 0);
  const gap = (end - start - total) / (sorted.length - 1);
  let at = start;
  for (const { id, box } of sorted) {
    const d = r(at - pos(box));
    if (d) out[id] = axis === 'x' ? { dx: d, dy: 0 } : { dx: 0, dy: d };
    at += len(box) + gap;
  }
  return out;
}

/**
 * FigJam's "Tidy up": the boxes fall into a grid of the rows and columns they already roughly form (rows by
 * centre height, in reading order), with one gap everywhere (the median of the current gaps, else 40), anchored
 * at the selection's top-left. Columns are as wide as their widest box and boxes centre in their cell, so mixed
 * sizes still line up.
 */
export function tidyBoxes(items: readonly ArrangeItem[]): ArrangeMoves {
  const out: ArrangeMoves = {};
  if (items.length < 2) return out;
  const cy = (b: Box) => b.y + b.h / 2;
  const byY = [...items].sort((a, b) => cy(a.box) - cy(b.box) || a.box.x - b.box.x || (a.id < b.id ? -1 : 1));
  // Rows: a box joins the current row when its centre is within half the row's tallest box.
  const rows: ArrangeItem[][] = [];
  for (const it of byY) {
    const row = rows[rows.length - 1];
    if (row) {
      const mid = row.reduce((n, i) => n + cy(i.box), 0) / row.length;
      const tall = Math.max(...row.map((i) => i.box.h), it.box.h);
      if (Math.abs(cy(it.box) - mid) <= tall / 2) { row.push(it); continue; }
    }
    rows.push([it]);
  }
  for (const row of rows) row.sort((a, b) => a.box.x - b.box.x || (a.id < b.id ? -1 : 1));
  // A single row of many, or a single column, keeps its shape; otherwise the grid is as wide as the widest row.
  const cols = Math.max(...rows.map((row) => row.length));
  const gaps: number[] = [];
  for (const row of rows) for (let i = 1; i < row.length; i++) gaps.push(row[i].box.x - (row[i - 1].box.x + row[i - 1].box.w));
  for (let i = 1; i < rows.length; i++) {
    gaps.push(Math.min(...rows[i].map((x) => x.box.y)) - Math.max(...rows[i - 1].map((x) => x.box.y + x.box.h)));
  }
  const positive = gaps.filter((g) => g > 0).sort((a, b) => a - b);
  const gap = positive.length ? r(positive[Math.floor(positive.length / 2)]) : 40;
  const colW = Array.from({ length: cols }, (_, c) => Math.max(0, ...rows.map((row) => row[c]?.box.w ?? 0)));
  const rowH = rows.map((row) => Math.max(...row.map((i) => i.box.h)));
  const x0 = Math.min(...items.map((i) => i.box.x));
  const y0 = Math.min(...items.map((i) => i.box.y));
  let y = y0;
  rows.forEach((row, ri) => {
    let x = x0;
    row.forEach((it, c) => {
      const nx = x + (colW[c] - it.box.w) / 2;
      const ny = y + (rowH[ri] - it.box.h) / 2;
      const dx = r(nx - it.box.x); const dy = r(ny - it.box.y);
      if (dx || dy) out[it.id] = { dx, dy };
      x += colW[c] + gap;
    });
    y += rowH[ri] + gap;
  });
  return out;
}
