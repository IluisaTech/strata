/**
 * `inert` without the JSX prop.
 *
 * React 18 and React 19 disagree about the attribute: React 18 does not know
 * `inert`, so `inert={true}` warns and writes nothing, and a spread `inert=""`
 * is the old workaround; React 19 makes `inert` a boolean prop, so the same
 * `inert=""` is falsy there and writes nothing either. An element that must be
 * inert on both majors gets the attribute from a ref instead.
 *
 *  - `inertRef`: a callback ref for an element that is **always** inert while
 *    it is on the page (a leaving toast's copy, a picture of a control).
 *  - `useInert(on)`: a callback ref for an element that is inert **while `on`**
 *    (a closed side panel that stays mounted). It writes the attribute when
 *    `on` changes and when the element mounts, never on a re-render, so a
 *    modal that marked the page inert behind it keeps its mark.
 */
import { useCallback, useLayoutEffect, useRef, type RefCallback } from 'react';

/** A callback ref that makes its element `inert`: `<div ref={inertRef}>`. Works on React 18 and 19. */
export function inertRef(el: Element | null): void {
  el?.setAttribute('inert', '');
}

/**
 * A callback ref that makes its element `inert` while `on` is true and takes the attribute off when it turns
 * false: `const ref = useInert(!open); <aside ref={ref}>`. Works on React 18 and 19. The attribute is written
 * only when `on` changes or the element (re)mounts, so a modal open over the page keeps the inert it wrote.
 */
export function useInert<T extends Element = HTMLElement>(on: boolean): RefCallback<T> {
  const node = useRef<T | null>(null);
  const want = useRef(on);
  want.current = on;
  // Stable: a ref that changed identity each render would be detached and attached again on every render.
  const ref = useCallback((el: T | null) => {
    node.current = el;
    if (el && want.current) el.setAttribute('inert', '');
  }, []);
  const first = useRef(true);
  useLayoutEffect(() => {
    // The mount is the ref's to write; from then on, only a change of `on`.
    if (first.current) { first.current = false; return; }
    const el = node.current;
    if (!el) return;
    if (on) el.setAttribute('inert', '');
    else el.removeAttribute('inert');
  }, [on]);
  return ref;
}
