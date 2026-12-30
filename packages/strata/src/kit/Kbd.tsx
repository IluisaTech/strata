/**
 * `Kbd`: a keyboard shortcut drawn as keys and read as words.
 *
 *   <Kbd keys="mod+k" />      ⌘K on a Mac, Ctrl+K elsewhere; read "Command K" / "Control K"
 *   <Kbd keys="g a" />        a sequence, read "G then A"
 *   <Kbd keys="shift+?" />    a chord with a printable key
 *
 * `mod` is the platform's command key: Command on Apple platforms, Control
 * elsewhere. A space separates the steps of a sequence; `+` joins the keys of a
 * chord (write the plus key itself as `plus`).
 *
 * The visible keys are symbols and are hidden from assistive technology; the
 * words sit beside them, visually hidden. When the control the shortcut belongs
 * to already announces it (`aria-keyshortcuts`), pass `decorative` and the
 * whole hint is hidden from assistive technology instead.
 *
 * The styles are plain CSS (`Kbd.css`, classes `strata-kbd*`).
 */
import { useSyncExternalStore } from 'react';

export type KbdPlatform = 'mac' | 'other';

export interface KbdProps {
  /** The shortcut: `mod+k`, `shift+mod+p`, `g a` (a sequence), `esc`. */
  keys: string;
  /** Draw it for this platform. Unset, the viewer's platform (other while rendering on a server). */
  platform?: KbdPlatform;
  /**
   * The control already announces the shortcut (its `aria-keyshortcuts`), so
   * the hint is drawn only: hidden from assistive technology. Default `false`.
   */
  decorative?: boolean;
  /** Hide the hint below 640 px wide, where there is usually no keyboard. Default `false`. */
  hideOnPhone?: boolean;
  className?: string;
}

interface KeyName { symbol: [mac: string, other: string]; word: [mac: string, other: string]; aria: [mac: string, other: string] }

const NAMED: Record<string, KeyName> = {
  mod: { symbol: ['⌘', 'Ctrl'], word: ['Command', 'Control'], aria: ['Meta', 'Control'] },
  cmd: { symbol: ['⌘', '⌘'], word: ['Command', 'Command'], aria: ['Meta', 'Meta'] },
  meta: { symbol: ['⌘', 'Meta'], word: ['Command', 'Meta'], aria: ['Meta', 'Meta'] },
  ctrl: { symbol: ['⌃', 'Ctrl'], word: ['Control', 'Control'], aria: ['Control', 'Control'] },
  control: { symbol: ['⌃', 'Ctrl'], word: ['Control', 'Control'], aria: ['Control', 'Control'] },
  alt: { symbol: ['⌥', 'Alt'], word: ['Option', 'Alt'], aria: ['Alt', 'Alt'] },
  option: { symbol: ['⌥', 'Alt'], word: ['Option', 'Alt'], aria: ['Alt', 'Alt'] },
  shift: { symbol: ['⇧', 'Shift'], word: ['Shift', 'Shift'], aria: ['Shift', 'Shift'] },
  enter: { symbol: ['↵', 'Enter'], word: ['Return', 'Enter'], aria: ['Enter', 'Enter'] },
  return: { symbol: ['↵', 'Enter'], word: ['Return', 'Enter'], aria: ['Enter', 'Enter'] },
  esc: { symbol: ['Esc', 'Esc'], word: ['Escape', 'Escape'], aria: ['Escape', 'Escape'] },
  escape: { symbol: ['Esc', 'Esc'], word: ['Escape', 'Escape'], aria: ['Escape', 'Escape'] },
  tab: { symbol: ['⇥', 'Tab'], word: ['Tab', 'Tab'], aria: ['Tab', 'Tab'] },
  space: { symbol: ['Space', 'Space'], word: ['Space', 'Space'], aria: ['Space', 'Space'] },
  backspace: { symbol: ['⌫', 'Backspace'], word: ['Delete', 'Backspace'], aria: ['Backspace', 'Backspace'] },
  delete: { symbol: ['⌦', 'Del'], word: ['Forward delete', 'Delete'], aria: ['Delete', 'Delete'] },
  up: { symbol: ['↑', '↑'], word: ['Up arrow', 'Up arrow'], aria: ['ArrowUp', 'ArrowUp'] },
  down: { symbol: ['↓', '↓'], word: ['Down arrow', 'Down arrow'], aria: ['ArrowDown', 'ArrowDown'] },
  left: { symbol: ['←', '←'], word: ['Left arrow', 'Left arrow'], aria: ['ArrowLeft', 'ArrowLeft'] },
  right: { symbol: ['→', '→'], word: ['Right arrow', 'Right arrow'], aria: ['ArrowRight', 'ArrowRight'] },
  pageup: { symbol: ['PgUp', 'PgUp'], word: ['Page up', 'Page up'], aria: ['PageUp', 'PageUp'] },
  pagedown: { symbol: ['PgDn', 'PgDn'], word: ['Page down', 'Page down'], aria: ['PageDown', 'PageDown'] },
  home: { symbol: ['Home', 'Home'], word: ['Home', 'Home'], aria: ['Home', 'Home'] },
  end: { symbol: ['End', 'End'], word: ['End', 'End'], aria: ['End', 'End'] },
  plus: { symbol: ['+', '+'], word: ['Plus', 'Plus'], aria: ['+', '+'] },
};

/** Words for printable keys that a screen reader would otherwise skip or misread. */
const PUNCTUATION: Record<string, string> = {
  '?': 'Question mark', '/': 'Slash', '.': 'Period', ',': 'Comma', '[': 'Left bracket', ']': 'Right bracket',
  '-': 'Minus', '=': 'Equals', ';': 'Semicolon', "'": 'Quote', '`': 'Backtick', '\\': 'Backslash',
};

const MODIFIER_WORDS = /^(mod|cmd|meta|ctrl|control|alt|option|shift)$/i;
/** The Apple modifier symbols, read back as keys, so an already drawn "⌘⇧P" still parses. */
const SYMBOL_KEYS: Record<string, string> = { '⌘': 'cmd', '⇧': 'shift', '⌥': 'alt', '⌃': 'ctrl' };

/** One chord's keys: `mod+k`; the editor's `Mod-Shift-x` (a `-` after a modifier); or drawn symbols, `⌘⇧P`. */
function chordKeys(step: string): string[] {
  if (step.includes('+') && step !== '+') return step.split('+').filter(Boolean);
  const dashed = step.split('-');
  if (dashed.length > 1 && dashed.slice(0, -1).every((k) => MODIFIER_WORDS.test(k))) {
    // `Mod--` is Mod with the minus key: the empty tail is the key itself.
    return [...dashed.slice(0, -1), dashed[dashed.length - 1] || '-'];
  }
  if (dashed.length > 2 && dashed[dashed.length - 1] === '' && dashed[dashed.length - 2] === '' && dashed.slice(0, -2).every((k) => MODIFIER_WORDS.test(k))) {
    return [...dashed.slice(0, -2), '-'];
  }
  const out: string[] = [];
  let rest = step;
  while (rest.length > 1 && SYMBOL_KEYS[rest[0]]) { out.push(SYMBOL_KEYS[rest[0]]); rest = rest.slice(1); }
  return [...out, rest];
}

/**
 * The shortcut as steps (a sequence) of chords (keys pressed together),
 * lower-cased. A chord is written `mod+k`; the editor's key names
 * (`Mod-Shift-x`, CodeMirror's) and an already drawn `⌘⇧P` read the same, so
 * a shortcut has one source form everywhere it is shown.
 */
export function parseKeys(keys: string): string[][] {
  return keys.trim().split(/\s+/).filter(Boolean).map((step) => chordKeys(step).map((k) => k.toLowerCase()));
}

const at = (p: KbdPlatform) => (p === 'mac' ? 0 : 1);

function symbolOf(key: string, p: KbdPlatform): string {
  const named = NAMED[key];
  if (named) return named.symbol[at(p)];
  return /^f\d{1,2}$/.test(key) ? key.toUpperCase() : key.length === 1 ? key.toUpperCase() : key[0].toUpperCase() + key.slice(1);
}

function wordOf(key: string, p: KbdPlatform): string {
  const named = NAMED[key];
  if (named) return named.word[at(p)];
  if (PUNCTUATION[key]) return PUNCTUATION[key];
  return key.length === 1 || /^f\d{1,2}$/.test(key) ? key.toUpperCase() : key[0].toUpperCase() + key.slice(1);
}

/** The shortcut in words: "Command K", "G then A". */
export function kbdWords(keys: string, platform: KbdPlatform): string {
  return parseKeys(keys).map((chord) => chord.map((k) => wordOf(k, platform)).join(' ')).join(' then ');
}

/** The shortcut as an `aria-keyshortcuts` value ("Meta+K", "G A"), for the control it belongs to. */
export function ariaKeyshortcuts(keys: string, platform: KbdPlatform): string {
  return parseKeys(keys).map((chord) => chord.map((k) => NAMED[k]?.aria[at(platform)] ?? (k.length === 1 ? k.toUpperCase() : k)).join('+')).join(' ');
}

/** The viewer's platform: Apple's (Command) or any other (Control). */
export function detectPlatform(): KbdPlatform {
  if (typeof navigator === 'undefined') return 'other';
  const nav = navigator as Navigator & { userAgentData?: { platform?: string } };
  const name = nav.userAgentData?.platform || nav.platform || nav.userAgent || '';
  return /mac|iphone|ipad|ipod/i.test(name) ? 'mac' : 'other';
}

const noSubscribe = () => () => {};

/** The viewer's platform, `other` while rendering on a server (so hydration matches), then the real one. */
export function usePlatform(): KbdPlatform {
  return useSyncExternalStore(noSubscribe, detectPlatform, () => 'other');
}

const MODIFIERS = new Set(['mod', 'cmd', 'meta', 'ctrl', 'control', 'alt', 'option', 'shift']);

/**
 * Whether a key event is this one-step shortcut on `platform`: every modifier
 * the chord names is down and no other is (Shift is ignored for a printable
 * key that needs it, such as `?`).
 */
export function matchesKeys(e: Pick<KeyboardEvent, 'key' | 'metaKey' | 'ctrlKey' | 'altKey' | 'shiftKey'>, keys: string, platform: KbdPlatform): boolean {
  const steps = parseKeys(keys);
  if (steps.length !== 1) return false;
  const chord = steps[0];
  const want = { meta: false, ctrl: false, alt: false, shift: false };
  let main = '';
  for (const k of chord) {
    if (!MODIFIERS.has(k)) { main = k; continue; }
    if (k === 'mod') want[platform === 'mac' ? 'meta' : 'ctrl'] = true;
    else if (k === 'cmd' || k === 'meta') want.meta = true;
    else if (k === 'ctrl' || k === 'control') want.ctrl = true;
    else if (k === 'alt' || k === 'option') want.alt = true;
    else want.shift = true;
  }
  const printable = main.length === 1 && !/[a-z0-9]/.test(main);
  const keyName = NAMED[main]?.aria[at(platform)] ?? main;
  const keyOk = e.key.toLowerCase() === keyName.toLowerCase() || (main === 'space' && e.key === ' ');
  return keyOk && e.metaKey === want.meta && e.ctrlKey === want.ctrl && e.altKey === want.alt
    && (printable ? true : e.shiftKey === want.shift);
}

export function Kbd({ keys, platform, decorative = false, hideOnPhone = false, className = '' }: KbdProps) {
  const viewer = usePlatform();
  const p = platform ?? viewer;
  const steps = parseKeys(keys);
  return (
    <kbd
      className={`strata-kbd ${className}`.trim()}
      data-platform={p}
      data-hide-on-phone={hideOnPhone ? '' : undefined}
      aria-hidden={decorative ? true : undefined}
    >
      <span className="strata-kbd__keys" aria-hidden="true">
        {steps.map((chord, i) => (
          <span className="strata-kbd__step" key={i}>
            {chord.map((k, j) => (
              <span className="strata-kbd__chord-part" key={j}>
                {p === 'other' && j > 0 && <span className="strata-kbd__plus">+</span>}
                <kbd className="strata-kbd__key">{symbolOf(k, p)}</kbd>
              </span>
            ))}
          </span>
        ))}
      </span>
      {!decorative && <span className="strata-kbd__words">{kbdWords(keys, p)}</span>}
    </kbd>
  );
}
