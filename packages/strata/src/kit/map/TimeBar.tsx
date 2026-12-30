/**
 * `GeoMap`'s time bar, for recorded tracks and point events: along the bottom
 * edge of the map's frame (the map above it), shown by itself when a layer
 * has `track` or `time`.
 *
 * From the left: Play or Pause, the speed, step back and forward, the track
 * (a slider over the bar's span, with a small histogram of how much is
 * happening along it; hovering it previews the time there), the time shown
 * with its zone, Live or Back to live, and the range (the kit's
 * `TimeRangePicker`) to jump the bar to another span.
 *
 * Keyboard contract (the track is a `role="slider"`):
 *  - Left / Down and Right / Up: one step (about a 120th of the span);
 *  - Page Down / Page Up: a large step (about a 12th);
 *  - Home / End: the start and the end (End is live when the data reaches now);
 *  - Space: play or pause.
 * Play says nothing per frame (the slider's value is held while it plays);
 * pausing says the time. With reduced motion Play moves a step a second,
 * with no gliding. Moving the time by hand leaves live; Back to live returns.
 */
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent as ReactPointerEvent } from 'react';
import { Button } from '../Button';
import { Menu } from '../Menu';
import { TimeRangePicker } from '../datetime/TimeRangePicker';
import type { TimeRange } from '../datetime/timeRange';
import { formatDateTime, formatTime } from '../dates';
import { SPEEDS, speedWords, stepsFor, type TimeClock, type TimeExtent } from './timeline';

export interface TimeBarProps {
  /** The map's title (the controls' names start with it). */
  title: string;
  clock: TimeClock;
  /** The span the bar shows (the data's extent, or the range chosen). */
  span: TimeExtent;
  /** How much is happening in each equal part of the span. */
  density: readonly number[];
  /** The IANA zone the times are shown in. */
  zone: string;
  /** Following now. */
  live: boolean;
  /** The data reaches now, so the bar can follow it. */
  canLive: boolean;
  onLive: (live: boolean) => void;
  /** A moment chosen (a drag ended, a step, a key, Pause, the end reached). */
  onCommit: (t: number) => void;
  /** Said politely (the time, when Play stops). */
  onSay: (words: string) => void;
  /** The range shown, and a new one from the picker. Without `onRange` there is no picker. */
  range: TimeRange;
  onRange?: (r: TimeRange) => void;
  /** Play's starting speed (seconds of data per second). */
  speed: number;
  onSpeed: (s: number) => void;
  reducedMotion: boolean;
}

const DAY = 86_400_000;

/** The time in words, with seconds and the zone ("Nov 4, 2026, 14:32:05 UTC"): the slider's value text. */
export const timeWords = (t: number, zone: string) => formatDateTime(t, { seconds: true, timeZone: zone, zoneName: true });
/** The visible label: the clock and zone, with the date when the span is longer than a day. */
export const timeLabel = (t: number, zone: string, span: number) =>
  (span > DAY ? timeWords(t, zone) : formatTime(t, { seconds: true, timeZone: zone, zoneName: true }));
/** A step in words ("1 minute", "30 seconds"). */
export function stepWords(ms: number): string {
  const units: [number, string][] = [[DAY, 'day'], [3_600_000, 'hour'], [60_000, 'minute'], [1000, 'second']];
  for (const [u, w] of units) if (ms >= u && ms % u === 0) { const n = ms / u; return `${n} ${w}${n === 1 ? '' : 's'}`; }
  return `${Math.round(ms / 1000)} seconds`;
}

export function TimeBar({ title, clock, span, density, zone, live, canLive, onLive, onCommit, onSay, range, onRange, speed, onSpeed, reducedMotion }: TimeBarProps) {
  const [t, setT] = useState(clock.t);
  const [playing, setPlaying] = useState(false);
  const [hover, setHover] = useState<{ x: number; t: number } | null>(null);
  const track = useRef<HTMLDivElement>(null);
  const width = Math.max(1, span.max - span.min);
  const steps = stepsFor(width);
  const clamp = (v: number) => Math.min(span.max, Math.max(span.min, v));
  const spanRef = useRef(span);
  spanRef.current = span;

  // The bar follows the clock (moved by Play, by the app's `timeAt`, by live).
  useEffect(() => clock.subscribe((v) => setT(v)), [clock]);
  useEffect(() => { setT(clock.t); }, [clock]);

  /** Move the time by hand: leaves live and Play, and commits. */
  const go = (v: number, commit = true) => {
    const next = clamp(v);
    if (live) onLive(false);
    clock.set(next);
    if (commit) onCommit(next);
  };
  const stopAt = (v: number) => { setPlaying(false); onCommit(v); onSay(`Paused at ${timeWords(v, zone)}`); };

  // Play: seconds of data per second at `speed`, gliding each frame; with reduced motion a step a second.
  useEffect(() => {
    if (!playing) return undefined;
    let raf = 0; let timer: ReturnType<typeof setInterval> | undefined; let last = performance.now();
    const advance = (dt: number) => {
      const { max } = spanRef.current;
      const next = Math.min(max, clock.t + dt);
      clock.set(next);
      if (next >= max) { stopAt(next); return false; }
      return true;
    };
    if (reducedMotion) {
      timer = setInterval(() => { if (!advance(Math.max(steps.small, speed * 1000))) clearInterval(timer); }, 1000);
    } else {
      const tick = (now: number) => {
        const dt = (now - last) * speed; last = now;
        if (advance(dt)) raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    }
    return () => { cancelAnimationFrame(raf); if (timer) clearInterval(timer); };
  }, [playing, speed, reducedMotion]); // eslint-disable-line react-hooks/exhaustive-deps

  const play = () => {
    if (playing) { stopAt(clock.t); return; }
    if (live) onLive(false);
    // From the end, Play starts again at the start.
    if (clock.t >= span.max) clock.set(span.min);
    setPlaying(true);
  };

  const atX = (clientX: number) => {
    const r = track.current?.getBoundingClientRect();
    if (!r || r.width <= 0) return span.min;
    return span.min + ((clientX - r.left) / r.width) * width;
  };
  const drag = useRef(false);
  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    drag.current = true;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    setPlaying(false);
    go(atX(e.clientX), false);
  };
  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const v = clamp(atX(e.clientX));
    const r = track.current?.getBoundingClientRect();
    setHover(r ? { x: e.clientX - r.left, t: v } : null);
    if (drag.current) go(v, false);
  };
  const onPointerUp = () => {
    if (!drag.current) return;
    drag.current = false;
    onCommit(clock.t);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const by: Record<string, number> = { ArrowLeft: -steps.small, ArrowDown: -steps.small, ArrowRight: steps.small, ArrowUp: steps.small, PageDown: -steps.large, PageUp: steps.large };
    if (e.key in by) { e.preventDefault(); setPlaying(false); go(clock.t + by[e.key]); return; }
    if (e.key === 'Home') { e.preventDefault(); setPlaying(false); go(span.min); return; }
    if (e.key === 'End') {
      e.preventDefault(); setPlaying(false);
      if (canLive) onLive(true); else go(span.max);
      return;
    }
    if (e.key === ' ' || e.key === 'Spacebar') { e.preventDefault(); play(); }
  };

  const at = (v: number) => `${Math.min(100, Math.max(0, ((v - span.min) / width) * 100))}%`;
  const peak = Math.max(1, ...density);
  // While it plays the slider's value holds still, so a screen reader is not read every frame.
  const held = useRef(t);
  if (!playing) held.current = t;
  const name = `${title}: time`;

  return (
    <div data-geomap-part="timebar" role="group" aria-label={`${title}: timeline`} data-geomap-live={live ? '' : undefined} data-geomap-playing={playing ? '' : undefined}>
      <Button size="sm" variant="secondary" data-geomap-part="play" aria-pressed={playing} onClick={play} disabled={width <= 0}>
        {playing ? 'Pause' : 'Play'}
      </Button>
      <Menu
        size="sm"
        variant="ghost"
        side="top"
        label={speedWords(speed)}
        aria-label={`${title}: play speed, ${speedWords(speed)}`}
        items={SPEEDS.map((s) => ({ label: s === 1 ? '1× (real time)' : speedWords(s), checked: s === speed, onSelect: () => onSpeed(s) }))}
      />
      <Button size="icon-sm" variant="ghost" data-geomap-part="step-back" aria-label={`Back ${stepWords(steps.small)}`} title={`Back ${stepWords(steps.small)}`} onClick={() => { setPlaying(false); go(clock.t - steps.small); }}>
        <svg aria-hidden="true" focusable="false" width="16" height="16" viewBox="0 0 16 16"><path d="M10 4L6 8l4 4" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </Button>
      <Button size="icon-sm" variant="ghost" data-geomap-part="step-forward" aria-label={`Forward ${stepWords(steps.small)}`} title={`Forward ${stepWords(steps.small)}`} onClick={() => { setPlaying(false); go(clock.t + steps.small); }}>
        <svg aria-hidden="true" focusable="false" width="16" height="16" viewBox="0 0 16 16"><path d="M6 4l4 4-4 4" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </Button>
      <div
        ref={track}
        data-geomap-part="timeline-track"
        role="slider"
        tabIndex={0}
        aria-label={name}
        aria-valuemin={span.min}
        aria-valuemax={span.max}
        aria-valuenow={Math.round(held.current)}
        aria-valuetext={`${timeWords(held.current, zone)}${live ? ', live' : ''}`}
        onKeyDown={onKeyDown}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onPointerLeave={() => setHover(null)}
      >
        <span data-geomap-part="histogram" aria-hidden="true">
          {density.map((n, i) => <span key={i} style={{ height: `${n ? Math.max(8, (n / peak) * 100) : 0}%` }} />)}
        </span>
        <span data-geomap-part="timeline-rail" aria-hidden="true"><span style={{ width: at(t) }} /></span>
        <span data-geomap-part="timeline-cursor" aria-hidden="true" style={{ left: at(t) }} />
        {hover && !drag.current && (
          <span data-geomap-part="timeline-preview" aria-hidden="true" style={{ left: hover.x }}>{timeLabel(hover.t, zone, width)}</span>
        )}
      </div>
      <span data-geomap-part="timeline-label" aria-hidden="true">{timeLabel(t, zone, width)}</span>
      {canLive && (live
        ? <span data-geomap-part="live-chip"><span aria-hidden="true" data-geomap-part="live-dot" />Live</span>
        : <Button size="sm" variant="secondary" data-geomap-part="to-live" onClick={() => { setPlaying(false); onLive(true); }}>Back to live</Button>)}
      {onRange && (
        <span data-geomap-part="range"><TimeRangePicker value={range} onChange={onRange} zone={zone} /></span>
      )}
    </div>
  );
}
