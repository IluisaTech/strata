/**
 * The comment rail's layout (Word's and Google Docs' margin): each card wants
 * the height of its words; cards that would overlap push apart, keeping
 * reading order. The current card sits exactly at its words, the cards above
 * it are pushed up and the cards below it pushed down, so the one being read
 * or written is never the one displaced.
 */
export interface RailItem {
  id: string;
  /** Where its words are (px from the rail's top). */
  want: number;
  /** Its measured height (px). */
  height: number;
}

/** The space between two cards, px. */
export const RAIL_GAP = 8;

/** Each card's top, by id, for `items` in reading order. */
export function stackRail(items: readonly RailItem[], current: string | null, gap = RAIL_GAP): Map<string, number> {
  const tops = new Map<string, number>();
  const at = current ? items.findIndex((i) => i.id === current) : -1;
  const pivot = at < 0 ? 0 : at;
  if (!items.length) return tops;
  // The current card (or the first) at its words; the rest flow down from it…
  let floor = -Infinity;
  for (let i = pivot; i < items.length; i += 1) {
    const top = i === pivot ? items[i].want : Math.max(items[i].want, floor);
    tops.set(items[i].id, top);
    floor = top + items[i].height + gap;
  }
  // …and up from it.
  let ceiling = tops.get(items[pivot].id)! - gap;
  for (let i = pivot - 1; i >= 0; i -= 1) {
    const top = Math.min(items[i].want, ceiling - items[i].height);
    tops.set(items[i].id, top);
    ceiling = top - gap;
  }
  return tops;
}
