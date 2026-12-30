/**
 * The dictation key, `Mod+Shift+Space`: one key, two ways.
 *
 *  - A tap (released within `holdMs`, 300 ms) toggles: it starts a take, and
 *    the next tap stops it.
 *  - Holding it is push-to-talk: the take stops when the key (or a modifier)
 *    is let go.
 *  - Escape cancels a take.
 *
 * The key acts on the box focused now, or the one focused last on the page
 * (each box passes its own element). `dictationKeyStep` is the rule; the hook is
 * the listening.
 */
import { useEffect, useRef, useState, type RefObject } from 'react';
import { detectPlatform, matchesKeys } from '../Kbd';

export const DICTATION_KEYS = 'mod+shift+space';
export const DICTATION_HOLD_MS = 300;

export type DictationKeyAction = 'start' | 'stop' | 'cancel' | null;
export interface DictationKeyState {
  /** The key is down, and it started the take. */
  down: boolean;
  /** When it went down. */
  at: number;
}
export type DictationKeyEvent = { type: 'down'; at: number } | { type: 'up'; at: number } | { type: 'escape' };

export const DICTATION_KEY_IDLE: DictationKeyState = { down: false, at: 0 };

/**
 * The rule. `busy` is whether a take is under way (asking for the microphone
 * counts): a press then stops it; otherwise it starts one, and a release after
 * `holdMs` stops it again (push-to-talk).
 */
export function dictationKeyStep(s: DictationKeyState, e: DictationKeyEvent, busy: boolean, holdMs = DICTATION_HOLD_MS): { state: DictationKeyState; action: DictationKeyAction } {
  if (e.type === 'escape') return { state: DICTATION_KEY_IDLE, action: busy ? 'cancel' : null };
  if (e.type === 'down') {
    if (s.down) return { state: s, action: null };
    if (busy) return { state: DICTATION_KEY_IDLE, action: 'stop' };
    return { state: { down: true, at: e.at }, action: 'start' };
  }
  if (!s.down) return { state: s, action: null };
  return { state: DICTATION_KEY_IDLE, action: busy && e.at - s.at >= holdMs ? 'stop' : null };
}

// ---- the box the key belongs to -------------------------------------------
const boxes: HTMLElement[] = [];
let lastFocused: HTMLElement | null = null;
/** The box the key acts on: the one holding focus, else the one focused last, else the first on the page. */
function target(): HTMLElement | null {
  const active = typeof document !== 'undefined' ? document.activeElement : null;
  const holding = boxes.find((b) => active && b.contains(active));
  if (holding) return holding;
  if (lastFocused && boxes.includes(lastFocused)) return lastFocused;
  return boxes[0] ?? null;
}

export interface DictationShortcutOptions {
  /** The box (an editor's frame, a composer). */
  box: RefObject<HTMLElement | null>;
  /** A take is under way here (requesting or listening). */
  busy: boolean;
  /** Off while dictation cannot start here (a reason is showing). Escape still cancels a take. */
  enabled?: boolean;
  onStart(): void;
  onStop(): void;
  onCancel(): void;
  /** Called with true while the key is held for push-to-talk (the tip then says "Release to finish"). */
  onHold?(held: boolean): void;
  holdMs?: number;
}

/** Listens for the dictation key on the page, for one box. */
export function useDictationShortcut({ box, busy, enabled = true, onStart, onStop, onCancel, onHold, holdMs = DICTATION_HOLD_MS }: DictationShortcutOptions) {
  const latest = useRef({ busy, enabled, onStart, onStop, onCancel, onHold, holdMs });
  latest.current = { busy, enabled, onStart, onStop, onCancel, onHold, holdMs };
  const state = useRef<DictationKeyState>(DICTATION_KEY_IDLE);
  // The box can arrive after the first render (a page that draws a skeleton first) or be replaced: follow it.
  const [el, setEl] = useState<HTMLElement | null>(null);
  useEffect(() => { if (box.current !== el) setEl(box.current); });

  useEffect(() => {
    if (!el) return undefined;
    boxes.push(el);
    const focused = () => { lastFocused = el; };
    el.addEventListener('focusin', focused);
    const run = (action: DictationKeyAction) => {
      const l = latest.current;
      if (action === 'start') { if (l.enabled) { l.onStart(); } else state.current = DICTATION_KEY_IDLE; }
      else if (action === 'stop') l.onStop();
      else if (action === 'cancel') l.onCancel();
    };
    const step = (e: DictationKeyEvent) => {
      const before = state.current.down;
      const r = dictationKeyStep(state.current, e, latest.current.busy, latest.current.holdMs);
      state.current = r.state;
      run(r.action);
      if (before !== state.current.down) latest.current.onHold?.(false);
    };
    let holdTimer: ReturnType<typeof setTimeout> | null = null;
    const down = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (latest.current.busy && target() === el) { e.preventDefault(); e.stopPropagation(); step({ type: 'escape' }); }
        return;
      }
      if (!matchesKeys(e, DICTATION_KEYS, detectPlatform()) || target() !== el) return;
      e.preventDefault();
      if (e.repeat) return;
      step({ type: 'down', at: Date.now() });
      if (state.current.down) {
        if (holdTimer) clearTimeout(holdTimer);
        holdTimer = setTimeout(() => { if (state.current.down) latest.current.onHold?.(true); }, latest.current.holdMs);
      }
    };
    const up = (e: KeyboardEvent) => {
      if (!state.current.down) return;
      // Letting go of Space or of either modifier ends a hold.
      if (e.key === ' ' || e.code === 'Space' || e.key === 'Shift' || e.key === 'Meta' || e.key === 'Control') {
        if (holdTimer) clearTimeout(holdTimer);
        step({ type: 'up', at: Date.now() });
      }
    };
    // The window lost focus mid-hold: treat it as a release.
    const blur = () => { if (state.current.down) { if (holdTimer) clearTimeout(holdTimer); step({ type: 'up', at: Date.now() }); } };
    // Capture, so an editor's own Escape (closing a list) does not swallow the cancel.
    document.addEventListener('keydown', down, true);
    document.addEventListener('keyup', up, true);
    window.addEventListener('blur', blur);
    return () => {
      if (holdTimer) clearTimeout(holdTimer);
      el.removeEventListener('focusin', focused);
      document.removeEventListener('keydown', down, true);
      document.removeEventListener('keyup', up, true);
      window.removeEventListener('blur', blur);
      const i = boxes.indexOf(el);
      if (i >= 0) boxes.splice(i, 1);
      if (lastFocused === el) lastFocused = null;
    };
  }, [el]);
}
