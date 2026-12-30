import { useEffect, useRef } from 'react';

/**
 * The stage a live preview sits on, the same for "Try it" and every example:
 * a canvas well, content left-aligned. A boxed DataTable or List brings its
 * own frame, so when it is the stage's only content the stage drops its
 * border and padding around it (no box in a box; `styles.css`), and the pasted
 * table looks the way it does here. A table among other content (a list page,
 * a split) keeps the stage's frame and padding. An unboxed table
 * runs its row rules out by the page gutter (`--gutter`); on the stage that
 * gutter is the stage's own padding, so the rules stop at the stage's border.
 */
export const STAGE = 'rounded-lg border border-edge bg-canvas p-6 [--gutter:1.5rem]';

/**
 * An example's app link (`/settings/compute`, a `SectionBand` row) names a
 * route of the app it is pasted into, not of this site, so on the stage a
 * click on one (plain, modified or middle) stays put instead of opening a
 * 404. The kit's own handlers still run; the pasted code keeps its paths.
 */
export function stayOnStage(e: { target: EventTarget; preventDefault: () => void }): void {
  const a = (e.target as Element).closest?.('a[href]');
  const href = a?.getAttribute('href') ?? '';
  if (href.startsWith('/') && !href.startsWith('//')) e.preventDefault();
}

/**
 * A stage narrower than its preview scrolls sideways (below 768 px), and a
 * keyboard user has to be able to reach the clipped part. While it overflows
 * the stage is a named region with a tab stop, the way a DataTable's scroll
 * region is; once everything fits it is a plain div again, so a wide window
 * adds no empty tab stops.
 */
export function useStageScroll(name: string) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const sync = () => {
      if (el.scrollWidth > el.clientWidth + 1) {
        el.setAttribute('tabindex', '0');
        el.setAttribute('role', 'region');
        el.setAttribute('aria-label', name);
      } else {
        el.removeAttribute('tabindex');
        el.removeAttribute('role');
        el.removeAttribute('aria-label');
      }
    };
    sync();
    if (typeof ResizeObserver === 'undefined') return;
    const sizes = new ResizeObserver(sync);
    const watch = () => {
      sizes.disconnect();
      sizes.observe(el);
      for (const child of el.children) sizes.observe(child);
    };
    watch();
    // A configurator swaps its preview's content; the new child is watched too.
    const children = new MutationObserver(() => { watch(); sync(); });
    children.observe(el, { childList: true });
    return () => { sizes.disconnect(); children.disconnect(); };
  }, [name]);
  return ref;
}

/**
 * An example of a loading state stays loading for good, and its status line
 * (the component's own) would tell a screen reader "Loading…" about a page
 * that is not loading. While a status on the stage says that, it is not live;
 * once it says anything else it is live again, as the component drew it.
 */
export function useQuietLoading(ref: { current: HTMLElement | null }) {
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof MutationObserver === 'undefined') return undefined;
    const KEPT = 'data-quiet-loading';
    const quiet = () => {
      for (const r of el.querySelectorAll<HTMLElement>(`[role="status"], [aria-live="polite"], [${KEPT}]`)) {
        const loading = /Loading…$/.test((r.textContent ?? '').trim());
        if (loading && !r.hasAttribute(KEPT)) {
          r.setAttribute(KEPT, r.getAttribute('aria-live') ?? '');
          r.setAttribute('aria-live', 'off');
        } else if (!loading && r.hasAttribute(KEPT)) {
          const was = r.getAttribute(KEPT);
          if (was) r.setAttribute('aria-live', was); else r.removeAttribute('aria-live');
          r.removeAttribute(KEPT);
        }
      }
    };
    quiet();
    const mo = new MutationObserver(quiet);
    mo.observe(el, { subtree: true, childList: true, characterData: true });
    return () => mo.disconnect();
  }, [ref]);
}
