import { describe, expect, it } from 'vitest';
import { alignBoxes, distributeBoxes, tidyBoxes, findShapes, type ArrangeItem, type Shape } from './index';

const item = (id: string, x: number, y: number, w = 100, h = 50): ArrangeItem => ({ id, box: { x, y, w, h } });
const apply = (items: ArrangeItem[], moves: Record<string, { dx: number; dy: number }>) =>
  Object.fromEntries(items.map((i) => [i.id, { x: i.box.x + (moves[i.id]?.dx ?? 0), y: i.box.y + (moves[i.id]?.dy ?? 0) }]));

describe('align, distribute, tidy up', () => {
  const items = [item('a', 0, 0), item('b', 40, 100, 200, 80), item('c', 300, 30, 60, 60)];
  it('aligns edges and centres to the selection box, moving only what is off the line', () => {
    expect(apply(items, alignBoxes(items, 'left'))).toEqual({ a: { x: 0, y: 0 }, b: { x: 0, y: 100 }, c: { x: 0, y: 30 } });
    expect(alignBoxes(items, 'left').a).toBeUndefined();
    const right = apply(items, alignBoxes(items, 'right'));
    expect(right.a.x + 100).toBe(360);
    expect(right.b.x + 200).toBe(360);
    const mid = apply(items, alignBoxes(items, 'vcenter'));
    expect(mid.a.y + 25).toBe(90);
    expect(mid.b.y + 40).toBe(90);
    expect(apply(items, alignBoxes(items, 'bottom')).c.y + 60).toBe(180);
    expect(apply(items, alignBoxes(items, 'top')).b.y).toBe(0);
    expect(apply(items, alignBoxes(items, 'hcenter')).c.x + 30).toBe(180);
    expect(alignBoxes([items[0]], 'left')).toEqual({});
  });
  it('distributes with equal gaps, ends fixed, needs three', () => {
    const row = [item('a', 0, 0), item('b', 130, 0, 50), item('c', 400, 0)];
    const out = apply(row, distributeBoxes(row, 'x'));
    expect(out.a.x).toBe(0);
    expect(out.c.x).toBe(400);
    // Gaps: (500 - 250) / 2 = 125 each.
    expect(out.b.x).toBe(225);
    expect(distributeBoxes(row.slice(0, 2), 'x')).toEqual({});
    const col = [item('a', 0, 0), item('b', 0, 60), item('c', 0, 300)];
    expect(apply(col, distributeBoxes(col, 'y')).b.y).toBe(150);
  });
  it('tidies a ragged 2x3 into a grid with one gap, anchored top-left, in reading order', () => {
    const ragged = [item('a', 0, 0), item('b', 150, 12), item('c', 290, -8), item('d', 5, 110), item('e', 160, 95), item('f', 300, 120)];
    const out = apply(ragged, tidyBoxes(ragged));
    const xs = (ids: string[]) => ids.map((i) => out[i].x);
    const ys = (ids: string[]) => ids.map((i) => out[i].y);
    expect(new Set(ys(['a', 'b', 'c'])).size).toBe(1);
    expect(new Set(ys(['d', 'e', 'f'])).size).toBe(1);
    expect(xs(['a', 'b', 'c'])).toEqual(xs(['d', 'e', 'f']));
    const gapX = out.b.x - (out.a.x + 100);
    expect(out.c.x - (out.b.x + 100)).toBe(gapX);
    expect(out.d.y - (out.a.y + 50)).toBe(gapX);
    expect(Math.min(...Object.values(out).map((p) => p.x))).toBe(0);
    expect(Math.min(...Object.values(out).map((p) => p.y))).toBe(-8);
    // Tidy is idempotent.
    const again = ragged.map((i) => item(i.id, out[i.id].x, out[i.id].y));
    expect(tidyBoxes(again)).toEqual({});
  });
});

describe('find on the board', () => {
  const s = (id: string, type: Shape['type'], text: string, x: number, y: number): Shape =>
    ({ id, type, text, x, y, w: 100, h: 50, page: 'p', parent: null, index: 'a0', rot: 0, locked: false });
  it('matches text case- and accent-blind, in reading order, skipping drawings', () => {
    const shapes = [s('2', 'geo', 'Retry later', 300, 10), s('1', 'sticky', 'RÉSUMÉ retry', 0, 0), s('3', 'draw', 'retry', 0, 0), s('4', 'text', 'nothing', 0, 500), s('5', 'frame', 'retry zone', 0, 400)];
    expect(findShapes(shapes, 'retry')).toEqual(['1', '2', '5']);
    expect(findShapes(shapes, 'resume')).toEqual(['1']);
    expect(findShapes(shapes, '  ')).toEqual([]);
  });
});
