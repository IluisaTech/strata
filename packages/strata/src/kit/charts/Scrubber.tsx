/**
 * `Scrubber`: the control under a chart that moves its
 * playhead — Play/Pause, the kit `Slider`, and the value as tabular text.
 *
 * Rules it keeps:
 *  - **Play is secondary.** The panel's one primary stays its action.
 *  - **The keyboard is the slider's** (arrows a step, Page Up/Down a tenth,
 *    Home/End the ends) and Space or Enter on Play. Moving the slider pauses
 *    playback, so a reader who takes over is never fought.
 *  - **Reduced motion jumps.** Under `prefers-reduced-motion: reduce`, Play
 *    moves straight to the end; nothing animates.
 *  - **Announced politely**, and only at the edges of playback ("Playing",
 *    "Paused at 1 h 30 min", "Ended at 10 h"): the value itself is the
 *    slider's `aria-valuetext`, read when the reader moves it.
 *
 * The slider counts whole steps; `step` maps them onto the value (one step is
 * a minute, a checkpoint, 1000 training steps).
 */
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { Button } from '../Button';
import { Slider } from '../Slider';
import { LiveRegion } from './parts';
import type { ValueFormat } from './format';

export interface ScrubberProps {
  value: number;
  onChange: (next: number) => void;
  min: number;
  max: number;
  /** The value one slider step moves. Default 1. */
  step?: number;
  /** Writes the value beside the slider and for assistive technology ("1 h 30 min"). */
  format?: ValueFormat;
  /** The slider's accessible name ("Time in the run"). */
  label: string;
  /** Adds Play/Pause, which runs from the value to `max` over `durationMs` for the whole range. */
  play?: { durationMs: number };
  className?: string;
}

/** True when the reader asked for less motion. */
export function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Where playback is after `elapsedMs`, starting at `from`: the whole range
 * takes `durationMs`, values snap to `step` from `min`, and it stops at `max`.
 */
export function playbackValue(from: number, elapsedMs: number, min: number, max: number, step: number, durationMs: number): number {
  if (!(max > min)) return max;
  const raw = from + ((max - min) * Math.max(0, elapsedMs)) / Math.max(1, durationMs);
  const k = Math.floor((Math.min(max, raw) - min) / step + 1e-9);
  return Math.min(max, min + k * step);
}

/** Where Play starts: from the value, or from `min` when the value is already at the end. */
export function playStart(value: number, min: number, max: number): number {
  return value >= max ? min : value;
}

export function Scrubber({ value, onChange, min, max, step = 1, format = String, label, play, className = '' }: ScrubberProps) {
  const labelId = useId();
  const [playing, setPlaying] = useState(false);
  const [said, setSaid] = useState('');
  const raf = useRef(0);
  const change = useRef(onChange);
  change.current = onChange;

  const steps = Math.max(0, Math.round((max - min) / step));
  const toIndex = (v: number) => Math.min(steps, Math.max(0, Math.round((v - min) / step)));
  const fromIndex = (k: number) => Math.min(max, min + k * step);

  const stop = useCallback((at?: number, ended = false) => {
    if (raf.current) cancelAnimationFrame(raf.current);
    raf.current = 0;
    setPlaying(false);
    if (at != null) setSaid(`${ended ? 'Ended' : 'Paused'} at ${format(at)}`);
  }, [format]);

  useEffect(() => () => { if (raf.current) cancelAnimationFrame(raf.current); }, []);

  const start = () => {
    if (!play) return;
    const from = playStart(value, min, max);
    if (prefersReducedMotion() || typeof requestAnimationFrame !== 'function') {
      change.current(max);
      setSaid(`Ended at ${format(max)}`);
      return;
    }
    if (from !== value) change.current(from);
    setPlaying(true);
    setSaid('Playing');
    let t0: number | null = null;
    let shown = from;
    const frame = (ts: number) => {
      if (t0 == null) t0 = ts;
      const v = playbackValue(from, ts - t0, min, max, step, play.durationMs);
      if (v !== shown) { shown = v; change.current(v); }
      if (v >= max) { raf.current = 0; setPlaying(false); setSaid(`Ended at ${format(max)}`); return; }
      raf.current = requestAnimationFrame(frame);
    };
    raf.current = requestAnimationFrame(frame);
  };

  return (
    <div className={`flex min-w-0 items-center gap-3 ${className}`} data-scrubber>
      {play && (
        <Button
          variant="secondary"
          size="sm"
          onClick={() => (playing ? stop(value) : start())}
          className="shrink-0"
        >
          {playing ? 'Pause' : 'Play'}
        </Button>
      )}
      <span id={labelId} className="sr-only">{label}</span>
      <Slider
        className="min-w-0 flex-1"
        value={toIndex(value)}
        min={0}
        max={steps}
        labelledBy={labelId}
        valueText={(k) => format(fromIndex(k))}
        onChange={(k) => { if (playing) stop(); onChange(fromIndex(k)); }}
      />
      <output aria-hidden className="min-w-[4.5rem] shrink-0 text-right text-small tabular-nums text-ink-muted">{format(value)}</output>
      <LiveRegion text={said} />
    </div>
  );
}
