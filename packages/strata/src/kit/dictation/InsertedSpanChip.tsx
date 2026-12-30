/**
 * `InsertedSpanChip`: the small chip by words that were just put in for the
 * person (a dictation): what was done, and the one-step ways back.
 *
 *  - Two versions, one control: "Cleaned up | As said" with the words in
 *    place selected, then Undo. Choosing the other swaps it in; Cleaned up
 *    is disabled with a reason when cleanup cannot run.
 *  - It stays `timeout` (8 s), held while the pointer or focus is on it, and
 *    closes on the next key pressed elsewhere, on Escape, or on scroll out
 *    of view. Undo (or the editor's own Mod+Z) removes the whole insertion.
 *
 * It sits fixed under (or, in a composer at the window's foot, above) the
 * inserted words' end, from the editor's span, kept inside the text column
 * (`colLeft`/`colRight`) when the span gives one.
 */
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Button } from '../Button';
import { SegmentedControl } from '../SegmentedControl';

export interface InsertedSpanChipProps {
  /** The words in place are the cleaned-up ones. */
  refined: boolean;
  /** Swaps in the words as spoken. */
  onAsSaid: () => void;
  /** Swaps in the cleaned-up words (fetching them when there are none yet). */
  onCleanUp: () => void;
  /** Removes the insertion. */
  onUndo: () => void;
  /** Called once it closes, for any reason. */
  onClose: () => void;
  /** Why Clean up cannot run; it is then disabled with this. */
  cleanDisabledReason?: string;
  /** A swap is under way: the chip's buttons wait. */
  busy?: boolean;
  /** Where the inserted words end, in the viewport; null hides the chip. Read again on scroll and resize. */
  rect: () => { left: number; top: number; bottom: number; colLeft?: number; colRight?: number } | null;
  /** `below` (default) or `above` the words. */
  side?: 'below' | 'above';
  /** How long it stays, in ms. Default 8000. */
  timeout?: number;
}

export function InsertedSpanChip({
  refined, onAsSaid, onCleanUp, onUndo, onClose, cleanDisabledReason, busy = false, rect, side = 'below', timeout = 8000,
}: InsertedSpanChipProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState(() => rect());
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => { setWidth(ref.current?.offsetWidth ?? 0); });
  const held = useRef(false);
  const latest = useRef({ onClose, rect });
  latest.current = { onClose, rect };

  // Placed now, and again as the page moves.
  useLayoutEffect(() => {
    const place = () => setAt(latest.current.rect());
    place();
    window.addEventListener('scroll', place, true);
    window.addEventListener('resize', place);
    return () => { window.removeEventListener('scroll', place, true); window.removeEventListener('resize', place); };
  }, [refined]);

  // The timer: restarted by each swap, held while the chip is hovered or focused.
  useEffect(() => {
    let t: ReturnType<typeof setTimeout> | null = null;
    const arm = () => { if (t) clearTimeout(t); t = setTimeout(() => { if (!held.current) latest.current.onClose(); else arm(); }, timeout); };
    arm();
    // The next key pressed elsewhere (typing on, sending) closes it; Escape closes it too.
    const key = (e: KeyboardEvent) => {
      if (ref.current?.contains(e.target as Node)) { if (e.key === 'Escape') latest.current.onClose(); return; }
      if (['Shift', 'Meta', 'Control', 'Alt'].includes(e.key)) return;
      latest.current.onClose();
    };
    document.addEventListener('keydown', key, true);
    return () => { if (t) clearTimeout(t); document.removeEventListener('keydown', key, true); };
  }, [timeout, refined]);

  if (!at || typeof document === 'undefined') return null;
  // Under the words' end, its right edge there when the words run to the column's edge; never out of the column.
  const lo = Math.max(8, at.colLeft ?? 8);
  const hi = (at.colRight ?? window.innerWidth - 8) - width;
  const left = Math.max(lo, Math.min(at.left - 12, hi));
  const style = side === 'above'
    ? { left, bottom: Math.max(8, window.innerHeight - at.top + 6) }
    : { left, top: at.bottom + 6 };
  return createPortal(
    <div
      ref={ref} className="strata-dict-chip" role="group" aria-label="Dictated text" data-side={side} style={style}
      onPointerEnter={() => { held.current = true; }} onPointerLeave={() => { held.current = false; }}
      onFocus={() => { held.current = true; }} onBlur={() => { held.current = false; }}
    >
      <SegmentedControl<'clean' | 'said'>
        label="Version" value={refined ? 'clean' : 'said'}
        onChange={(v) => { if (busy) return; if (v === 'said' && refined) onAsSaid(); else if (v === 'clean' && !refined) onCleanUp(); }}
        segments={[
          { value: 'clean', label: 'Cleaned up', ...(!refined && cleanDisabledReason ? { disabled: true, disabledReason: cleanDisabledReason } : {}) },
          { value: 'said', label: 'As said' },
        ]}
      />
      <Button variant="ghost" size="sm" onClick={onUndo} disabled={busy}>Undo</Button>
    </div>,
    document.body,
  );
}
