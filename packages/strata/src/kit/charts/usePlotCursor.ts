/**
 * One cursor over a chart's buckets, driven by the pointer or the keyboard. The pointer's position wins while it is over the plot; the
 * keyboard's cursor is what a reader walked to, and it is what is announced.
 */
import { useCallback, useState, type KeyboardEvent } from 'react';
import { keyAction, moveCursor } from './model';
import { useAnnouncer } from './parts';

export function usePlotCursor(count: number, describe: (i: number) => string, opts: {
  vertical?: boolean;
  onActivate?: (i: number) => void;
} = {}) {
  const [hover, setHover] = useState<number | null>(null);
  const [cursor, setCursor] = useState<number | null>(null);
  const [live, say] = useAnnouncer();

  const onKeyDown = useCallback((e: KeyboardEvent) => {
    if ((e.key === 'Enter' || e.key === ' ') && opts.onActivate) {
      const at = cursor ?? hover;
      if (at != null) { e.preventDefault(); opts.onActivate(at); }
      return;
    }
    const action = keyAction(e.key, opts.vertical);
    if (!action) return;
    // Escape with nothing showing belongs to whatever surface holds the chart.
    if (action === 'clear' && cursor == null && hover == null) return;
    e.preventDefault();
    if (action === 'clear') e.stopPropagation();
    const next = moveCursor(cursor ?? hover, action, count);
    setCursor(next);
    setHover(null);
    if (next != null) say(describe(next));
  }, [count, cursor, hover, describe, opts.vertical, opts.onActivate, say]);

  const onBlur = useCallback(() => setCursor(null), []);

  return {
    /** The bucket to draw, if any. */
    active: hover ?? cursor,
    hover, setHover, cursor, setCursor,
    live, say,
    onKeyDown, onBlur,
  };
}
