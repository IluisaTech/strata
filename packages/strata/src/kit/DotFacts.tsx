/**
 * Facts joined by " · ", where a "·" never ends a line and never starts one.
 * The kit's one separator component.
 *
 * - Each fact is one `nowrap` run, and the only break opportunity is the plain
 *   space between runs, so a line never ends on "·" and a fact never splits
 *   ("Oct 15, / 2025", "$1.25 / cache write").
 * - The "·" takes no layout width: it sits in the gap before its run (the gap
 *   is the breakable space, widened with `word-spacing`), and a run that
 *   starts a new line hides it. Hiding a glyph that takes no width cannot move
 *   the line break, so the measurement is stable (no reflow loop). A run
 *   starts a line only when its first line box lies below the previous run's
 *   *last* line box (`getClientRects()`), so a fact that wraps inside itself
 *   does not hide the next "·" on its second line.
 * - The visible "·" is decorative (never read, copied or in `textContent`),
 *   and each run carries an `sr-only` "· " (`whitespace-pre`, so the space
 *   survives) that is read and copied: the text is "a · b · c" for every
 *   reader.
 * - `wrap` lets an over-long fact wrap inside itself: each run is an
 *   `inline-block` capped at the line's width, whole while it fits a line,
 *   dropped to the next line as a unit when the current one is full, wrapped
 *   inside only when it is wider than the whole line.
 * - The dot is a drawn circle (0.16 em, `currentColor`) hung from a zero-size
 *   in-flow marker with `vertical-align: middle`, which the browser places at
 *   the baseline plus half the x-height of the run's font (CSS 2 §10.8.1) —
 *   so it sits on the x-height centre whatever the line height and in both
 *   modes. A circle has no side bearing: its box centre is its ink centre, so
 *   the measured gap centres the ink (equal gaps). The marker is zero-width;
 *   a word joiner after it (`strata.css`, generated, so never in the text)
 *   keeps it glued to the fact, so it can never become a line of its own.
 */
import { Fragment, isValidElement, useLayoutEffect, useRef, type HTMLAttributes, type ReactNode } from 'react';

/** A fact with its own classes (e.g. `sm:hidden` for a phone-only fact) and `data-*` hooks on its run. */
export type DotFact = { fact: ReactNode; className?: string; attrs?: Record<`data-${string}`, string | boolean | undefined> };

const isDotFact = (x: unknown): x is DotFact => !!x && typeof x === 'object' && !isValidElement(x) && 'fact' in (x as object);

/**
 * A fact that leads with
 * a status dot (`StatusTag`, either variant) needs no "·": the status dot is
 * the separator, and "·●" read as two marks. True when the run's first
 * content (past its own separator, through leading wrappers) is a `[data-state]`.
 */
export function leadsWithStatus(run: HTMLElement): boolean {
  let node: Element | null = run;
  for (let depth = 0; node && depth < 4; depth += 1) {
    if (depth && node.hasAttribute('data-state')) return true;
    let next: Element | null = null;
    for (const c of Array.from(node.childNodes)) {
      if (c.nodeType === 3) {
        if ((c.textContent ?? '').trim()) return false;
        continue;
      }
      if (c.nodeType !== 1) continue;
      const e = c as Element;
      if (e.hasAttribute('data-dot-sep') || e.hasAttribute('data-dot-sep-text')) continue;
      next = e;
      break;
    }
    node = next;
  }
  return false;
}

const firstRect = (el: HTMLElement): DOMRect | null => el.getClientRects()[0] ?? null;
const lastRect = (el: HTMLElement): DOMRect | null => {
  const rs = el.getClientRects();
  return rs.length ? rs[rs.length - 1] : null;
};

/**
 * Hides the "·" of every run that starts a line (or is the first visible run).
 *
 * A run starts a line when the vertical centre of its first line box is below
 * the bottom of the previous run's last line box. On one line the centres
 * share a line box (centre above that bottom); a run on the next line has its
 * centre a full line further down. A `wrap` run is one inline-block box, so its
 * "last line box" is the whole block: a run on that block's last line is
 * inside it, not below it.
 */
export function markLineStarts(host: HTMLElement) {
  let prev: DOMRect | null = null;
  // Direct children only, without `:scope` (jsdom's selector engine trips on the arbitrary-value class).
  (Array.from(host.children) as HTMLElement[]).filter((c) => c.hasAttribute('data-dot-fact')).forEach((run) => {
    const status = leadsWithStatus(run);
    run.toggleAttribute('data-dot-status', status);
    const first = firstRect(run);
    if (!first) return; // display: none (a phone-only fact on a wide screen)
    const starts = !prev || (first.top + first.bottom) / 2 > prev.bottom;
    const sep = (Array.from(run.children) as HTMLElement[]).find((c) => c.hasAttribute('data-dot-sep'));
    if (sep) {
      sep.style.visibility = starts || status ? 'hidden' : '';
      // The "·" is centred in the measured gap — the previous run's box to
      // this run's box — so its two gaps are equal whatever the font's space
      // width. The dot is a circle hung from the run's left edge,
      // `--dot-half` to its left. Only on a shared line with a sane gap (a
      // wrapped block's box is not its last line's); otherwise the em default.
      const gap = prev && !starts ? first.left - prev.right : NaN;
      if (gap > 0 && gap < 48) sep.style.setProperty('--dot-half', `${gap / 2}px`);
      else sep.style.removeProperty('--dot-half');
      snapDot(sep, run, starts || status ? NaN : gap);
    }
    run.toggleAttribute('data-line-start', starts);
    prev = lastRect(run);
  });
}

/**
 * The drawn dot on whole device pixels. A 0.16 em circle is 2.24 px at 14 px,
 * and hung at a fractional x/y it rasterises as a 3×2 or 3×3 bar on a 1×
 * screen, heavier than a status dot beside it and different from row to row.
 * The diameter is whole device pixels (at least 2 CSS px) and its box is
 * placed on the device-pixel grid: `--dot-d`, `--dot-x`, `--dot-y` on the
 * separator, read by the `::before`. The centre stays half the measured gap
 * left of the run (equal gaps) and on the x-height centre, each to the
 * nearest device pixel. A hidden separator (line start, status lead) is left alone.
 */
function snapDot(sep: HTMLElement, run: HTMLElement, gap: number) {
  const mark = sep.firstElementChild as HTMLElement | null;
  if (!mark || !(gap > 0 && gap < 48)) {
    ['--dot-d', '--dot-x', '--dot-y'].forEach((v) => sep.style.removeProperty(v));
    return;
  }
  const m = mark.getBoundingClientRect();
  const fs = parseFloat(getComputedStyle(run).fontSize) || 13;
  const dpr = window.devicePixelRatio || 1;
  const d = Math.max(2, Math.round(0.16 * fs * dpr) / dpr);
  const snap = (v: number) => Math.round(v * dpr) / dpr;
  const left = snap(m.left - gap / 2 - d / 2);
  const top = snap(m.top - d / 2);
  sep.style.setProperty('--dot-d', `${d}px`);
  sep.style.setProperty('--dot-x', `${(left - m.left).toFixed(3)}px`);
  sep.style.setProperty('--dot-y', `${(top - m.top).toFixed(3)}px`);
}

/** The nearest box whose width decides the wrap (inline spans report no size to a ResizeObserver). */
function blockOf(el: HTMLElement): HTMLElement {
  let n: HTMLElement | null = el.parentElement;
  while (n && getComputedStyle(n).display === 'inline') n = n.parentElement;
  return n ?? el;
}

/**
 * The separator: an inline marker of zero size on the x-height centre
 * (`align-middle`), with the dot drawn round it. `--dot-half` is half the
 * measured gap (`markLineStarts`); before the first measure it is half the
 * widened space (0.25 em space + 0.5 em word spacing ≈ 0.78 em).
 */
const DOT_MARK = "relative inline-block h-0 w-0 align-middle before:absolute before:left-[var(--dot-x,calc(-1*var(--dot-half,0.39em)-0.08em))] before:top-[var(--dot-y,-0.08em)] before:h-[var(--dot-d,0.16em)] before:w-[var(--dot-d,0.16em)] before:rounded-full before:bg-current before:content-['']";
const RUN_NOWRAP = 'relative whitespace-nowrap [word-spacing:normal]';
const RUN_WRAP = 'relative inline-block max-w-full align-baseline [word-spacing:normal]';

export interface DotFactsProps extends Omit<HTMLAttributes<HTMLSpanElement>, 'children'> {
  /** The facts, in order. Empty ones (`null`, `false`, `''`) are dropped with their "·". */
  items: Array<ReactNode | DotFact>;
  /**
   * Let a fact longer than the whole line wrap inside itself (a card's facts
   * line). Off: every fact is one unbreakable run.
   */
  wrap?: boolean;
}

export function DotFacts({ items, wrap = false, className, ...rest }: DotFactsProps) {
  const host = useRef<HTMLSpanElement>(null);
  const shown = items.filter((x) => {
    const v = isDotFact(x) ? x.fact : x;
    return v != null && v !== false && v !== '';
  });
  useLayoutEffect(() => {
    const el = host.current;
    if (!el) return undefined;
    const mark = () => markLineStarts(el);
    mark();
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(mark);
    ro?.observe(blockOf(el));
    let live = true;
    document.fonts?.ready?.then(() => { if (live) mark(); }).catch(() => {});
    return () => { live = false; ro?.disconnect(); };
  });
  const run = wrap ? RUN_WRAP : RUN_NOWRAP;
  return (
    // The breakable space between runs is widened to the width of " · "; the runs reset it.
    <span {...rest} ref={host} className={`[word-spacing:0.5em]${className ? ` ${className}` : ''}`} data-dot-facts>
      {shown.map((x, i) => {
        const fact = isDotFact(x) ? x.fact : x;
        const cls = isDotFact(x) && x.className ? ` ${x.className}` : '';
        const attrs = isDotFact(x) ? x.attrs : undefined;
        return (
          // Facts are positional and never reorder; the index is a stable key.
          <Fragment key={i}>
            {i ? ' ' : ''}
            <span {...attrs} className={`${run}${cls}`} data-dot-fact>
              {i ? (
                <>
                  {/* The visible "·" is drawn: no text to read, copy or count. */}
                  <span aria-hidden className="pointer-events-none select-none" data-dot-sep><span className={DOT_MARK} data-dot-mark /></span>
                  {/* What a screen reader announces and a copy carries. */}
                  <span className="sr-only whitespace-pre" data-dot-sep-text>· </span>
                </>
              ) : null}
              {fact}
            </span>
          </Fragment>
        );
      })}
    </span>
  );
}
