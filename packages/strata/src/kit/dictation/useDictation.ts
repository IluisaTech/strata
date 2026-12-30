/**
 * `useDictation`: one take from the microphone, kept until the app lets it go.
 *
 *  - `start()` asks for the microphone (echo cancellation, noise suppression
 *    and gain on, as voice is), then records Opus at 24 kb/s mono: WebM, else
 *    Ogg, else MP4 (Safari).
 *  - While it records: `level` (0–1, from an `AnalyserNode`) and `elapsed`
 *    (seconds). At `maxSeconds` (3:00) the take stops on its own.
 *  - `stop()` ends the take and turns the microphone off at once; `take` then
 *    holds the clip, how long it ran and whether anyone spoke (an energy VAD,
 *    so a silent take is caught without an upload). The clip stays until
 *    `release()`: a failed upload is retried from it, never lost.
 *  - `cancel()` ends the take and drops the clip.
 *  - One take on the page at a time: while another box records, `others` is
 *    true and `start()` does nothing.
 *  - A refused microphone is `phase: 'error'` with `problem` (`accessFromError`).
 *  - Streaming (`onSegment`): while it records, the take is also cut at
 *    pauses into whole clips (`segmenter.ts`), each handed over as it ends,
 *    so the app can transcribe it while the person goes on speaking. The
 *    last segment is handed over before `onTake`; `take.segments` counts them.
 *  - A live recognizer (`recognizer`, e.g. `deviceRecognizer`): its words
 *    while the person speaks are `recognized`; each segment carries the words
 *    it heard in that stretch (`provisional`), and the take its settled words
 *    (`deviceText`) once the recognizer has finished them.
 *
 * The browser parts come through `env`, so tests (and the gallery) drive it
 * without a microphone.
 */
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { accessFromError, type MicProblem } from './access';
import type { LiveRecognizer, RecognizedText } from './deviceSpeech';
import { DEFAULT_SEGMENT_POLICY, SEGMENT_START, segmentStep, textSince, type SegmentPolicy, type SegmentState } from './segmenter';

export type DictationPhase = 'idle' | 'requesting' | 'listening' | 'stopped' | 'error';

export interface DictationTake {
  /** The clip. */
  blob: Blob;
  /** Its MIME type (`audio/webm;codecs=opus`, …). */
  mime: string;
  /** How long it ran, in seconds. */
  seconds: number;
  /** Whether the VAD heard speech. A take with none is not worth an upload. */
  heard: boolean;
  /** It ran to `maxSeconds` and stopped on its own. */
  capped: boolean;
  /** Streaming: how many segments were handed to `onSegment` (all of them before `onTake`). */
  segments: number;
  /** With a recognizer: the words it settled for the whole take (empty when it heard none or failed). */
  deviceText?: string;
}

/** One stretch of a streamed take, cut at a pause: a whole clip of its own. */
export interface DictationSegment {
  /** 0, 1, 2… in the order spoken. */
  seq: number;
  blob: Blob;
  mime: string;
  seconds: number;
  /** What the live recognizer heard in this stretch (empty without one). Provisional: the transcript replaces it. */
  provisional: string;
  /** The take ended with this one. */
  last: boolean;
}

/** The browser parts `useDictation` uses; tests pass fakes. */
export interface DictationEnv {
  getUserMedia(c: MediaStreamConstraints): Promise<MediaStream>;
  createRecorder(stream: MediaStream, options: MediaRecorderOptions): MediaRecorder;
  isTypeSupported(mime: string): boolean;
  /** An analyser on the stream, or null where there is no Web Audio. Returns the reader and its closer. */
  createMeter(stream: MediaStream): { read(): number; close(): void } | null;
  now(): number;
}

export const DICTATION_MIME = ['audio/webm;codecs=opus', 'audio/ogg;codecs=opus', 'audio/mp4'] as const;
export const DICTATION_BITRATE = 24000;
export const DICTATION_MAX_SECONDS = 180;
/** The level the VAD counts as speech, and for how long in all (seconds) before a take counts as heard. */
const SPEECH_LEVEL = 0.06;
const SPEECH_SECONDS = 0.3;
const TICK_MS = 50;

/** The browser's own parts, or null where it has no microphone API (an old browser, plain HTTP). */
export function browserDictationEnv(): DictationEnv | null {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') return null;
  return {
    getUserMedia: (c) => navigator.mediaDevices.getUserMedia(c),
    createRecorder: (s, o) => new MediaRecorder(s, o),
    isTypeSupported: (m) => (typeof MediaRecorder.isTypeSupported === 'function' ? MediaRecorder.isTypeSupported(m) : false),
    createMeter: (stream) => {
      const Ctx = (globalThis as { AudioContext?: typeof AudioContext }).AudioContext;
      if (!Ctx) return null;
      const ctx = new Ctx();
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 512;
      ctx.createMediaStreamSource(stream).connect(analyser);
      const buf = new Float32Array(analyser.fftSize);
      return {
        read: () => {
          analyser.getFloatTimeDomainData(buf);
          let sum = 0;
          for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i];
          // RMS, lifted so speech fills the meter (about 0.05–0.2 RMS at a normal distance).
          return Math.min(1, Math.sqrt(sum / buf.length) * 5);
        },
        close: () => { void ctx.close().catch(() => undefined); },
      };
    },
    now: () => Date.now(),
  };
}

/** The first MIME type the browser records; empty lets it choose. */
export function pickDictationMime(supported: (mime: string) => boolean): string {
  return DICTATION_MIME.find((m) => { try { return supported(m); } catch { return false; } }) ?? '';
}

// ---- one take per page --------------------------------------------------------
let owner: symbol | null = null;
const listeners = new Set<() => void>();
const setOwner = (o: symbol | null) => { owner = o; listeners.forEach((l) => l()); };
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
/** Whether a take is recording anywhere on the page. */
export const dictationActive = () => owner !== null;

interface OpenSegment { rec: MediaRecorder; chunks: Blob[]; startedAt: number }
interface LiveTake {
  stream: MediaStream; recorder: MediaRecorder | null; meter: { read(): number; close(): void } | null; timer: ReturnType<typeof setInterval> | null;
  chunks: Blob[]; mime: string; startedAt: number; speech: number; keep: boolean; capped: boolean; epoch: number;
  // Streaming.
  seg: OpenSegment | null; segState: SegmentState; segSeq: number;
  // The live recognizer and what it has said; `mark` is where the open segment's words start.
  recog: LiveRecognizer | null; heard: RecognizedText; mark: number; deviceText?: string;
  // What the take waits on before it is handed over (its recorder, the last segment, the recognizer).
  holds: number; done: DictationTake | null;
}

export interface UseDictationOptions {
  /** The longest take, in seconds. Default 180. */
  maxSeconds?: number;
  /** Called once a take ends by `stop()` or the cap (not by `cancel()`). */
  onTake?: (take: DictationTake) => void;
  /** The browser parts. Default `browserDictationEnv()`. */
  env?: DictationEnv | null;
  /** Streaming: each segment as it is cut (at a pause), the last one before `onTake`. */
  onSegment?: (segment: DictationSegment) => void;
  /** Streaming: where to cut (`segmenter.ts`). */
  segmentPolicy?: Partial<SegmentPolicy>;
  /** A live recognizer for this take (made at `start()`), or null for none. */
  recognizer?: () => LiveRecognizer | null;
}

export interface Dictation {
  phase: DictationPhase;
  /** The input level, 0–1, while listening. */
  level: number;
  /** Seconds recorded so far. */
  elapsed: number;
  /** Why the microphone did not start (`phase: 'error'`). */
  problem: MicProblem | null;
  /** The last take, kept until `release()`. */
  take: DictationTake | null;
  /** Another box on the page is recording. */
  others: boolean;
  /** Whether this browser can record at all. */
  supported: boolean;
  /** The live recognizer's words for this take so far (empty without one). */
  recognized: RecognizedText;
  /** The live recognizer failed (its code); the take goes on without it. */
  recognizerError: string | null;
  start(): Promise<void>;
  stop(): void;
  cancel(): void;
  /** Lets the kept take go (it landed, or the person discarded it). Back to idle. */
  release(): void;
}

const NO_TEXT: RecognizedText = { final: '', interim: '' };

export function useDictation({ maxSeconds = DICTATION_MAX_SECONDS, onTake, env: given, onSegment, segmentPolicy, recognizer }: UseDictationOptions = {}): Dictation {
  const env = useRef<DictationEnv | null>(null);
  if (env.current === null) env.current = given === undefined ? browserDictationEnv() : given;
  const me = useRef(Symbol('dictation')).current;
  const [phase, setPhase] = useState<DictationPhase>('idle');
  const [level, setLevel] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [problem, setProblem] = useState<MicProblem | null>(null);
  const [take, setTake] = useState<DictationTake | null>(null);
  const [recognized, setRecognized] = useState<RecognizedText>(NO_TEXT);
  const [recognizerError, setRecognizerError] = useState<string | null>(null);
  const others = useSyncExternalStore(subscribe, () => owner !== null && owner !== me, () => false);
  const latest = useRef({ onTake, maxSeconds, onSegment, segmentPolicy, recognizer });
  latest.current = { onTake, maxSeconds, onSegment, segmentPolicy, recognizer };

  // The live take's parts; one at a time.
  const live = useRef<LiveTake | null>(null);
  const epoch = useRef(0);

  const teardown = useCallback((l: LiveTake | null) => {
    if (!l) return;
    if (l.timer) clearInterval(l.timer);
    l.timer = null;
    l.meter?.close();
    l.meter = null;
    // The microphone light goes off the moment the take ends.
    l.stream.getTracks().forEach((t) => t.stop());
    if (owner === me) setOwner(null);
    setLevel(0);
  }, [me]);

  // ---- streaming: one recorder per segment beside the take's own ----
  const openSegment = useCallback((l: LiveTake) => {
    const e = env.current;
    if (!e) return;
    let rec: MediaRecorder;
    try { rec = e.createRecorder(l.stream, { audioBitsPerSecond: DICTATION_BITRATE, ...(l.mime ? { mimeType: l.mime } : {}) }); } catch { l.seg = null; return; }
    const seg: OpenSegment = { rec, chunks: [], startedAt: e.now() };
    rec.ondataavailable = (ev: BlobEvent) => { if (ev.data && ev.data.size) seg.chunks.push(ev.data); };
    try { rec.start(); } catch { l.seg = null; return; }
    l.seg = seg;
  }, []);

  /** Ends the open segment: `send` hands it over, else it is dropped. `last` opens no next one. Calls `after` once it is out. */
  const closeSegment = useCallback((l: LiveTake, send: boolean, last: boolean, after?: () => void) => {
    const e = env.current;
    const seg = l.seg;
    l.seg = null;
    const said = textSince(l.heard.final, l.heard.interim, l.mark);
    l.mark = said.end;
    if (!last) openSegment(l);
    if (!seg || !e) { after?.(); return; }
    const seq = l.segSeq;
    if (send) l.segSeq++;
    const seconds = (e.now() - seg.startedAt) / 1000;
    seg.rec.onstop = () => {
      if (send && l.epoch === epoch.current && l.keep) {
        const type = seg.rec.mimeType || l.mime || 'audio/webm';
        latest.current.onSegment?.({ seq, blob: new Blob(seg.chunks, { type }), mime: type, seconds, provisional: said.text, last });
      }
      after?.();
    };
    try { if (seg.rec.state !== 'inactive') seg.rec.stop(); else seg.rec.onstop?.(new Event('stop')); } catch { after?.(); }
  }, [openSegment]);

  const release1 = useCallback((l: LiveTake) => {
    l.holds--;
    if (l.holds > 0 || !l.done) return;
    const done = { ...l.done, segments: l.segSeq, ...(l.deviceText !== undefined ? { deviceText: l.deviceText } : {}) };
    l.done = null;
    if (l.epoch !== epoch.current || !l.keep) return;
    setTake(done);
    setPhase('stopped');
    latest.current.onTake?.(done);
  }, []);

  const finish = useCallback((keep: boolean, capped = false) => {
    const l = live.current;
    if (!l) return;
    l.keep = keep;
    l.capped = capped;
    if (keep) {
      // The last segment (when anything was said in it) and the recognizer's settled words come before the take.
      if (l.seg) {
        const p = { ...DEFAULT_SEGMENT_POLICY, ...latest.current.segmentPolicy };
        l.holds++;
        closeSegment(l, l.segState.speech >= p.speechSeconds, true, () => release1(l));
      }
      if (l.recog) {
        l.holds++;
        void l.recog.stop().then((t) => { l.deviceText = t; }, () => { l.deviceText = ''; }).finally(() => release1(l));
      }
    } else {
      l.recog?.abort();
      if (l.seg) { const seg = l.seg; l.seg = null; seg.rec.onstop = null; try { seg.rec.stop(); } catch { /* gone */ } }
    }
    const rec = l.recorder;
    if (rec && rec.state !== 'inactive') {
      try { rec.stop(); } catch { /* the stop handler still runs */ }
      teardown(l);
      return;
    }
    teardown(l);
    live.current = null;
    setPhase(keep ? 'stopped' : 'idle');
  }, [teardown, closeSegment, release1]);

  const start = useCallback(async () => {
    const e = env.current;
    if (!e || owner !== null || live.current) return;
    const mine = ++epoch.current;
    setOwner(me);
    setProblem(null);
    setTake(null);
    setElapsed(0);
    setRecognized(NO_TEXT);
    setRecognizerError(null);
    setPhase('requesting');
    let stream: MediaStream;
    try {
      stream = await e.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 }, video: false });
    } catch (err) {
      if (epoch.current !== mine) return;
      if (owner === me) setOwner(null);
      setProblem(accessFromError(err));
      setPhase('error');
      return;
    }
    // Cancelled while the browser asked.
    if (epoch.current !== mine) { stream.getTracks().forEach((t) => t.stop()); return; }
    const mime = pickDictationMime(e.isTypeSupported);
    const l: LiveTake = {
      stream, recorder: null, meter: null, timer: null, chunks: [], mime, startedAt: e.now(), speech: 0, keep: true, capped: false, epoch: mine,
      seg: null, segState: SEGMENT_START, segSeq: 0, recog: null, heard: NO_TEXT, mark: 0, holds: 1, done: null,
    };
    live.current = l;
    try {
      l.recorder = e.createRecorder(stream, { audioBitsPerSecond: DICTATION_BITRATE, ...(mime ? { mimeType: mime } : {}) });
    } catch (err) {
      teardown(l);
      live.current = null;
      setProblem(accessFromError(err));
      setPhase('error');
      return;
    }
    const rec = l.recorder;
    rec.ondataavailable = (ev: BlobEvent) => { if (ev.data && ev.data.size) l.chunks.push(ev.data); };
    rec.onstop = () => {
      if (live.current === l) live.current = null;
      if (l.epoch !== epoch.current || !l.keep) { setPhase((p) => (p === 'listening' ? 'idle' : p)); return; }
      const type = rec.mimeType || l.mime || 'audio/webm';
      l.done = {
        blob: new Blob(l.chunks, { type }), mime: type, seconds: Math.min(latest.current.maxSeconds, (e.now() - l.startedAt) / 1000),
        heard: l.speech >= SPEECH_SECONDS, capped: l.capped, segments: 0,
      };
      release1(l);
    };
    l.meter = e.createMeter(stream);
    // No Web Audio to measure with: assume speech rather than dropping a take unheard.
    if (!l.meter) l.speech = SPEECH_SECONDS;
    rec.start(1000);
    if (latest.current.onSegment) openSegment(l);
    const made = latest.current.recognizer?.() ?? null;
    if (made) {
      l.recog = made;
      try {
        made.start((t) => { if (l.epoch === epoch.current) { l.heard = t; setRecognized(t); } }, (code) => { l.recog = null; if (l.epoch === epoch.current) setRecognizerError(code); });
      } catch { l.recog = null; setRecognizerError('unsupported'); }
    }
    setPhase('listening');
    l.timer = setInterval(() => {
      const v = l.meter?.read() ?? 0;
      if (v >= SPEECH_LEVEL) l.speech += TICK_MS / 1000;
      if (l.seg) {
        const step = segmentStep(l.segState, l.meter ? v : 1, TICK_MS, { ...DEFAULT_SEGMENT_POLICY, ...latest.current.segmentPolicy });
        l.segState = step.state;
        if (step.action) closeSegment(l, step.action === 'cut', false);
      }
      setLevel(v);
      const s = (e.now() - l.startedAt) / 1000;
      setElapsed(s);
      if (s >= latest.current.maxSeconds) finish(true, true);
    }, TICK_MS);
  }, [me, teardown, finish, openSegment, closeSegment, release1]);

  const stop = useCallback(() => finish(true), [finish]);
  const cancel = useCallback(() => {
    if (phase === 'requesting') {
      // The browser's prompt cannot be closed; its answer is ignored.
      epoch.current++;
      if (owner === me) setOwner(null);
      setPhase('idle');
      return;
    }
    finish(false);
    setTake(null);
  }, [finish, phase, me]);
  const release = useCallback(() => { setTake(null); setProblem(null); setPhase((p) => (p === 'listening' || p === 'requesting' ? p : 'idle')); }, []);

  // Unmounted mid-take: the microphone goes off and the lock is let go.
  useEffect(() => () => {
    epoch.current++;
    const l = live.current;
    if (l) {
      l.keep = false;
      l.recog?.abort();
      try { if (l.seg && l.seg.rec.state !== 'inactive') l.seg.rec.stop(); } catch { /* gone */ }
      try { if (l.recorder && l.recorder.state !== 'inactive') l.recorder.stop(); } catch { /* gone */ }
    }
    teardown(l);
    live.current = null;
    if (owner === me) setOwner(null);
  }, [teardown, me]);

  return { phase, level, elapsed, problem, take, others, supported: !!env.current, recognized, recognizerError, start, stop, cancel, release };
}
