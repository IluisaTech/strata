/**
 * The visible horizontal scrollbar of a wide `DataTable`.
 *
 * An edge fade alone says "more this way" but not how much or where you are,
 * and the native bar is an overlay on macOS (shown only while scrolling) and
 * hidden in some embeddings, so a wide table would read as cut. The native bar is
 * hidden on `.table-scroll` and this thin rail is drawn under the table while
 * it overflows, in every OS and theme: a faint track, a thumb sized to the
 * visible share and placed at the scroll position.
 *
 * Pointer only and `aria-hidden`: the scroller itself is the focusable
 * `role="region"` the keyboard scrolls (arrows, Home/End), and a trackpad or
 * a shift-wheel scrolls it natively. Drag the thumb to scroll; press the
 * track to page towards the press.
 *
 * The thumb is moved by writing its style, never by a React state update, so
 * a scroll does not re-render the table.
 */
import { useCallback, useEffect, useRef, type PointerEvent } from 'react';

/** The thumb's width and left offset, in px, for a track `track` px wide. */
export function railThumb(el: { scrollLeft: number; clientWidth: number; scrollWidth: number }, track: number): { width: number; left: number } {
  const max = el.scrollWidth - el.clientWidth;
  if (max <= 0 || track <= 0) return { width: track, left: 0 };
  const width = Math.max(32, Math.min(track, Math.round((el.clientWidth / el.scrollWidth) * track)));
  const left = Math.round((Math.min(max, Math.max(0, el.scrollLeft)) / max) * (track - width));
  return { width, left };
}

export function TableScrollRail({ scroller }: { scroller: HTMLElement | null }) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const thumbRef = useRef<HTMLDivElement | null>(null);
  const drag = useRef<{ x: number; start: number } | null>(null);

  const place = useCallback(() => {
    const track = trackRef.current;
    const thumb = thumbRef.current;
    if (!scroller || !track || !thumb) return;
    const { width, left } = railThumb(scroller, track.clientWidth);
    thumb.style.width = `${width}px`;
    thumb.style.transform = `translateX(${left}px)`;
  }, [scroller]);

  useEffect(() => {
    if (!scroller) return;
    place();
    scroller.addEventListener('scroll', place, { passive: true });
    window.addEventListener('resize', place);
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(place) : null;
    if (ro) {
      ro.observe(scroller);
      if (scroller.firstElementChild) ro.observe(scroller.firstElementChild);
      if (trackRef.current) ro.observe(trackRef.current);
    }
    return () => {
      scroller.removeEventListener('scroll', place);
      window.removeEventListener('resize', place);
      ro?.disconnect();
    };
  }, [scroller, place]);

  /** px of scroll per px of thumb travel. */
  const ratio = () => {
    const track = trackRef.current;
    if (!scroller || !track) return 0;
    const { width } = railThumb(scroller, track.clientWidth);
    const travel = track.clientWidth - width;
    return travel > 0 ? (scroller.scrollWidth - scroller.clientWidth) / travel : 0;
  };

  const onThumbDown = (e: PointerEvent<HTMLDivElement>) => {
    if (!scroller || e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    drag.current = { x: e.clientX, start: scroller.scrollLeft };
  };
  const onThumbMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!scroller || !drag.current) return;
    scroller.scrollLeft = drag.current.start + (e.clientX - drag.current.x) * ratio();
  };
  const onThumbUp = (e: PointerEvent<HTMLDivElement>) => {
    drag.current = null;
    e.currentTarget.releasePointerCapture?.(e.pointerId);
  };
  const onTrackDown = (e: PointerEvent<HTMLDivElement>) => {
    const thumb = thumbRef.current;
    if (!scroller || !thumb || e.button !== 0) return;
    const r = thumb.getBoundingClientRect();
    const page = scroller.clientWidth * 0.8;
    if (e.clientX < r.left) scroller.scrollBy({ left: -page, behavior: 'smooth' });
    else if (e.clientX > r.right) scroller.scrollBy({ left: page, behavior: 'smooth' });
  };

  return (
    <div aria-hidden data-table-rail className="table-rail" onPointerDown={onTrackDown}>
      <div ref={trackRef} className="table-rail-track">
        <div
          ref={thumbRef}
          data-table-rail-thumb
          className="table-rail-thumb"
          onPointerDown={onThumbDown}
          onPointerMove={onThumbMove}
          onPointerUp={onThumbUp}
          onPointerCancel={onThumbUp}
        />
      </div>
    </div>
  );
}
