/**
 * `DictationButton`: the microphone at a toolbar's end or in a composer bar,
 * and every state of a take in the same place.
 *
 *  - Ready: a mic glyph, "Dictate" with its key in the tip; with
 *    `onModeChange`, a mode menu beside it (Clean up, As said).
 *  - Off for a reason: the mic stays, disabled with the reason in its tip;
 *    with `reasonAction` (an owner's settings link, Ask for more) it opens a
 *    small panel with the reason and the action instead.
 *  - Asking for the microphone, listening (red dot, level, clock, Stop),
 *    transcribing, and waiting for a connection are one pill in the mic's
 *    place, each with Cancel. The clock turns amber at `warnSeconds`.
 *  - Streaming adds three of them: `preparing` (on-device speech being made
 *    ready), `finalizing` (stopped; the last words still being transcribed)
 *    and `cleaning` (the cleanup pass on the whole take).
 *  - With `device`, the menu also offers "Transcribe on this device".
 *  - A failure is the same pill in words, with its actions (Try again,
 *    Retry, Discard, Copy text) and a dismiss.
 *
 * The control is a toggle (`aria-pressed`) named "Dictate" in every state, so
 * focus and its name stay put; changes are said through the kit's announcer.
 * The take itself is `useDictation`; the key is `useDictationShortcut`.
 */
import { useEffect, useRef, type ReactNode } from 'react';
import { ChevronDown, Laptop, Loader2, Mic, Square, X } from 'lucide-react';
import { Button, LinkButton } from '../Button';
import { Menu } from '../Menu';
import { Popover } from '../Popover';
import { Tooltip } from '../Tooltip';
import { announce } from '../announce';
import { LevelMeter } from '../call/parts';
import { DICTATION_KEYS } from './shortcut';

export type DictationButtonState = 'idle' | 'requesting' | 'preparing' | 'listening' | 'finalizing' | 'cleaning' | 'processing' | 'waiting' | 'error';
export type DictationMode = 'clean' | 'raw';

export interface DictationAction {
  label: string;
  onSelect?: () => void;
  /** A link instead of a button (an owner's settings page). */
  href?: string;
  /**
   * `errorActions`: how loud the button is. Default: the first is `primary`, the rest `quiet`.
   * `secondary` is a second way on (Keep as said beside Retry).
   */
  emphasis?: 'primary' | 'secondary' | 'quiet';
}

const EMPHASIS_VARIANT = { primary: 'primary', secondary: 'secondary', quiet: 'ghost' } as const;

export interface DictationButtonProps {
  state: DictationButtonState;
  /** Why dictation cannot start here. The mic stays, disabled, with this in its tip. */
  disabledReason?: string;
  /** What the person can do about `disabledReason` (an owner's settings, Ask for more): the mic then opens a panel with both. */
  reasonAction?: DictationAction;
  /** The input level while listening, 0–1. */
  level?: number;
  /** Seconds recorded. */
  elapsed?: number;
  /** When the clock turns amber, in seconds. Default 165 (15 s before a 3:00 cap). */
  warnSeconds?: number;
  /** The pill's words while the take is with the server. Default "Transcribing…". */
  processingLabel?: string;
  /** `state: 'error'`: what went wrong, in a sentence. */
  error?: string;
  /** `state: 'error'`: what can be done (Try again; Retry and Discard; Copy text). */
  errorActions?: DictationAction[];
  /** Closes the failure pill (back to the mic). */
  onDismiss?: () => void;
  /** The mode. With `onModeChange`, a menu beside the mic offers Clean up and As said. */
  mode?: DictationMode;
  onModeChange?: (mode: DictationMode) => void;
  /** Why Clean up is off (the organization's AI settings); As said still works. */
  cleanDisabledReason?: string;
  /** `state: 'preparing'`: its words. Default "Getting speech ready on this device…". */
  preparingLabel?: string;
  /**
   * Transcribing on the device instead of the server: a checked item in the menu ("Transcribe on this device"),
   * off with `disabledReason` where the device can't, or fixed on with it where the organization keeps it there.
   */
  device?: { checked: boolean; onChange: (on: boolean) => void; disabledReason?: string };
  /** The take is transcribed on the device: its pill carries a small device glyph ("On this device"). */
  onDevice?: boolean;
  /** The key is held for push-to-talk: the tip says "Release to finish". */
  holding?: boolean;
  onStart: () => void;
  onStop: () => void;
  onCancel: () => void;
  /** `md` (default, 32 px) or `sm` (28 px), to sit with the bar's other glyph buttons. */
  size?: 'md' | 'sm';
  className?: string;
}

/** `m:ss`. */
export function dictationClock(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

const MODE_LABEL: Record<DictationMode, string> = { clean: 'Clean up', raw: 'As said' };

export function DictationButton({
  state, disabledReason, reasonAction, level = 0, elapsed = 0, warnSeconds = 165, processingLabel = 'Transcribing…', error, errorActions = [],
  onDismiss, mode = 'clean', onModeChange, cleanDisabledReason, holding = false, onStart, onStop, onCancel, size = 'md', className = '',
  preparingLabel = 'Getting speech ready on this device…', device, onDevice = false,
}: DictationButtonProps) {
  const glyph = size === 'sm' ? 'icon-sm' : 'icon';
  // Say each change once, as it happens.
  const said = useRef<string>('');
  const blocked = state === 'idle' && !!disabledReason;
  const words = state === 'requesting' ? 'Allow microphone…'
    : state === 'listening' ? 'Listening'
    : state === 'preparing' ? preparingLabel
    : state === 'finalizing' ? 'Finishing…'
    : state === 'cleaning' ? 'Cleaning up…'
    : state === 'processing' ? processingLabel
    : state === 'waiting' ? 'Waiting for connection…'
    : state === 'error' ? (error ?? "Couldn't transcribe.")
    : '';
  useEffect(() => {
    if (!words || said.current === `${state}:${words}`) { if (!words) said.current = ''; return; }
    said.current = `${state}:${words}`;
    announce(words, state === 'error' ? 'assertive' : 'polite');
  }, [state, words]);

  const cancel = (
    <Tooltip content="Cancel" describe={false}>
      <Button variant="ghost" size="icon-sm" aria-label="Cancel dictation" icon={<X aria-hidden />} onClick={onCancel} />
    </Tooltip>
  );

  const here = onDevice ? (
    <Tooltip content="On this device" describe={false}>
      <span className="strata-dict__device" role="img" aria-label="On this device"><Laptop aria-hidden /></span>
    </Tooltip>
  ) : null;

  let body: ReactNode;
  if (state === 'idle' && blocked && reasonAction) {
    body = (
      <Popover variant="ghost" size={glyph} icon={<Mic aria-hidden />} aria-label="Dictate" panelClassName="strata-dict__panel" align="end">
        {() => (
          <div className="strata-dict__why">
            <p className="strata-dict__reason">{disabledReason}</p>
            {reasonAction.href
              ? <LinkButton href={reasonAction.href} variant="link" size="sm">{reasonAction.label}</LinkButton>
              : <Button variant="link" size="sm" onClick={reasonAction.onSelect}>{reasonAction.label}</Button>}
          </div>
        )}
      </Popover>
    );
  } else if (state === 'idle') {
    body = (
      <>
        {blocked
          ? <Button variant="ghost" size={glyph} aria-label="Dictate" icon={<Mic aria-hidden />} disabled disabledReason={disabledReason} reasonShown tipSide="bottom" tipAlign="end" />
          : (
            <Tooltip content="Dictate" shortcut={DICTATION_KEYS} describe={false} align="end">
              <Button variant="ghost" size={glyph} aria-label="Dictate" pressed={false} icon={<Mic aria-hidden />} onClick={onStart} />
            </Tooltip>
          )}
        {onModeChange && !blocked && (
          <Menu
            size="icon-sm" variant="ghost" icon={<ChevronDown aria-hidden />} aria-label={`Dictation mode: ${MODE_LABEL[mode]}`} align="end" panelClassName="strata-dict__panel"
            items={[
              ...(['clean', 'raw'] as const).map((m) => ({
                label: MODE_LABEL[m], checked: mode === m, onSelect: () => onModeChange(m),
                ...(m === 'clean' && cleanDisabledReason ? { disabled: true, reason: cleanDisabledReason } : {}),
              })),
              ...(device ? ['separator' as const, {
                label: 'Transcribe on this device', detail: 'Audio stays on this device', box: true, checked: device.checked, onSelect: () => device.onChange(!device.checked),
                ...(device.disabledReason ? { disabled: true, reason: device.disabledReason } : {}),
              }] : []),
            ]}
          />
        )}
      </>
    );
  } else if (state === 'listening') {
    const near = elapsed >= warnSeconds;
    body = (
      <span className="strata-dict__pill" data-state="listening">
        <span className="strata-dict__dot" aria-hidden />
        {here}
        <LevelMeter level={level} />
        <span className="strata-dict__clock" data-near={near || undefined} role="timer">{dictationClock(elapsed)}</span>
        <Tooltip content={holding ? 'Release to finish' : 'Stop'} shortcut={holding ? undefined : DICTATION_KEYS} describe={false} align="end">
          <Button variant="ghost" size="icon-sm" aria-label="Dictate" pressed icon={<Square aria-hidden className="strata-dict__stop" />} onClick={onStop} />
        </Tooltip>
        {cancel}
      </span>
    );
  } else if (state === 'error') {
    // The mic's place keeps its footprint; what went wrong and what to do open under the toolbar (like the reason
    // panel), as buttons, never over the toolbar's own controls.
    body = (
      <>
        <span className="strata-dict__spot" aria-hidden><Mic className="strata-dict__glyph" /></span>
        <span className="strata-dict__pill strata-dict__recover" data-state="error" role="group" aria-label="Dictation">
          <span className="strata-dict__recover-head">
            <span className="strata-dict__text">{words}</span>
            {onDismiss && (
              <Tooltip content="Dismiss" describe={false}>
                <Button variant="ghost" size="icon-sm" aria-label="Dismiss" icon={<X aria-hidden />} onClick={onDismiss} />
              </Tooltip>
            )}
          </span>
          {errorActions.length > 0 && (
            <span className="strata-dict__recover-actions">
              {errorActions.map((a, i) => {
                const variant = EMPHASIS_VARIANT[a.emphasis ?? (i === 0 ? 'primary' : 'quiet')];
                return a.href
                  ? <LinkButton key={a.label} href={a.href} variant={variant} size="sm">{a.label}</LinkButton>
                  : <Button key={a.label} variant={variant} size="sm" onClick={a.onSelect}>{a.label}</Button>;
              })}
            </span>
          )}
        </span>
      </>
    );
  } else {
    // Asking for the microphone, with the server, or waiting for the network.
    body = (
      <span className="strata-dict__pill" data-state={state}>
        {state === 'requesting'
          ? <Mic className="strata-dict__glyph" aria-hidden />
          : <Loader2 className="strata-dict__spinner" aria-hidden />}
        {here}
        <span className="strata-dict__text">{words}</span>
        {cancel}
      </span>
    );
  }
  return <span className={`strata-dict ${className}`.trim()} data-state={blocked ? 'disabled' : state} data-size={size}>{body}</span>;
}
