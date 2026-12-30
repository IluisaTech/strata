/**
 * Speech recognized on the device, through the browser's Web Speech API with
 * `processLocally`:
 * https://developer.mozilla.org/docs/Web/API/SpeechRecognition/processLocally
 *
 *  - Only on the device: a browser without `processLocally` is `unsupported`,
 *    never the cloud recognizer the same API offers by default (that sends the
 *    audio to the browser maker).
 *  - Only in Google Chrome (`navigator.userAgentData.brands`): other Chromium
 *    builds expose the same API without the on-device service, and
 *    `available({processLocally: true})` takes the page down with it.
 *  - `deviceSpeechStatus(lang)` asks `SpeechRecognition.available()`:
 *    `available`, `downloadable` (a language pack the browser fetches and keeps;
 *    `installDeviceSpeech` asks for it, from a click), `downloading`,
 *    `unavailable`, or `unsupported`.
 *  - `deviceRecognizer(lang)` is a `LiveRecognizer`: continuous, with interim
 *    results, started again when the browser ends it on a pause, until `stop()`;
 *    `stop()` resolves with the final words once the browser has finished them.
 *  - `track`: recognize this `MediaStreamTrack` (a call's own microphone, with
 *    its echo cancellation and chosen device) instead of the default
 *    microphone, through `start(audioTrack)`:
 *    https://developer.mozilla.org/docs/Web/API/SpeechRecognition/start
 *    A browser without it is started on the default microphone.
 */

export type DeviceSpeechStatus = 'unsupported' | 'unavailable' | 'downloadable' | 'downloading' | 'available';

export interface RecognizedText {
  /** Words the recognizer has settled, in order. */
  final: string;
  /** Words it is still hearing (they may change). */
  interim: string;
}

/** A live recognizer: words while the person speaks. */
export interface LiveRecognizer {
  start(onText: (t: RecognizedText) => void, onError: (code: string) => void): void;
  /** Stops listening; resolves with the settled words (within `graceMs`). */
  stop(): Promise<string>;
  /** Stops at once, dropping what it had. */
  abort(): void;
}

interface SpeechRecognitionResultLike { isFinal: boolean; 0: { transcript: string } }
interface SpeechRecognitionLike {
  lang: string; continuous: boolean; interimResults: boolean; processLocally?: boolean; maxAlternatives: number;
  onresult: ((e: { resultIndex: number; results: ArrayLike<SpeechRecognitionResultLike> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(track?: MediaStreamTrack): void; stop(): void; abort(): void;
}
interface SpeechRecognitionCtor {
  new (): SpeechRecognitionLike;
  prototype: object;
  available?: (o: { langs: string[]; processLocally: boolean }) => Promise<string>;
  install?: (o: { langs: string[]; processLocally: boolean }) => Promise<boolean>;
}

/** Google Chrome itself, by its client-hint brands. */
function isGoogleChrome(g: unknown): boolean {
  const brands = (g as { navigator?: { userAgentData?: { brands?: { brand: string }[] } } }).navigator?.userAgentData?.brands;
  return Array.isArray(brands) && brands.some((b) => b?.brand === 'Google Chrome');
}

/** The browser's constructor when it can recognize on the device, else null. */
export function deviceSpeechCtor(g: unknown = globalThis): SpeechRecognitionCtor | null {
  const w = g as { SpeechRecognition?: SpeechRecognitionCtor; webkitSpeechRecognition?: SpeechRecognitionCtor };
  const C = w.SpeechRecognition ?? w.webkitSpeechRecognition;
  if (!C || typeof C.available !== 'function' || !('processLocally' in C.prototype)) return null;
  if (!isGoogleChrome(g)) return null;
  return C;
}

const STATUSES = new Set(['unavailable', 'downloadable', 'downloading', 'available']);

/** Whether `lang` (BCP 47, `en-US`) can be recognized on this device now. */
export async function deviceSpeechStatus(lang: string, g: unknown = globalThis): Promise<DeviceSpeechStatus> {
  const C = deviceSpeechCtor(g);
  if (!C?.available) return 'unsupported';
  try {
    const s = await C.available({ langs: [lang], processLocally: true });
    return STATUSES.has(s) ? (s as DeviceSpeechStatus) : 'unavailable';
  } catch {
    return 'unavailable';
  }
}

/** Asks the browser to fetch the language pack (from a click). True once it is installed. */
export async function installDeviceSpeech(lang: string, g: unknown = globalThis): Promise<boolean> {
  const C = deviceSpeechCtor(g);
  if (!C?.install) return false;
  try { return await C.install({ langs: [lang], processLocally: true }); } catch { return false; }
}

/** A recognizer that never leaves the device, or null where it cannot. */
export function deviceRecognizer(lang: string, g: unknown = globalThis, graceMs = 1500, track?: MediaStreamTrack | null): LiveRecognizer | null {
  const C = deviceSpeechCtor(g);
  if (!C) return null;
  let rec: SpeechRecognitionLike | null = null;
  let settled: string[] = [];
  let current: string[] = [];
  let interim = '';
  let running = false;
  let finishing: ((t: string) => void) | null = null;
  const words = () => [...settled, ...current].join(' ').replace(/\s+/g, ' ').trim();
  const end = () => {
    const f = finishing;
    finishing = null;
    rec = null;
    f?.(words());
  };
  const open = (onText: (t: RecognizedText) => void, onError: (code: string) => void) => {
    const r = new C();
    r.lang = lang;
    r.continuous = true;
    r.interimResults = true;
    r.maxAlternatives = 1;
    r.processLocally = true;
    // Set and kept: a browser that drops it would fall back to the cloud.
    if (r.processLocally !== true) { onError('unsupported'); return; }
    r.onresult = (e) => {
      const fin: string[] = [];
      let tail = '';
      for (let i = 0; i < e.results.length; i++) {
        const res = e.results[i];
        const t = (res[0]?.transcript ?? '').trim();
        if (!t) continue;
        if (res.isFinal) fin.push(t); else tail = tail ? `${tail} ${t}` : t;
      }
      current = fin;
      interim = tail;
      onText({ final: words(), interim });
    };
    r.onerror = (e) => {
      // A pause with nothing said is not a failure; the rest are.
      if (e.error === 'no-speech' || e.error === 'aborted') return;
      running = false;
      onError(e.error || 'failed');
    };
    r.onend = () => {
      // The browser ends a session on its own after a pause: keep what it settled and listen again.
      settled = [...settled, ...current];
      current = [];
      if (running && !finishing) { try { open(onText, onError); return; } catch { running = false; } }
      if (interim) { settled.push(interim); interim = ''; }
      end();
    };
    rec = r;
    if (track && track.readyState !== 'ended') {
      // `start(audioTrack)` where the browser has it; a TypeError means it has not.
      try { r.start(track); return; } catch (err) { if (!(err instanceof TypeError)) throw err; }
    }
    r.start();
  };
  return {
    start(onText, onError) {
      settled = []; current = []; interim = ''; running = true;
      try { open(onText, onError); } catch { running = false; onError('unsupported'); }
    },
    stop() {
      running = false;
      return new Promise<string>((resolve) => {
        if (!rec) { resolve(words()); return; }
        finishing = resolve;
        try { rec.stop(); } catch { end(); return; }
        // A browser that never says it ended: the words it had.
        setTimeout(() => { if (finishing === resolve) { if (interim) { settled.push(interim); interim = ''; } end(); } }, graceMs);
      });
    },
    abort() {
      running = false;
      finishing = null;
      try { rec?.abort(); } catch { /* gone */ }
      rec = null;
    },
  };
}
