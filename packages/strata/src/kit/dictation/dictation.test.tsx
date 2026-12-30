// @vitest-environment jsdom
/**
 * Dictation: the take (`useDictation`, with a fake microphone), the key rule
 * and its listener (tap toggles, hold talks, Escape cancels, the box focused
 * last gets it), every state of `DictationButton`, `InsertedSpanChip`'s
 * timing, and the editor's handle (`anchor`, `insertAt`, `decorate`,
 * `toolbarEnd`) with the words landing where dictation started.
 */
import { act, cleanup, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';
import { createRef, useRef, useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { axeCheck } from '../testing';
import { announcerText } from '../announce';
import { MarkdownEditor, type MarkdownEditorHandle } from '../markdown-editor/MarkdownEditor';
import { READY } from '../testutil/richShell';
import { richSelect, richViewOf } from '../markdown-editor/rich/engine';
import {
  DictationButton, InsertedSpanChip, accessFromError, dictationClock, dictationKeyStep, micProblemText, pickDictationMime, useDictation,
  useDictationShortcut, DICTATION_KEY_IDLE, type DictationEnv,
} from './index';

afterEach(() => { cleanup(); vi.useRealTimers(); });

// ---- a fake microphone -----------------------------------------------------------------------------------------
class FakeRecorder {
  state: 'inactive' | 'recording' = 'inactive';
  mimeType: string;
  ondataavailable: ((e: { data: Blob }) => void) | null = null;
  onstop: (() => void) | null = null;
  constructor(public stream: unknown, public options: MediaRecorderOptions) { this.mimeType = options.mimeType ?? ''; }
  start() { this.state = 'recording'; }
  stop() {
    this.state = 'inactive';
    this.ondataavailable?.({ data: new Blob(['opus'], { type: this.mimeType }) });
    this.onstop?.();
  }
}
function fakeEnv(o: { refuse?: string; level?: number; supported?: string[] } = {}) {
  let t = 0;
  const tracks = [{ stop: vi.fn() }];
  const recorders: FakeRecorder[] = [];
  const meter = { level: o.level ?? 0.2, closed: false };
  const env: DictationEnv = {
    getUserMedia: vi.fn(async () => {
      if (o.refuse) throw Object.assign(new Error('no'), { name: o.refuse });
      return { getTracks: () => tracks } as unknown as MediaStream;
    }),
    createRecorder: (s, opts) => { const r = new FakeRecorder(s, opts); recorders.push(r); return r as unknown as MediaRecorder; },
    isTypeSupported: (m) => (o.supported ?? ['audio/webm;codecs=opus']).includes(m),
    createMeter: () => ({ read: () => meter.level, close: () => { meter.closed = true; } }),
    now: () => t,
  };
  return { env, tracks, recorders, meter, advance: (ms: number) => { t += ms; act(() => { vi.advanceTimersByTime(ms); }); } };
}

describe('useDictation', () => {
  it('records Opus at 24 kb/s, measures, stops, keeps the take, and turns the microphone off', async () => {
    vi.useFakeTimers();
    const f = fakeEnv();
    const onTake = vi.fn();
    const { result } = renderHook(() => useDictation({ env: f.env, onTake }));
    await act(async () => { await result.current.start(); });
    expect(result.current.phase).toBe('listening');
    expect(f.recorders[0].options).toEqual({ audioBitsPerSecond: 24000, mimeType: 'audio/webm;codecs=opus' });
    f.advance(2000);
    expect(result.current.elapsed).toBeCloseTo(2, 1);
    expect(result.current.level).toBe(0.2);
    act(() => result.current.stop());
    expect(result.current.phase).toBe('stopped');
    expect(f.tracks[0].stop).toHaveBeenCalled();
    expect(f.meter.closed).toBe(true);
    expect(result.current.take).toMatchObject({ mime: 'audio/webm;codecs=opus', heard: true, capped: false });
    expect(result.current.take!.seconds).toBeCloseTo(2, 1);
    expect(onTake).toHaveBeenCalledTimes(1);
    // Kept until let go.
    act(() => result.current.release());
    expect(result.current.take).toBeNull();
    expect(result.current.phase).toBe('idle');
  });

  it('a silent take is marked unheard (no upload needed)', async () => {
    vi.useFakeTimers();
    const f = fakeEnv({ level: 0.01 });
    const { result } = renderHook(() => useDictation({ env: f.env }));
    await act(async () => { await result.current.start(); });
    f.advance(3000);
    act(() => result.current.stop());
    expect(result.current.take?.heard).toBe(false);
  });

  it('stops on its own at the cap', async () => {
    vi.useFakeTimers();
    const f = fakeEnv();
    const onTake = vi.fn();
    const { result } = renderHook(() => useDictation({ env: f.env, onTake, maxSeconds: 3 }));
    await act(async () => { await result.current.start(); });
    f.advance(3100);
    expect(result.current.phase).toBe('stopped');
    expect(onTake.mock.calls[0][0]).toMatchObject({ capped: true });
    expect(onTake.mock.calls[0][0].seconds).toBe(3);
  });

  it('cancel drops the clip and calls nothing', async () => {
    vi.useFakeTimers();
    const f = fakeEnv();
    const onTake = vi.fn();
    const { result } = renderHook(() => useDictation({ env: f.env, onTake }));
    await act(async () => { await result.current.start(); });
    act(() => result.current.cancel());
    expect(result.current.phase).toBe('idle');
    expect(result.current.take).toBeNull();
    expect(onTake).not.toHaveBeenCalled();
    expect(f.tracks[0].stop).toHaveBeenCalled();
  });

  it('a refused microphone is an error with its reason', async () => {
    for (const [name, p] of [['NotAllowedError', 'denied'], ['NotFoundError', 'missing'], ['NotReadableError', 'in_use']] as const) {
      const f = fakeEnv({ refuse: name });
      const { result, unmount } = renderHook(() => useDictation({ env: f.env }));
      await act(async () => { await result.current.start(); });
      expect(result.current.phase).toBe('error');
      expect(result.current.problem).toBe(p);
      unmount();
    }
  });

  it('one take on the page: a second box waits, and gets it back once the first stops', async () => {
    vi.useFakeTimers();
    const a = fakeEnv();
    const b = fakeEnv();
    const one = renderHook(() => useDictation({ env: a.env }));
    const two = renderHook(() => useDictation({ env: b.env }));
    await act(async () => { await one.result.current.start(); });
    expect(two.result.current.others).toBe(true);
    expect(one.result.current.others).toBe(false);
    await act(async () => { await two.result.current.start(); });
    expect(b.env.getUserMedia).not.toHaveBeenCalled();
    act(() => one.result.current.stop());
    expect(two.result.current.others).toBe(false);
  });

  it('unmounting mid-take turns the microphone off and lets the page record again', async () => {
    vi.useFakeTimers();
    const f = fakeEnv();
    const one = renderHook(() => useDictation({ env: f.env }));
    await act(async () => { await one.result.current.start(); });
    one.unmount();
    expect(f.tracks[0].stop).toHaveBeenCalled();
    const two = renderHook(() => useDictation({ env: fakeEnv().env }));
    expect(two.result.current.others).toBe(false);
  });

  it('picks WebM, then Ogg, then MP4', () => {
    expect(pickDictationMime((m) => m === 'audio/mp4')).toBe('audio/mp4');
    expect(pickDictationMime((m) => m.startsWith('audio/ogg') || m === 'audio/mp4')).toBe('audio/ogg;codecs=opus');
    expect(pickDictationMime(() => false)).toBe('');
  });

  it('reads browser errors as the kit says them', () => {
    expect(accessFromError({ name: 'SecurityError' })).toBe('denied');
    expect(accessFromError({ name: 'OverconstrainedError' })).toBe('missing');
    expect(accessFromError({ message: 'Permission denied' })).toBe('denied');
    expect(micProblemText('denied')).toBe("Microphone blocked. Allow it in your browser's site settings.");
    expect(micProblemText('missing')).toBe('No microphone found.');
    expect(micProblemText('in_use')).toBe('Your microphone is in use by another app.');
  });
});

describe('the key (Mod+Shift+Space)', () => {
  it('the rule: a tap toggles, a hold talks, Escape cancels', () => {
    let s = DICTATION_KEY_IDLE;
    const step = (e: Parameters<typeof dictationKeyStep>[1], busy: boolean) => { const r = dictationKeyStep(s, e, busy); s = r.state; return r.action; };
    // Tap: starts, the release does nothing, the next press stops.
    expect(step({ type: 'down', at: 0 }, false)).toBe('start');
    expect(step({ type: 'up', at: 120 }, true)).toBeNull();
    expect(step({ type: 'down', at: 4000 }, true)).toBe('stop');
    expect(step({ type: 'up', at: 4100 }, false)).toBeNull();
    // Hold: starts, the release after 300 ms stops.
    expect(step({ type: 'down', at: 9000 }, false)).toBe('start');
    expect(step({ type: 'down', at: 9050 }, true)).toBeNull();
    expect(step({ type: 'up', at: 11000 }, true)).toBe('stop');
    // Escape cancels only a take.
    expect(step({ type: 'escape' }, true)).toBe('cancel');
    expect(step({ type: 'escape' }, false)).toBeNull();
  });

  function Box({ name, log, busy = false, enabled = true }: { name: string; log: string[]; busy?: boolean; enabled?: boolean }) {
    const box = useRef<HTMLDivElement>(null);
    const [held, setHeld] = useState(false);
    useDictationShortcut({
      box, busy, enabled, onStart: () => log.push(`${name}:start`), onStop: () => log.push(`${name}:stop`), onCancel: () => log.push(`${name}:cancel`), onHold: setHeld,
    });
    return <div ref={box} data-held={held || undefined}><textarea aria-label={name} /></div>;
  }
  const key = (type: 'keyDown' | 'keyUp', init: KeyboardEventInit) => fireEvent[type](document.activeElement ?? document.body, { ctrlKey: true, shiftKey: true, key: ' ', code: 'Space', ...init });

  it('acts on the focused box, else the one focused last', () => {
    const log: string[] = [];
    render(<><Box name="doc" log={log} /><Box name="chat" log={log} /></>);
    screen.getByLabelText('chat').focus();
    key('keyDown', {});
    expect(log).toEqual(['chat:start']);
    (document.activeElement as HTMLElement).blur();
    key('keyUp', {});
    key('keyDown', {});
    expect(log).toEqual(['chat:start', 'chat:start']);
  });

  it('a hold calls onHold, and the release stops; Escape cancels a take', () => {
    vi.useFakeTimers();
    const log: string[] = [];
    const { rerender, container } = render(<Box name="doc" log={log} />);
    screen.getByLabelText('doc').focus();
    vi.setSystemTime(0);
    key('keyDown', {});
    rerender(<Box name="doc" log={log} busy />);
    act(() => { vi.advanceTimersByTime(400); });
    expect(container.querySelector('[data-held]')).not.toBeNull();
    vi.setSystemTime(800);
    key('keyUp', { key: 'Shift', code: 'ShiftLeft' });
    expect(log).toEqual(['doc:start', 'doc:stop']);
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
    expect(log).toEqual(['doc:start', 'doc:stop', 'doc:cancel']);
  });

  it('a box drawn after the first render (a page that shows a skeleton first) still gets the key', () => {
    const log: string[] = [];
    function Late({ ready }: { ready: boolean }) {
      const box = useRef<HTMLDivElement>(null);
      useDictationShortcut({ box, busy: false, onStart: () => log.push('late:start'), onStop: () => undefined, onCancel: () => undefined });
      return ready ? <div ref={box}><textarea aria-label="late" /></div> : <p>Loading</p>;
    }
    const { rerender } = render(<Late ready={false} />);
    rerender(<Late ready />);
    screen.getByLabelText('late').focus();
    key('keyDown', {});
    expect(log).toEqual(['late:start']);
  });

  it('a key held down repeating starts once; off (a reason showing) does nothing', () => {
    const log: string[] = [];
    const { rerender } = render(<Box name="doc" log={log} enabled={false} />);
    screen.getByLabelText('doc').focus();
    key('keyDown', {});
    key('keyUp', {});
    expect(log).toEqual([]);
    rerender(<Box name="doc" log={log} />);
    key('keyDown', {});
    key('keyDown', { repeat: true });
    expect(log).toEqual(['doc:start']);
  });
});

describe('DictationButton', () => {
  const noop = { onStart: vi.fn(), onStop: vi.fn(), onCancel: vi.fn() };

  it('ready: a toggle named Dictate, with its key; a press starts', async () => {
    const onStart = vi.fn();
    render(<DictationButton state="idle" {...noop} onStart={onStart} />);
    const b = screen.getByRole('button', { name: 'Dictate' });
    expect(b.getAttribute('aria-pressed')).toBe('false');
    expect(b.getAttribute('aria-keyshortcuts')).toMatch(/Shift\+Space/);
    fireEvent.click(b);
    expect(onStart).toHaveBeenCalled();
    await axeCheck(document.body);
  });

  it('off for a reason: disabled, the reason in its tip; with an action, a panel', () => {
    const onStart = vi.fn();
    const { rerender } = render(<DictationButton state="idle" disabledReason="Dictating in another box." {...noop} onStart={onStart} />);
    const b = screen.getByRole('button', { name: 'Dictate' });
    expect(b.getAttribute('aria-disabled')).toBe('true');
    fireEvent.click(b);
    expect(onStart).not.toHaveBeenCalled();
    rerender(<DictationButton state="idle" disabledReason="Dictation is off for this organization." reasonAction={{ label: 'Open settings', href: '/app/org/policies' }} {...noop} />);
    fireEvent.click(screen.getByRole('button', { name: 'Dictate' }));
    expect(screen.getByText('Dictation is off for this organization.')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Open settings' }).getAttribute('href')).toBe('/app/org/policies');
  });

  it('listening: dot, level, clock, Stop (pressed) and Cancel; amber near the cap; said once', async () => {
    const onStop = vi.fn();
    const onCancel = vi.fn();
    const { rerender, container } = render(<DictationButton state="listening" level={0.5} elapsed={12} {...noop} onStop={onStop} onCancel={onCancel} />);
    expect(container.querySelector('.strata-dict__dot')).not.toBeNull();
    expect(screen.getByRole('timer').textContent).toBe('0:12');
    const stop = screen.getByRole('button', { name: 'Dictate' });
    expect(stop.getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(stop);
    fireEvent.click(screen.getByRole('button', { name: 'Cancel dictation' }));
    expect(onStop).toHaveBeenCalled();
    expect(onCancel).toHaveBeenCalled();
    await waitFor(() => expect(announcerText('polite')).toContain('Listening'));
    rerender(<DictationButton state="listening" elapsed={170} {...noop} />);
    expect(screen.getByRole('timer').hasAttribute('data-near')).toBe(true);
    await axeCheck(document.body);
  });

  it('asking, transcribing and waiting are words in the pill, each with Cancel', () => {
    const { rerender, container } = render(<DictationButton state="requesting" {...noop} />);
    const pill = () => container.querySelector('.strata-dict__pill')!.textContent;
    expect(pill()).toBe('Allow microphone…');
    rerender(<DictationButton state="processing" {...noop} />);
    expect(pill()).toBe('Transcribing…');
    expect(screen.getByRole('button', { name: 'Cancel dictation' })).toBeTruthy();
    rerender(<DictationButton state="waiting" {...noop} />);
    expect(pill()).toBe('Waiting for connection…');
  });

  it('a failure: the sentence, its actions and Dismiss, said assertively', async () => {
    const retry = vi.fn();
    const onDismiss = vi.fn();
    render(<DictationButton state="error" error="Couldn't transcribe." errorActions={[{ label: 'Retry', onSelect: retry }, { label: 'Discard', onSelect: vi.fn() }]} onDismiss={onDismiss} {...noop} />);
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(retry).toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
    expect(onDismiss).toHaveBeenCalled();
    await waitFor(() => expect(announcerText('assertive')).toContain("Couldn't transcribe."));
    await axeCheck(document.body);
  });

  it('the mode menu: Clean up and As said, Clean up off with why', () => {
    const onModeChange = vi.fn();
    render(<DictationButton state="idle" mode="clean" onModeChange={onModeChange} cleanDisabledReason="Your organization's AI settings don't allow cleanup." {...noop} />);
    fireEvent.click(screen.getByRole('button', { name: 'Dictation mode: Clean up' }));
    expect(screen.getByText("Your organization's AI settings don't allow cleanup.")).toBeTruthy();
    fireEvent.click(screen.getByRole('menuitemcheckbox', { name: /As said/ }));
    expect(onModeChange).toHaveBeenCalledWith('raw');
  });

  it('the clock', () => {
    expect(dictationClock(0)).toBe('0:00');
    expect(dictationClock(65.4)).toBe('1:05');
    expect(dictationClock(180)).toBe('3:00');
  });
});

describe('InsertedSpanChip', () => {
  const rect = () => ({ left: 100, top: 200, bottom: 220 });

  it('cleaned up: "Cleaned up | As said" with Cleaned up selected, then Undo; closes after 8 s, held while hovered', () => {
    vi.useFakeTimers();
    const onClose = vi.fn();
    const onAsSaid = vi.fn();
    const onUndo = vi.fn();
    render(<InsertedSpanChip refined onAsSaid={onAsSaid} onCleanUp={vi.fn()} onUndo={onUndo} onClose={onClose} rect={rect} />);
    const chip = screen.getByRole('group', { name: 'Dictated text' });
    expect(screen.getByRole('radio', { name: 'Cleaned up' }).getAttribute('aria-checked')).toBe('true');
    expect(screen.getByRole('radio', { name: 'As said' }).getAttribute('aria-checked')).toBe('false');
    fireEvent.click(screen.getByRole('radio', { name: 'As said' }));
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(onAsSaid).toHaveBeenCalled();
    expect(onUndo).toHaveBeenCalled();
    fireEvent.pointerEnter(chip);
    act(() => { vi.advanceTimersByTime(9000); });
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.pointerLeave(chip);
    act(() => { vi.advanceTimersByTime(8100); });
    expect(onClose).toHaveBeenCalled();
  });

  it('stays inside the text column: under the words\' end, its right edge kept in the column', () => {
    Object.defineProperty(HTMLElement.prototype, 'offsetWidth', { configurable: true, get() { return (this as HTMLElement).classList.contains('strata-dict-chip') ? 200 : 0; } });
    try {
      render(<InsertedSpanChip refined onAsSaid={vi.fn()} onCleanUp={vi.fn()} onUndo={vi.fn()} onClose={vi.fn()} rect={() => ({ left: 580, top: 200, bottom: 220, colLeft: 100, colRight: 700 })} />);
      const chip = screen.getByRole('group', { name: 'Dictated text' });
      expect(parseFloat(chip.style.left)).toBe(500);
      expect(chip.style.top).toBe('226px');
    } finally { delete (HTMLElement.prototype as unknown as Record<string, unknown>).offsetWidth; }
  });

  it('as said: As said selected, Cleaned up off with a reason when it cannot run; a key elsewhere closes it', () => {
    const onClose = vi.fn();
    render(<><input aria-label="elsewhere" /><InsertedSpanChip refined={false} cleanDisabledReason="Your organization's AI settings don't allow cleanup." onAsSaid={vi.fn()} onCleanUp={vi.fn()} onUndo={vi.fn()} onClose={onClose} rect={rect} side="above" /></>);
    expect(screen.getByRole('radio', { name: 'As said' }).getAttribute('aria-checked')).toBe('true');
    expect(screen.getByRole('radio', { name: 'Cleaned up' }).getAttribute('aria-disabled')).toBe('true');
    expect(screen.getByRole('group', { name: 'Dictated text' }).textContent).toContain("don't allow cleanup");
    fireEvent.keyDown(screen.getByRole('button', { name: 'Undo' }), { key: 'Tab' });
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.keyDown(screen.getByLabelText('elsewhere'), { key: 'a' });
    expect(onClose).toHaveBeenCalled();
  });
});

describe('the editor handle', () => {
  function Harness({ handle, readOnly = false, initial }: { handle: React.RefObject<MarkdownEditorHandle>; readOnly?: boolean; initial: string }) {
    const [value, setValue] = useState(initial);
    return (
      <>
        <MarkdownEditor ref={handle} label="Notes" value={value} onChange={setValue} readOnly={readOnly} dictation toolbarEnd={<button type="button">Mic</button>} />
        <output data-testid="value">{value}</output>
      </>
    );
  }
  async function mount(initial: string, readOnly = false) {
    const handle = createRef<MarkdownEditorHandle>();
    const r = render(<Harness handle={handle} initial={initial} readOnly={readOnly} />);
    const content = await waitFor(() => { const c = r.container.querySelector<HTMLElement>(READY); if (!c) throw new Error('not yet'); return c; });
    const view = richViewOf(content)!;
    return { handle, view, value: () => screen.getByTestId('value').textContent };
  }

  it('toolbarEnd sits in the toolbar', async () => {
    await mount('x');
    expect(screen.getByRole('toolbar', { name: 'Notes formatting' }).contains(screen.getByRole('button', { name: 'Mic' }))).toBe(true);
  });

  it('holds the caret, draws "Listening…" (never text), and lands the words there while the person typed on', async () => {
    const m = await mount('Plan: ship.');
    act(() => { richSelect(m.view, 'Plan:'.length + 1); });
    const a = m.handle.current!.anchor();
    const off = m.handle.current!.decorate(a, 'Listening…');
    expect(m.view.dom.querySelector('.strata-md-rich-placeholder')?.textContent).toBe('Listening…');
    expect(a.textBefore(400)).toBe('Plan:');
    // The person goes on typing at the end.
    act(() => { const end = m.view.state.doc.content.size - 1; m.view.dispatch(m.view.state.tr.insertText(' Today.', end)); });
    let span!: ReturnType<MarkdownEditorHandle['insertAt']>;
    act(() => { span = m.handle.current!.insertAt(a, ' we go Wednesday'); off(); });
    expect(m.value()).toBe('Plan: we go Wednesday ship. Today.');
    expect(m.view.dom.querySelector('.strata-md-rich-placeholder')).toBeNull();
    expect(a.alive()).toBe(false);
    expect(span!.text()).toBe(' we go Wednesday');
    act(() => { span!.replace(' um we go wednesday'); });
    expect(m.value()).toBe('Plan: um we go wednesday ship. Today.');
    act(() => { span!.remove(); });
    expect(m.value()).toBe('Plan: ship. Today.');
    expect(span!.alive()).toBe(false);
  });

  it('a released anchor inserts at the caret (never dropped); read-only refuses', async () => {
    const m = await mount('One');
    act(() => { richSelect(m.view, m.view.state.doc.content.size - 1); });
    const a = m.handle.current!.anchor();
    a.release();
    act(() => { m.handle.current!.insertAt(a, ' two'); });
    expect(m.value()).toBe('One two');
    cleanup();
    const r = await mount('Fixed', true);
    const b = r.handle.current!.anchor();
    expect(r.handle.current!.insertAt(b, ' more')).toBeNull();
    expect(r.value()).toBe('Fixed');
  });

  it("an anchor from an editor that was replaced is refused (copy, never the new editor's caret)", async () => {
    const m = await mount('Old body');
    act(() => { richSelect(m.view, m.view.state.doc.content.size - 1); });
    const a = m.handle.current!.anchor();
    cleanup();
    const r = await mount('Reloaded body');
    expect(r.handle.current!.insertAt(a, ' words')).toBeNull();
    expect(r.value()).toBe('Reloaded body');
  });
});
