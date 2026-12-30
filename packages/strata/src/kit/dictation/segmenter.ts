/**
 * Where a streamed take is cut.
 *
 * The take is cut at pauses into segments that are each a whole clip, so
 * each can be transcribed on its own while the person keeps speaking. The
 * rule reads the input level every tick:
 *
 *  - A cut needs a pause (`pauseMs` below the speech level) once the segment
 *    is long enough: `firstMinSeconds` for the first (the first words should
 *    come back soon), `minSeconds` after it (a server decode costs about the
 *    same for 2 s as for 20 s, so short segments only queue up).
 *  - Past `softMaxSeconds` a short breath (`breathMs`) is enough; at
 *    `maxSeconds` it cuts wherever it is.
 *  - A segment with no speech in it is dropped, not sent, once it has been
 *    quiet for `dropSeconds` (the person thinking).
 *
 * Pure: the hook feeds it levels and acts on what it returns.
 */
export interface SegmentPolicy {
  firstMinSeconds: number;
  minSeconds: number;
  softMaxSeconds: number;
  maxSeconds: number;
  pauseMs: number;
  breathMs: number;
  dropSeconds: number;
  /** The level that counts as speech (0–1, the meter's scale). */
  speechLevel: number;
  /** How much speech (seconds) makes a segment worth sending. */
  speechSeconds: number;
}

export const DEFAULT_SEGMENT_POLICY: SegmentPolicy = {
  firstMinSeconds: 2, minSeconds: 4, softMaxSeconds: 15, maxSeconds: 20, pauseMs: 600, breathMs: 200, dropSeconds: 4,
  speechLevel: 0.06, speechSeconds: 0.3,
};

export interface SegmentState {
  /** Segments sent so far. */
  sent: number;
  /** Seconds in the open segment. */
  seconds: number;
  /** Speech heard in it, in seconds. */
  speech: number;
  /** How long it has been quiet, in ms. */
  quietMs: number;
}

export const SEGMENT_START: SegmentState = { sent: 0, seconds: 0, speech: 0, quietMs: 0 };

export type SegmentAction = 'cut' | 'drop' | null;

/** One tick: the state after it, and whether to cut (send) or drop (discard) the open segment. */
export function segmentStep(s: SegmentState, level: number, tickMs: number, p: SegmentPolicy = DEFAULT_SEGMENT_POLICY): { state: SegmentState; action: SegmentAction } {
  const loud = level >= p.speechLevel;
  const next: SegmentState = {
    sent: s.sent,
    seconds: s.seconds + tickMs / 1000,
    speech: s.speech + (loud ? tickMs / 1000 : 0),
    quietMs: loud ? 0 : s.quietMs + tickMs,
  };
  // Ticks add up in floating point: 80 × 0.05 is a hair under 4.
  const at = (v: number, min: number) => v + 1e-6 >= min;
  const heard = at(next.speech, p.speechSeconds);
  if (!heard) {
    return at(next.seconds, p.dropSeconds) && at(next.quietMs, p.dropSeconds * 1000)
      ? { state: { ...SEGMENT_START, sent: s.sent }, action: 'drop' }
      : { state: next, action: null };
  }
  const min = s.sent === 0 ? p.firstMinSeconds : p.minSeconds;
  const cut = (at(next.seconds, min) && at(next.quietMs, p.pauseMs))
    || (at(next.seconds, p.softMaxSeconds) && at(next.quietMs, p.breathMs))
    || at(next.seconds, p.maxSeconds);
  return cut ? { state: { ...SEGMENT_START, sent: s.sent + 1 }, action: 'cut' } : { state: next, action: null };
}

/**
 * What a recognizer said since a mark, for one segment's provisional words:
 * the recognizer's whole text so far (final then interim) from `from` on.
 */
export function textSince(final: string, interim: string, from: number): { text: string; end: number } {
  const all = joinWords(final, interim);
  return { text: all.slice(Math.min(from, all.length)).trim(), end: all.length };
}

export function joinWords(a: string, b: string): string {
  const x = a.trim();
  const y = b.trim();
  return x && y ? `${x} ${y}` : x || y;
}
