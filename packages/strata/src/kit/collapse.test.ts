/**
 * The collapse rule as a pure function: the fold order, pinned items, the
 * `visible` cap and the hysteresis band (README "A row folds by its container").
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { COLLAPSE_RAIL_WIDTHS, FOLD_HYSTERESIS, PANE_COLLAPSE_BELOW, foldOrder, planFold, type FoldItem } from './collapse';

const row = (...spec: Array<[string, number, number?, boolean?]>): FoldItem[] =>
  spec.map(([key, width, priority, pinned]) => ({ key, width, priority, pinned }));

describe('foldOrder', () => {
  it('folds the lowest priority first, and the later item first between equals', () => {
    expect(foldOrder(row(['a', 1], ['b', 1, 2], ['c', 1], ['d', 1, 1]))).toEqual(['c', 'a', 'd', 'b']);
  });
  it('never lists a pinned item', () => {
    expect(foldOrder(row(['a', 1], ['p', 1, -5, true], ['b', 1]))).toEqual(['b', 'a']);
  });
});

describe('planFold', () => {
  // Four 100 px items and a 100 px pinned primary, 8 px gaps, a 28 px ⋯.
  const items = row(['a', 100, 1], ['b', 100], ['c', 100, 2], ['d', 100], ['p', 100, 0, true]);
  const all = 5 * 100 + 4 * 8; // 532

  it('folds nothing when the row fits', () => {
    expect(planFold(items, all)).toEqual([]);
  });
  it('folds in the documented order, returned in row order', () => {
    // One short: d (priority 0, later) goes first, and the ⋯ costs 28 + 8.
    expect(planFold(items, all - 1)).toEqual(['d']);
    expect(planFold(items, 400)).toEqual(['b', 'd']);
    expect(planFold(items, 260)).toEqual(['a', 'b', 'd']);
  });
  it('never folds a pinned item, even with no room at all', () => {
    expect(planFold(items, 1)).toEqual(['a', 'b', 'c', 'd']);
  });
  it('folds the `always` keys first, whatever their priority', () => {
    expect(planFold(items, all, { always: ['c'] })).toEqual(['c']);
  });
  it('unfolds only with FOLD_HYSTERESIS px to spare (no flicker on the line)', () => {
    const folded = planFold(items, all - 1);
    expect(folded).toEqual(['d']);
    // At the exact width that fits, a row that was folded stays folded…
    expect(planFold(items, all, { previous: folded })).toEqual(['d']);
    expect(planFold(items, all + FOLD_HYSTERESIS - 1, { previous: folded })).toEqual(['d']);
    // …and unfolds once there is room to spare.
    expect(planFold(items, all + FOLD_HYSTERESIS, { previous: folded })).toEqual([]);
  });
  it('folds monotonically as the container narrows', () => {
    let prev = -1;
    for (let w = 600; w >= 100; w -= 1) {
      const n = planFold(items, w).length;
      expect(n).toBeGreaterThanOrEqual(prev);
      prev = n;
    }
  });
});

describe('the documented widths', () => {
  it('match the README', () => {
    const readme = readFileSync(join(__dirname, 'README.md'), 'utf8');
    const rule = readme.split('\n').find((l) => l.startsWith('- **A row folds by its container')) ?? '';
    expect(rule).toContain(`${FOLD_HYSTERESIS} px`);
    expect(rule).toContain(`${PANE_COLLAPSE_BELOW} px`);
    expect(FOLD_HYSTERESIS).toBe(16);
    expect(PANE_COLLAPSE_BELOW).toBe(720);
    expect(COLLAPSE_RAIL_WIDTHS[0]).toBe(320);
    expect(COLLAPSE_RAIL_WIDTHS[COLLAPSE_RAIL_WIDTHS.length - 1]).toBe(1280);
  });
});

describe('planted regressions', () => {
  it('a plan that folds the primary is caught by the pinned check', () => {
    const bad = (its: FoldItem[], w: number) => planFold(its.map((i) => ({ ...i, pinned: false })), w);
    const items = row(['a', 100], ['p', 100, 0, true]);
    const primaryKept = (plan: string[]) => !plan.includes('p');
    expect(primaryKept(planFold(items, 50))).toBe(true);
    expect(primaryKept(bad(items, 50))).toBe(false);
  });
  it('a plan without hysteresis is caught flickering on the line', () => {
    const items = row(['a', 100], ['b', 100], ['p', 100, 0, true]);
    const fits = 3 * 100 + 2 * 8;
    const withBand = planFold(items, fits, { previous: planFold(items, fits - 1) });
    const without = planFold(items, fits, { previous: planFold(items, fits - 1), hysteresis: 0 });
    expect(withBand).toEqual(['b']);
    expect(without).toEqual([]);
  });
});
