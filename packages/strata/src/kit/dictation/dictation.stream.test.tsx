// @vitest-environment jsdom
/**
 * Streaming dictation: where a take is cut (`segmentStep`), the segments
 * `useDictation` hands over while the person speaks (whole clips, the last
 * before the take, silence dropped), a live recognizer's words, the on-device
 * recognizer (never the cloud), and the button's streaming states.
 */
import { act, cleanup, render, renderHook, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { axeCheck } from '../testing';
import {
  DEFAULT_SEGMENT_POLICY, DictationButton, SEGMENT_START, deviceRecognizer, deviceSpeechStatus, installDeviceSpeech, segmentStep, textSince,
  useDictation, type DictationEnv, type DictationSegment, type LiveRecognizer, type RecognizedText, type SegmentState,
} from './index';

afterEach(() => { cleanup(); vi.useRealTimers(); });

// ---- the cut rule ----------------------------------------------------------------------------------------------
function run(levels: number[], s: SegmentState = SEGMENT_START) {
  const actions: { at: number; action: string }[] = [];
  let st = s;
  levels.forEach((lv, i) => {
    const r = segmentStep(st, lv, 50);
    st = r.state;
    if (r.action) actions.push({ at: (i + 1) * 50, action: r.action });
  });
  return { actions, state: st };
}
const speak = (ms: number) => Array(ms / 50).fill(0.2);
const hush = (ms: number) => Array(ms / 50).fill(0);

describe('segmentStep', () => {
  it('cuts the first segment at the first pause after 2 s, later ones only after 4 s', () => {
    const first = run([...speak(2500), ...hush(600)]);
    expect(first.actions).toEqual([{ at: 3100, action: 'cut' }]);
    expect(first.state.sent).toBe(1);
    // The second: a pause at 3 s is not enough; the one at 4.6 s is.
    const second = run([...speak(2400), ...hush(600), ...speak(1000), ...hush(600)], first.state);
    expect(second.actions).toEqual([{ at: 4600, action: 'cut' }]);
  });

  it('takes a breath past 15 s, and cuts wherever it is at 20 s', () => {
    const breath = run([...speak(15_000), ...hush(200)], { ...SEGMENT_START, sent: 1 });
    expect(breath.actions).toEqual([{ at: 15_200, action: 'cut' }]);
    const hard = run(speak(20_000), { ...SEGMENT_START, sent: 1 });
    expect(hard.actions).toEqual([{ at: 20_000, action: 'cut' }]);
  });

  it('drops a segment with nothing said once it has been quiet 4 s, and never cuts one', () => {
    const quiet = run(hush(4000));
    expect(quiet.actions).toEqual([{ at: 4000, action: 'drop' }]);
    expect(quiet.state.sent).toBe(0);
    // A cough (under the speech minimum) is still nothing.
    expect(run([...speak(200), ...hush(4000)]).actions.map((a) => a.action)).toEqual(['drop']);
  });

  it('cuts the recognizer’s words at the same place', () => {
    expect(textSince('move the review', 'to wednesday', 0)).toEqual({ text: 'move the review to wednesday', end: 28 });
    expect(textSince('move the review to wednesday', 'at noon', 28)).toEqual({ text: 'at noon', end: 36 });
    expect(DEFAULT_SEGMENT_POLICY.maxSeconds).toBe(20);
  });
});

// ---- a fake microphone with levels over time -------------------------------------------------------------------
class FakeRecorder {
  state: 'inactive' | 'recording' = 'inactive';
  mimeType: string;
  ondataavailable: ((e: { data: Blob }) => void) | null = null;
  onstop: (() => void) | null = null;
  constructor(public options: MediaRecorderOptions, public id: number) { this.mimeType = options.mimeType ?? ''; }
  start() { this.state = 'recording'; }
  stop() {
    if (this.state === 'inactive') return;
    this.state = 'inactive';
    this.ondataavailable?.({ data: new Blob([`clip-${this.id}`], { type: this.mimeType }) });
    this.onstop?.();
  }
}
function streamEnv() {
  let t = 0;
  let level = 0;
  const recorders: FakeRecorder[] = [];
  const env: DictationEnv = {
    getUserMedia: vi.fn(async () => ({ getTracks: () => [{ stop: vi.fn() }] }) as unknown as MediaStream),
    createRecorder: (_s, o) => { const r = new FakeRecorder(o, recorders.length); recorders.push(r); return r as unknown as MediaRecorder; },
    isTypeSupported: (m) => m === 'audio/webm;codecs=opus',
    createMeter: () => ({ read: () => level, close: () => undefined }),
    now: () => t,
  };
  const pass = (ms: number, lv: number) => { level = lv; for (let i = 0; i < ms / 50; i++) { t += 50; act(() => { vi.advanceTimersByTime(50); }); } };
  return { env, recorders, speak: (ms: number) => pass(ms, 0.2), hush: (ms: number) => pass(ms, 0) };
}

function fakeRecognizer() {
  let on: ((t: RecognizedText) => void) | null = null;
  let fail: ((c: string) => void) | null = null;
  let finalText = '';
  const r: LiveRecognizer & { say(final: string, interim?: string): void; fail(c: string): void; stopped: boolean; aborted: boolean } = {
    stopped: false, aborted: false,
    start(o, e) { on = o; fail = e; },
    stop() { r.stopped = true; return Promise.resolve(finalText); },
    abort() { r.aborted = true; },
    say(final, interim = '') { finalText = final; act(() => on?.({ final, interim })); },
    fail(c) { act(() => fail?.(c)); },
  };
  return r;
}

describe('useDictation streaming', () => {
  it('hands over each segment at a pause while it records, the last before the take, silence dropped', async () => {
    vi.useFakeTimers();
    const f = streamEnv();
    const segs: DictationSegment[] = [];
    const order: string[] = [];
    const rec = fakeRecognizer();
    const { result } = renderHook(() => useDictation({
      env: f.env, recognizer: () => rec,
      onSegment: (s) => { segs.push(s); order.push(`seg${s.seq}`); },
      onTake: () => order.push('take'),
    }));
    await act(async () => { await result.current.start(); });
    // The take's own recorder and the first segment's.
    expect(f.recorders).toHaveLength(2);
    f.speak(2500);
    rec.say('', 'move the review');
    expect(result.current.recognized).toEqual({ final: '', interim: 'move the review' });
    rec.say('move the review to wednesday');
    f.hush(600);
    expect(segs).toHaveLength(1);
    expect(segs[0]).toMatchObject({ seq: 0, mime: 'audio/webm;codecs=opus', provisional: 'move the review to wednesday', last: false });
    expect(segs[0].seconds).toBeCloseTo(3.1, 1);
    // A long think: dropped, never handed over, and a new segment opened.
    f.hush(4000);
    expect(segs).toHaveLength(1);
    f.speak(1500);
    rec.say('move the review to wednesday', 'at noon');
    act(() => result.current.stop());
    await act(async () => { await Promise.resolve(); });
    expect(order).toEqual(['seg0', 'seg1', 'take']);
    expect(segs[1]).toMatchObject({ seq: 1, last: true, provisional: 'at noon' });
    expect(result.current.take).toMatchObject({ segments: 2, heard: true, deviceText: 'move the review to wednesday' });
    expect(rec.stopped).toBe(true);
    expect(f.recorders.every((r) => r.state === 'inactive')).toBe(true);
  });

  it('a take with nothing said in its last stretch hands over no empty segment', async () => {
    vi.useFakeTimers();
    const f = streamEnv();
    const segs: DictationSegment[] = [];
    const onTake = vi.fn();
    const { result } = renderHook(() => useDictation({ env: f.env, onSegment: (s) => segs.push(s), onTake }));
    await act(async () => { await result.current.start(); });
    f.speak(2500);
    f.hush(700);
    f.hush(1000);
    act(() => result.current.stop());
    await act(async () => { await Promise.resolve(); });
    expect(segs.map((s) => s.seq)).toEqual([0]);
    expect(onTake).toHaveBeenCalledWith(expect.objectContaining({ segments: 1 }));
    expect(result.current.take?.deviceText).toBeUndefined();
  });

  it('cancel hands over nothing more and lets the recognizer go', async () => {
    vi.useFakeTimers();
    const f = streamEnv();
    const segs: DictationSegment[] = [];
    const onTake = vi.fn();
    const rec = fakeRecognizer();
    const { result } = renderHook(() => useDictation({ env: f.env, recognizer: () => rec, onSegment: (s) => segs.push(s), onTake }));
    await act(async () => { await result.current.start(); });
    f.speak(1500);
    act(() => result.current.cancel());
    await act(async () => { await Promise.resolve(); });
    expect(segs).toEqual([]);
    expect(onTake).not.toHaveBeenCalled();
    expect(rec.aborted).toBe(true);
    expect(result.current.phase).toBe('idle');
  });

  it('goes on without a recognizer that fails, and says so', async () => {
    vi.useFakeTimers();
    const f = streamEnv();
    const rec = fakeRecognizer();
    const onTake = vi.fn();
    const { result } = renderHook(() => useDictation({ env: f.env, recognizer: () => rec, onTake }));
    await act(async () => { await result.current.start(); });
    f.speak(1000);
    rec.fail('network');
    expect(result.current.recognizerError).toBe('network');
    expect(result.current.phase).toBe('listening');
    act(() => result.current.stop());
    await act(async () => { await Promise.resolve(); });
    expect(onTake).toHaveBeenCalledTimes(1);
    expect(onTake.mock.calls[0][0].deviceText).toBeUndefined();
  });
});

// ---- the device recognizer -------------------------------------------------------------------------------------
type Result = { isFinal: boolean; 0: { transcript: string } };
function fakeSpeech(o: { status?: string; noLocal?: boolean; dropsLocal?: boolean; noTrack?: boolean } = {}) {
  const made: FakeSR[] = [];
  class FakeSR {
    lang = ''; continuous = false; interimResults = false; maxAlternatives = 1;
    private local = false;
    get processLocally() { return this.local; }
    set processLocally(v: boolean) { this.local = o.dropsLocal ? false : v; }
    onresult: ((e: { resultIndex: number; results: Result[] }) => void) | null = null;
    onerror: ((e: { error: string }) => void) | null = null;
    onend: (() => void) | null = null;
    started = false;
    track: unknown = undefined;
    constructor() { made.push(this); }
    start(track?: unknown) {
      if (track !== undefined && o.noTrack) throw new TypeError('start takes no arguments');
      this.started = true; this.track = track;
    }
    stop() { this.onend?.(); }
    abort() { this.started = false; }
    static available = vi.fn(async () => o.status ?? 'available');
    static install = vi.fn(async () => true);
  }
  if (o.noLocal) delete (FakeSR.prototype as { processLocally?: unknown }).processLocally;
  return { g: { SpeechRecognition: FakeSR, navigator: { userAgentData: { brands: [{ brand: 'Chromium' }, { brand: 'Google Chrome' }] } } }, made, FakeSR };
}
const res = (t: string, isFinal: boolean): Result => ({ isFinal, 0: { transcript: t } });

describe('device speech', () => {
  it('asks the browser for on-device recognition only, and passes its pack status through', async () => {
    const s = fakeSpeech({ status: 'downloadable' });
    expect(await deviceSpeechStatus('en-US', s.g)).toBe('downloadable');
    expect(s.FakeSR.available).toHaveBeenCalledWith({ langs: ['en-US'], processLocally: true });
    expect(await installDeviceSpeech('en-US', s.g)).toBe(true);
    expect(s.FakeSR.install).toHaveBeenCalledWith({ langs: ['en-US'], processLocally: true });
    expect(await deviceSpeechStatus('en-US', {})).toBe('unsupported');
    // A recognizer without processLocally (the cloud one) is never used.
    expect(await deviceSpeechStatus('en-US', fakeSpeech({ noLocal: true }).g)).toBe('unsupported');
    expect(deviceRecognizer('en-US', fakeSpeech({ noLocal: true }).g)).toBeNull();
    // Other Chromium builds have the API but not the service (available() crashes the page there): never asked.
    const other = fakeSpeech();
    const chromium = { ...other.g, navigator: { userAgentData: { brands: [{ brand: 'Chromium' }] } } };
    expect(await deviceSpeechStatus('en-US', chromium)).toBe('unsupported');
    expect(other.FakeSR.available).not.toHaveBeenCalled();
    expect(deviceRecognizer('en-US', { SpeechRecognition: other.FakeSR })).toBeNull();
  });

  it('streams interim words, keeps listening across the browser’s own pauses, and settles on stop', async () => {
    const s = fakeSpeech();
    const r = deviceRecognizer('en-US', s.g)!;
    const seen: RecognizedText[] = [];
    r.start((t) => seen.push(t), () => undefined);
    expect(s.made[0]).toMatchObject({ lang: 'en-US', continuous: true, interimResults: true, processLocally: true, started: true });
    s.made[0].onresult?.({ resultIndex: 0, results: [res('move the review', false)] });
    s.made[0].onresult?.({ resultIndex: 0, results: [res('move the review to wednesday', true)] });
    // The browser ends its session on a pause: a new one starts, the words kept.
    s.made[0].onend?.();
    expect(s.made).toHaveLength(2);
    s.made[1].onresult?.({ resultIndex: 0, results: [res('at noon', false)] });
    expect(seen.at(-1)).toEqual({ final: 'move the review to wednesday', interim: 'at noon' });
    s.made[1].onresult?.({ resultIndex: 0, results: [res('at noon', true)] });
    await expect(r.stop()).resolves.toBe('move the review to wednesday at noon');
  });

  it('recognizes a given track where the browser takes one, else the default microphone', () => {
    const track = { readyState: 'live' } as unknown as MediaStreamTrack;
    const s = fakeSpeech();
    deviceRecognizer('en-US', s.g, 1500, track)!.start(() => undefined, () => undefined);
    expect(s.made[0]).toMatchObject({ started: true, track });
    const old = fakeSpeech({ noTrack: true });
    deviceRecognizer('en-US', old.g, 1500, track)!.start(() => undefined, () => undefined);
    expect(old.made[0]).toMatchObject({ started: true, track: undefined });
    // An ended track is never handed over.
    const ended = fakeSpeech();
    deviceRecognizer('en-US', ended.g, 1500, { readyState: 'ended' } as unknown as MediaStreamTrack)!.start(() => undefined, () => undefined);
    expect(ended.made[0]).toMatchObject({ started: true, track: undefined });
  });

  it('fails closed when the browser drops processLocally, and reports real errors only', () => {
    const errs: string[] = [];
    const dropped = deviceRecognizer('en-US', fakeSpeech({ dropsLocal: true }).g)!;
    dropped.start(() => undefined, (c) => errs.push(c));
    expect(errs).toEqual(['unsupported']);
    const s = fakeSpeech();
    const r = deviceRecognizer('en-US', s.g)!;
    r.start(() => undefined, (c) => errs.push(c));
    s.made[0].onerror?.({ error: 'no-speech' });
    s.made[0].onerror?.({ error: 'language-not-supported' });
    expect(errs).toEqual(['unsupported', 'language-not-supported']);
  });
});

// ---- the button's streaming states ------------------------------------------------------------------------------
describe('DictationButton streaming states', () => {
  const noop = () => undefined;
  it.each([
    ['preparing', 'Getting speech ready on this device…'],
    ['finalizing', 'Finishing…'],
    ['cleaning', 'Cleaning up…'],
  ] as const)('%s is a pill with its words and Cancel', async (state, words) => {
    const onCancel = vi.fn();
    const { container } = render(<DictationButton state={state} onStart={noop} onStop={noop} onCancel={onCancel} />);
    expect(container.querySelector('.strata-dict__text')?.textContent).toBe(words);
    screen.getByRole('button', { name: 'Cancel dictation' }).click();
    expect(onCancel).toHaveBeenCalled();
    expect(container.querySelector('.strata-dict')?.getAttribute('data-state')).toBe(state);
    await axeCheck(container);
  });

  it('offers Transcribe on this device in the menu, off with a reason where it can’t', async () => {
    const onChange = vi.fn();
    render(<DictationButton state="idle" mode="clean" onModeChange={noop} device={{ checked: false, onChange }} onStart={noop} onStop={noop} onCancel={noop} />);
    act(() => { screen.getByRole('button', { name: 'Dictation mode: Clean up' }).click(); });
    const item = await screen.findByRole('menuitemcheckbox', { name: 'Transcribe on this device' });
    expect(item.getAttribute('aria-checked')).toBe('false');
    // A switched setting: an empty box when off, and what it means under the label.
    expect(item.querySelector('.rounded-\\[4px\\]')).toBeTruthy();
    expect(document.getElementById(item.getAttribute('aria-describedby') ?? '')?.textContent).toBe('Audio stays on this device');
    act(() => { item.click(); });
    expect(onChange).toHaveBeenCalledWith(true);
    cleanup();
    render(<DictationButton state="idle" mode="clean" onModeChange={noop} device={{ checked: false, onChange, disabledReason: "This browser can't transcribe on the device." }} onStart={noop} onStop={noop} onCancel={noop} />);
    act(() => { screen.getByRole('button', { name: 'Dictation mode: Clean up' }).click(); });
    expect(await screen.findByText("This browser can't transcribe on the device.", { exact: false })).toBeTruthy();
  });

  it('a take on the device carries a device glyph in its pill; a server take does not', () => {
    const { container, rerender } = render(<DictationButton state="listening" onDevice onStart={noop} onStop={noop} onCancel={noop} />);
    expect(screen.getByRole('img', { name: 'On this device' })).toBeTruthy();
    rerender(<DictationButton state="cleaning" onDevice onStart={noop} onStop={noop} onCancel={noop} />);
    expect(screen.getByRole('img', { name: 'On this device' })).toBeTruthy();
    rerender(<DictationButton state="listening" onStart={noop} onStop={noop} onCancel={noop} />);
    expect(container.querySelector('.strata-dict__device')).toBeNull();
  });
});
