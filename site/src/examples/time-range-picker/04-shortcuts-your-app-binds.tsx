import { useRef, useState, type KeyboardEvent } from 'react';
import { Kbd } from '@iluisa/strata/kit';
import { TimeRangePicker, shiftRange, zoomOut, type TimeRange } from '@iluisa/strata/kit/datetime';

export default function ShortcutsYourAppBinds() {
  const [range, setRange] = useState<TimeRange>({ from: 'now-6h', to: 'now' });
  const armed = useRef(false);
  // The kit binds no keys; this view binds "t" then an arrow or minus, while focus is inside it.
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 't') { armed.current = true; return; }
    if (!armed.current) return;
    armed.current = false;
    const next = e.key === 'ArrowLeft' ? shiftRange(range, -1) : e.key === 'ArrowRight' ? shiftRange(range, 1) : e.key === '-' ? zoomOut(range) : null;
    if (next) { e.preventDefault(); setRange(next); }
  };
  return (
    <div onKeyDown={onKeyDown} className="space-y-2">
      <TimeRangePicker value={range} onChange={setRange} zone="UTC" step />
      <p className="text-small text-ink-muted">
        <Kbd keys="t left" /> earlier, <Kbd keys="t right" /> later, <Kbd keys="t -" /> zoom out.
      </p>
    </div>
  );
}
