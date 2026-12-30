/**
 * A recorded track's place at the time shown, in the chosen feature's card:
 * where it was, its altitude and heading, and how sure that is: recorded (on
 * a sample), estimated (between two samples), held (its last sample), last
 * seen (past its end), or uncertain (a gap with no samples). It follows the time bar a few times a
 * second, not every frame, and is not a live region (Pause says the time).
 */
import { useEffect, useState } from 'react';
import { formatTime } from '../dates';
import { positionText } from './MapMenu';
import { trackAt, type TimeClock, type Track, type TrackAt } from './timeline';

/** How often the card follows the clock while it moves. */
export const ESTIMATE_MS = 250;

/** The words for where a track is at `t`: a heading line and its values. */
export function estimateWords(track: Track, s: TrackAt, t: number, zone: string): { head: string; facts: string[]; estimated: boolean } {
  const clock = (ms: number) => formatTime(ms, { seconds: true, timeZone: zone, zoneName: true });
  const n = track.t.length;
  if (s.phase === 'hidden') return { head: `Not recording yet: first sample at ${clock(track.t[0])}`, facts: [], estimated: false };
  const facts = [`Position ${positionText(s.p)}`];
  if (s.alt !== undefined) facts.push(`Altitude ${Math.round(s.alt).toLocaleString('en-US')} m`);
  if (s.hd !== undefined) facts.push(`Heading ${Math.round(s.hd) % 360}°`);
  switch (s.phase) {
    case 'between':
      return { head: `Estimated at ${clock(t)}`, facts: [...facts, `Between samples at ${clock(s.last!)} and ${clock(s.next!)}`], estimated: true };
    case 'gap':
      return { head: `Position uncertain at ${clock(t)}`, facts: [...facts.map((f) => (f.startsWith('Position') ? `Last seen ${f.slice(9)}` : f)), `No samples from ${clock(s.last!)} to ${clock(s.next!)}`], estimated: true };
    case 'held':
      return { head: `Last sample at ${clock(s.last!)}`, facts, estimated: false };
    case 'ended':
      return { head: `Last seen at ${clock(s.last!)}`, facts: [...facts, `No samples after ${clock(track.t[n - 1])}`], estimated: true };
    default:
      return { head: `Recorded at ${clock(t)}`, facts, estimated: false };
  }
}

export function TrackEstimate({ track, clock, zone }: { track: Track; clock: TimeClock; zone: string }) {
  const [t, setT] = useState(clock.t);
  useEffect(() => {
    setT(clock.t);
    let timer: ReturnType<typeof setTimeout> | undefined;
    let last = 0;
    const off = clock.subscribe((v) => {
      const wait = ESTIMATE_MS - (performance.now() - last);
      if (timer) return;
      timer = setTimeout(() => { timer = undefined; last = performance.now(); setT(clock.t); }, Math.max(0, wait));
      void v;
    });
    return () => { off(); if (timer) clearTimeout(timer); };
  }, [clock]);
  const w = estimateWords(track, trackAt(track, t), t, zone);
  return (
    <div data-geomap-card="estimate" data-geomap-estimated={w.estimated ? '' : undefined}>
      <p data-geomap-card="estimate-head">{w.head}</p>
      {w.facts.length > 0 && <ul data-geomap-card="facts">{w.facts.map((f) => <li key={f.split(' ')[0]}>{f}</li>)}</ul>}
    </div>
  );
}
