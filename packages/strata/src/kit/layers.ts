/**
 * The z scale. One ladder for every stacking decision.
 *
 * A popover below a command palette it opens from is portaled to `<body>`
 * *under* it, invisible, and jsdom tests still pass because jsdom has no
 * stacking. A guard test of your own can hold every `z-*` class in `src` to
 * this ladder and assert its order; `assertRails` (`@iluisa/strata/rails`)
 * checks the result in a real browser.
 *
 * The values are Tailwind classes spelled out in full so the JIT finds them;
 * use `LAYER.x` (or the identical literal) — never a number off the ladder.
 * CSS-only planes (`strata.css`) sit on the same ladder: the rail
 * tooltip at 80, the skip link at 90, the toast region at 120.
 */
export const LAYER = {
  /** In-flow overlap reset. */
  base: 'z-0',
  /** An element lifted over its siblings in the same box (an image overlay, a drag handle). */
  raised: 'z-10',
  /** A sticky header or toolbar inside a scroller. */
  sticky: 'z-20',
  /** An absolutely positioned dropdown inside its own container (not portaled). */
  dropdown: 'z-30',
  /** A side panel / drawer over the page. */
  drawer: 'z-40',
  /** A `Dialog` and anything absolutely positioned inside an overlay's own box (Tooltip, Listbox). */
  modal: 'z-50',
  /** The command palette and a full-screen present stage. */
  palette: 'z-[100]',
  /**
   * A portaled popover, menu, context menu or phone sheet (`Sheet` is
   * `Popover`'s phone body): it opens from inside any overlay, so it is above
   * all of them.
   */
  popover: 'z-[110]',
  /** The toast region (CSS `.toast-region`). Above everything; never takes focus. */
  toast: 'z-[120]',
} as const;

export type Layer = keyof typeof LAYER;

/** The numeric value of a `z-N` / `z-[N]` class (NaN when it is not one). */
export function zValue(cls: string): number {
  const m = cls.match(/^-?z-(?:\[(-?\d+)\]|(\d+))$/);
  if (!m) return Number.NaN;
  return Number(m[1] ?? m[2]) * (cls.startsWith('-') ? -1 : 1);
}

/** The ladder, low to high. The order is part of the contract (the guard asserts it). */
export const LAYER_ORDER: readonly Layer[] = [
  'base', 'raised', 'sticky', 'dropdown', 'drawer', 'modal', 'palette', 'popover', 'toast',
];

/** Every class on the ladder. */
export const LAYER_CLASSES: ReadonlySet<string> = new Set(Object.values(LAYER));
