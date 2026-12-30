/**
 * The schedule arithmetic: overlap lanes, spans, slots, free time, track
 * spans and timeline bars. Local-time constructors throughout, so the suite
 * passes in any zone.
 */
import { describe, expect, it } from 'vitest';
import {
  addIsoDays, conflicts, daysBetween, freeSlots, itemsOnDay, layoutDay, shiftSpan, slotAt, spanRange, timelineLayout, trackSpan, weekStartOf,
} from './schedule';

const at = (d: number, h: number, m = 0) => new Date(2026, 11, d, h, m).toISOString(); // December 2026, local
const ev = (id: string, d: number, h0: number, m0: number, h1: number, m1: number) => ({ id, start: at(d, h0, m0), end: at(d, h1, m1) });
const day = new Date(2026, 11, 2); // Wednesday

describe('layoutDay', () => {
  it('puts events that do not overlap in one lane each', () => {
    const out = layoutDay([ev('a', 2, 9, 0, 10, 0), ev('b', 2, 10, 0, 11, 0)], day);
    expect(out.map((p) => [p.item.id, p.lane, p.lanes, p.top, p.length])).toEqual([['a', 0, 1, 540, 60], ['b', 0, 1, 600, 60]]);
  });
  it('splits an overlapping group into the lanes it needs at once', () => {
    const out = layoutDay([ev('a', 2, 9, 0, 11, 0), ev('b', 2, 9, 30, 10, 0), ev('c', 2, 10, 0, 10, 30), ev('d', 2, 12, 0, 13, 0)], day);
    const by = Object.fromEntries(out.map((p) => [p.item.id, p]));
    expect([by.a.lane, by.b.lane, by.c.lane]).toEqual([0, 1, 1]);
    expect([by.a.lanes, by.b.lanes, by.c.lanes, by.d.lanes]).toEqual([2, 2, 2, 1]);
  });
  it('three at once take three lanes; a later free lane is reused', () => {
    const out = layoutDay([ev('a', 2, 9, 0, 12, 0), ev('b', 2, 9, 0, 10, 0), ev('c', 2, 9, 30, 11, 0), ev('e', 2, 10, 0, 10, 30)], day);
    const by = Object.fromEntries(out.map((p) => [p.item.id, p]));
    expect(by.a.lanes).toBe(3);
    expect(by.e.lane).toBe(1); // b's lane is free at 10:00
  });
  it('gives a 5-minute event its 15-minute box, so the next one does not cover it', () => {
    const out = layoutDay([ev('a', 2, 9, 0, 9, 5), ev('b', 2, 9, 10, 9, 40)], day);
    expect(out[0].length).toBe(15);
    expect(out.map((p) => p.lanes)).toEqual([2, 2]);
  });
  it('clips an event that crosses midnight and marks both ends', () => {
    const late = { id: 'x', start: at(1, 22), end: at(2, 2) };
    const [p] = layoutDay([late], day);
    expect([p.top, p.length, p.continuesBefore, p.continuesAfter]).toEqual([0, 120, true, false]);
    const [q] = layoutDay([late], new Date(2026, 11, 1));
    expect([q.top, q.length, q.continuesAfter]).toEqual([22 * 60, 120, true]);
  });
  it('drops events on other days and bad dates', () => {
    expect(layoutDay([ev('a', 3, 9, 0, 10, 0), { id: 'bad', start: 'nope', end: 'nope' }], day)).toEqual([]);
  });
  it('itemsOnDay is earliest first and includes a crossing event', () => {
    const list = itemsOnDay([ev('b', 2, 14, 0, 15, 0), { id: 'x', start: at(1, 22), end: at(2, 2) }, ev('a', 2, 9, 0, 10, 0)], day);
    expect(list.map((e) => e.id)).toEqual(['x', 'a', 'b']);
  });
});

describe('spans and slots', () => {
  it('week starts on Monday by default, Sunday when asked', () => {
    expect(weekStartOf(day).getDate()).toBe(30); // Mon Nov 30
    expect(weekStartOf(day, 0).getDate()).toBe(29);
  });
  it('a month is six whole weeks around the 1st', () => {
    const r = spanRange('month', day);
    expect(r.days).toHaveLength(42);
    expect(r.days[0].getDay()).toBe(1);
    expect(r.days.some((d) => d.getMonth() === 11 && d.getDate() === 1)).toBe(true);
  });
  it('shifts by a day, a week or a month (the 31st goes to the 1st of the next month)', () => {
    expect(shiftSpan('day', day, 1).getDate()).toBe(3);
    expect(shiftSpan('week', day, -1).getDate()).toBe(25);
    const m = shiftSpan('month', new Date(2026, 0, 31), 1);
    expect([m.getMonth(), m.getDate()]).toEqual([1, 1]);
  });
  it('slotAt rounds down to the step and never passes the last step', () => {
    expect(slotAt(day, 9 * 60 + 44).getMinutes()).toBe(30);
    expect(slotAt(day, 24 * 60 + 10).getHours()).toBe(23);
    expect(slotAt(day, -5).getHours()).toBe(0);
  });
});

describe('free / busy', () => {
  const busy = [[{ start: at(2, 9), end: at(2, 10) }], [{ start: at(2, 10), end: at(2, 11), tentative: true }]];
  it('finds the first times no one is busy, tentative counting as busy', () => {
    const s = freeSlots(busy, day, 1, { length: 30 });
    expect(s.map((d) => `${d.getHours()}:${d.getMinutes()}`)).toEqual(['11:0', '11:30', '12:0']);
  });
  it('skips the weekend and the past', () => {
    const sat = new Date(2026, 11, 5);
    const s = freeSlots([], sat, 3, { length: 60, notBefore: new Date(2026, 11, 7, 10).getTime(), limit: 1 });
    expect([s[0].getDate(), s[0].getHours()]).toEqual([7, 10]);
  });
  it('conflicts is an overlap test on [start, end)', () => {
    expect(conflicts(busy[0], new Date(2026, 11, 2, 10).getTime(), new Date(2026, 11, 2, 11).getTime())).toBe(false);
    expect(conflicts(busy[0], new Date(2026, 11, 2, 9, 30).getTime(), new Date(2026, 11, 2, 10, 30).getTime())).toBe(true);
  });
  it('trackSpan places a stretch on working hours and clips it', () => {
    expect(trackSpan(day, [8, 18], new Date(2026, 11, 2, 9).getTime(), new Date(2026, 11, 2, 10).getTime())).toEqual({ left: 10, width: 10 });
    expect(trackSpan(day, [8, 18], new Date(2026, 11, 2, 6).getTime(), new Date(2026, 11, 2, 7).getTime())).toBeNull();
    expect(trackSpan(day, [8, 18], new Date(2026, 11, 2, 17).getTime(), new Date(2026, 11, 2, 20).getTime())).toEqual({ left: 90, width: 10 });
  });
});

describe('timelineLayout', () => {
  it('counts whole days without a zone', () => {
    expect(daysBetween('2026-11-30', '2026-12-07')).toBe(7);
    expect(daysBetween('2026-03-28', '2026-03-30')).toBe(2); // across a DST change anywhere
    expect(addIsoDays('2026-12-30', 3)).toBe('2027-01-02');
  });
  it('places, clips, puts one-date rows on one day and sorts the rest out', () => {
    const { bars, unscheduled, outside } = timelineLayout([
      { id: 'in', start: '2026-12-02', end: '2026-12-04' },
      { id: 'before', start: '2026-11-20', end: '2026-12-01' },
      { id: 'after', start: '2026-12-10', end: '2027-01-20' },
      { id: 'due', end: '2026-12-03' },
      { id: 'swap', start: '2026-12-05', end: '2026-12-03' },
      { id: 'none' },
      { id: 'gone', start: '2026-10-01', end: '2026-10-02' },
    ], '2026-11-30', 14);
    const by = Object.fromEntries(bars.map((b) => [b.item.id, b]));
    expect([by.in.col, by.in.span, by.in.clipStart, by.in.clipEnd]).toEqual([2, 3, false, false]);
    expect([by.before.col, by.before.span, by.before.clipStart]).toEqual([0, 2, true]);
    expect([by.after.col, by.after.span, by.after.clipEnd]).toEqual([10, 4, true]);
    expect([by.due.col, by.due.span]).toEqual([3, 1]);
    expect([by.swap.from, by.swap.to]).toEqual(['2026-12-03', '2026-12-05']);
    expect(unscheduled.map((x) => x.id)).toEqual(['none']);
    expect(outside.map((x) => x.id)).toEqual(['gone']);
  });
});
