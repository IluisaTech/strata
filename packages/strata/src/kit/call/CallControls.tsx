/**
 * `CallControls`: the microphone, camera, screen share and leave controls,
 * with a device menu beside the microphone and the camera.
 *
 *  - The keys are Meet's: ⌘D / Ctrl+D the microphone, ⌘E / Ctrl+E the
 *    camera, shown in each tooltip and given as `aria-keyshortcuts`. Only the
 *    most recently mounted set with `shortcuts` on answers them, so a docked
 *    bar and a stage open at once never toggle twice.
 *  - A microphone or camera that is off is a solid red button (Meet's): muted
 *    reads at a glance, and on never looks disabled.
 *  - A blocked device keeps its button, slashed with a warning dot; the button
 *    opens why, how to allow it in this browser, and Try again, never a
 *    modal. A missing one is disabled with its reason and the same dot.
 *  - `size="sm"` is the docked bar's: glyph buttons only, Leave a glyph too.
 *  - The meeting row adds, each only when its handler is given: Share opening
 *    the share picker (`onShareOpen`), Effects, Reactions, Raise hand
 *    (⌘⇧K / Ctrl+Shift+K), Layout (one menu: the layouts, then `layoutItems`
 *    such as Unpin), Captions (`onCaptionsChange`; disabled with its reason
 *    while they can't show), Chat and People toggles with their counts, and a More
 *    menu with Settings and, for the host, Lock meeting.
 *  - With `isHost` and `onEndForAll` (whoever may end the call), Leave opens one small
 *    panel: Leave, and End for everyone in the destructive fill with what it
 *    does under it. Two clicks end the call; the panel is the confirm.
 *    Without it Leave leaves at once.
 */
import { useEffect, useRef, type ReactNode } from 'react';
import {
  ChevronUp, Hand, LayoutGrid, Lock, Maximize2, MessageSquare, Mic, MicOff, MonitorUp, MoreHorizontal, PhoneOff, ScreenShareOff, Settings,
  Sparkles, Subtitles, Users, Video, VideoOff,
} from 'lucide-react';
import { ReactionsMenu } from './ReactionsMenu';
import { Button } from '../Button';
import { Popover } from '../Popover';
import { Menu, type MenuEntry } from '../Menu';
import { Tooltip } from '../Tooltip';
import { matchesKeys, detectPlatform } from '../Kbd';
import { DevicePicker, accessHowTo, accessText, type DevicePickerProps } from './DevicePicker';
import type { DeviceAccess } from './model';

export interface CallControlsProps {
  /** Whether your microphone is on. */
  micOn: boolean;
  /** Called with the new state (the button, or ⌘D / Ctrl+D). */
  onMicChange: (on: boolean) => void;
  /** Whether your camera is on. */
  cameraOn: boolean;
  /** Called with the new state (the button, or ⌘E / Ctrl+E). */
  onCameraChange: (on: boolean) => void;
  /** Whether you are sharing your screen. */
  sharing?: boolean;
  /** Starts or stops sharing. Without it there is no share button. */
  onShareChange?: (on: boolean) => void;
  /** Why sharing is off here ("Sharing is off in this call"); the button stays, disabled with the reason. */
  shareDisabledReason?: string;
  /** Opens the share picker (a screen, or an Iluisa file) instead of starting a screen share at once. While sharing, the button stops it. */
  onShareOpen?: () => void;
  /** Opens your background effects (the settings' Effects tab). */
  onEffects?: () => void;
  /** An effect is on: the Effects button is pressed. */
  effectsOn?: boolean;
  /** Sends a reaction. With it, the Reactions menu. */
  onReact?: (emoji: string) => void;
  /** Why reactions are off ("Reactions are off in this meeting"). */
  reactionsDisabledReason?: string;
  /** Whether your hand is up. */
  handRaised?: boolean;
  /** Raises or lowers your hand (the button, or ⌘⇧K / Ctrl+Shift+K). */
  onHandChange?: (raised: boolean) => void;
  /** Whether captions show over the stage. */
  captionsOn?: boolean;
  /** Shows or hides captions. With it, the Captions button. */
  onCaptionsChange?: (on: boolean) => void;
  /** Why captions can't show now ("Captions show while the meeting is transcribed"); the button stays, disabled with the reason. */
  captionsDisabledReason?: string;
  /** Whether the chat panel is open. */
  chatOpen?: boolean;
  /** Opens or closes the chat panel. */
  onChatChange?: (open: boolean) => void;
  /** Unread messages, drawn on the Chat button. */
  chatUnread?: number;
  /** Whether the people panel is open. */
  peopleOpen?: boolean;
  /** Opens or closes the people panel. */
  onPeopleChange?: (open: boolean) => void;
  /** How many are in the call, drawn on the People button. */
  peopleCount?: number;
  /** How many wait in the lobby: a dot on People, and said in its name. */
  lobbyCount?: number;
  /** Opens the call settings (More › Settings). */
  onSettings?: () => void;
  /** The current layout (the Layout menu). */
  layout?: string;
  /** Picks a layout. With it, a Layout button whose menu lists the layouts, one level deep. */
  onLayoutChange?: (layout: string) => void;
  /** The layouts offered. Default grid, gallery, speaker. */
  layouts?: { value: string; label: string }[];
  /** More entries in the Layout menu, after the layouts (Unpin Ada). */
  layoutItems?: MenuEntry[];
  /** You run the meeting: Lock meeting in More, and End for everyone with `onEndForAll`. */
  isHost?: boolean;
  /** The meeting is locked: nobody new can join. */
  locked?: boolean;
  /** Locks or unlocks the meeting (host). */
  onLockChange?: (locked: boolean) => void;
  /** Ends the call for everyone. With `isHost`, Leave opens a panel with Leave and End for everyone. */
  onEndForAll?: () => void;
  /** End for everyone is on its way: its button is busy. */
  ending?: boolean;
  /** Which way the leave panel opens. Default `top`; the docked bar in a rail wants `right`, past the rail, so it covers nobody. */
  leaveSide?: 'top' | 'right';
  /** Leaves the call. */
  onLeave: () => void;
  /** Whether the browser lets the call use the microphone. Default `granted`. */
  micAccess?: DeviceAccess;
  /** The same for the camera. Default `granted`. */
  cameraAccess?: DeviceAccess;
  /** Asks the browser again after a block. */
  onRetryAccess?: (kind: 'microphone' | 'camera') => void;
  /** The device lists and choice. With them, the microphone and the camera each get a device menu. */
  devices?: Omit<DevicePickerProps, 'show' | 'micAccess' | 'cameraAccess' | 'onRetryAccess' | 'className'>;
  /** Opens the full call page (the docked bar's expand). */
  onExpand?: () => void;
  /** The ⋯ menu: record, notes, copy link, layout. */
  more?: MenuEntry[];
  /** `md` (default): the stage's row, Leave with its word. `sm`: the docked bar's glyph row. */
  size?: 'md' | 'sm';
  /** Answers ⌘D / Ctrl+D and ⌘E / Ctrl+E. Default on. */
  shortcuts?: boolean;
  /** The leave button's word. Default "Leave". */
  leaveLabel?: string;
  /** What the call is called in End for everyone ("meeting", "huddle"). Default "meeting". */
  callNoun?: string;
  /** More controls, after the share button. */
  children?: ReactNode;
  className?: string;
}

const MIC_KEYS = 'mod+d';
const CAMERA_KEYS = 'mod+e';
const HAND_KEYS = 'mod+shift+k';

const LAYOUTS = [{ value: 'grid', label: 'Grid' }, { value: 'gallery', label: 'Large gallery' }, { value: 'speaker', label: 'Speaker' }];

/** The sets with shortcuts on, newest last: only the newest answers. */
const owners: { current: { mic: () => void; camera: () => void; hand: () => void } }[] = [];
let listening = false;
function onKey(e: KeyboardEvent) {
  const top = owners[owners.length - 1];
  if (!top || e.defaultPrevented || e.repeat) return;
  const platform = detectPlatform();
  if (matchesKeys(e, MIC_KEYS, platform)) { e.preventDefault(); top.current.mic(); }
  else if (matchesKeys(e, CAMERA_KEYS, platform)) { e.preventDefault(); top.current.camera(); }
  else if (matchesKeys(e, HAND_KEYS, platform)) { e.preventDefault(); top.current.hand(); }
}

/** The call's controls. See the module comment. */
export function CallControls({
  micOn, onMicChange, cameraOn, onCameraChange, sharing = false, onShareChange, shareDisabledReason, onShareOpen, onLeave,
  onEffects, effectsOn = false, onReact, reactionsDisabledReason, handRaised = false, onHandChange,
  captionsOn = false, onCaptionsChange, captionsDisabledReason,
  chatOpen = false, onChatChange, chatUnread = 0, peopleOpen = false, onPeopleChange, peopleCount, lobbyCount = 0,
  onSettings, layout, onLayoutChange, layouts = LAYOUTS, layoutItems, isHost = false, locked = false, onLockChange, onEndForAll, ending = false, leaveSide = 'top',
  micAccess = 'granted', cameraAccess = 'granted', onRetryAccess, devices, onExpand, more, size = 'md', shortcuts = true,
  leaveLabel = 'Leave', callNoun = 'meeting', children, className = '',
}: CallControlsProps) {
  const micUsable = micAccess === 'granted' || micAccess === 'prompt';
  const camUsable = cameraAccess === 'granted' || cameraAccess === 'prompt';
  const handlers = useRef({ mic: () => {}, camera: () => {}, hand: () => {} });
  handlers.current = {
    mic: () => { if (micUsable) onMicChange(!micOn); },
    camera: () => { if (camUsable) onCameraChange(!cameraOn); },
    hand: () => { onHandChange?.(!handRaised); },
  };
  useEffect(() => {
    if (!shortcuts || typeof window === 'undefined') return undefined;
    owners.push(handlers);
    if (!listening) { window.addEventListener('keydown', onKey); listening = true; }
    return () => {
      const i = owners.indexOf(handlers);
      if (i >= 0) owners.splice(i, 1);
      if (!owners.length && listening) { window.removeEventListener('keydown', onKey); listening = false; }
    };
  }, [shortcuts]);

  const glyph = size === 'sm' ? 'icon-sm' : 'icon';
  const deviceMenu = (kinds: ('microphone' | 'speaker' | 'camera')[], name: string) => devices && (
    <Popover
      size="icon-sm" variant="ghost" side="top" align="start" aria-label={name} title={name}
      icon={<ChevronUp aria-hidden className="h-3.5 w-3.5" />} panelClassName="strata-call-panel"
    >
      {() => (
        <DevicePicker {...devices} show={kinds} micAccess={micAccess} cameraAccess={cameraAccess} onRetryAccess={onRetryAccess} />
      )}
    </Popover>
  );

  const device = (kind: 'microphone' | 'camera', on: boolean, access: DeviceAccess, toggle: () => void, keys: string) => {
    const OnIcon = kind === 'microphone' ? Mic : Video;
    const OffIcon = kind === 'microphone' ? MicOff : VideoOff;
    const word = kind === 'microphone' ? (on ? 'Mute' : 'Unmute') : (on ? 'Turn off camera' : 'Turn on camera');
    if (access === 'denied') {
      const why = accessText(kind, access);
      return (
        <Popover
          size={glyph} variant="secondary" side="top" aria-label={why} title={why}
          icon={<span className="strata-call-ctl__warn"><OffIcon aria-hidden className="h-4 w-4" /></span>} panelClassName="strata-call-panel"
        >
          {(close) => (
            <div className="strata-call-blocked">
              <p className="strata-call-blocked__title">{why}</p>
              <p className="strata-call-blocked__text">{accessHowTo(kind)}{kind === 'microphone' ? ' You can still listen.' : ''}</p>
              {onRetryAccess && <Button variant="secondary" size="sm" onClick={() => { close(); onRetryAccess(kind); }}>Try again</Button>}
            </div>
          )}
        </Popover>
      );
    }
    if (access === 'missing') {
      return (
        <Button size={glyph} variant="secondary" aria-label={word} disabled disabledReason={accessText(kind, access)} reasonShown tipSide="top" tipAlign="start"
          icon={<span className="strata-call-ctl__warn" data-missing><OffIcon aria-hidden className="h-4 w-4" /></span>} />
      );
    }
    return (
      <Tooltip content={word} shortcut={keys} side="top" describe={false}>
        <Button size={glyph} variant="secondary" tone={on ? undefined : 'danger'} aria-label={word} onClick={toggle}
          icon={on ? <OnIcon aria-hidden className="h-4 w-4" /> : <OffIcon aria-hidden className="h-4 w-4" />} />
      </Tooltip>
    );
  };

  const shareWord = sharing ? 'Stop sharing' : onShareOpen ? 'Share' : 'Share screen';
  const onShare = () => (sharing ? onShareChange?.(false) : onShareOpen ? onShareOpen() : onShareChange?.(true));
  const toggle = (on: boolean, word: string, Icon: typeof Users, change: (next: boolean) => void, badge?: ReactNode, name = word) => (
    <Tooltip content={word} side="top" describe={false}>
      <span className="strata-call-ctl__badged">
        <Button size={glyph} variant="secondary" aria-label={name} pressed={on} onClick={() => change(!on)} icon={<Icon aria-hidden className="h-4 w-4" />} />
        {badge}
      </span>
    </Tooltip>
  );
  const moreItems: MenuEntry[] = [
    ...(onSettings ? [{ label: 'Settings', icon: <Settings aria-hidden className="h-4 w-4" />, onSelect: onSettings }] : []),
    ...(isHost && onLockChange ? [{ label: 'Lock meeting', icon: <Lock aria-hidden className="h-4 w-4" />, checked: locked, onSelect: () => onLockChange(!locked) }] : []),
    ...(more && more.length ? [...(onSettings || (isHost && onLockChange) ? ['separator' as const] : []), ...more] : []),
  ];
  const layoutMenu: MenuEntry[] = onLayoutChange ? [
    ...layouts.map((l) => ({ label: l.label, checked: l.value === layout, onSelect: () => onLayoutChange(l.value) })),
    ...(layoutItems && layoutItems.length ? ['separator' as const, ...layoutItems] : []),
  ] : [];
  const layoutName = layouts.find((l) => l.value === layout)?.label;
  const peopleName = `People${peopleCount != null ? `, ${peopleCount}` : ''}${lobbyCount ? `, ${lobbyCount} waiting in the lobby` : ''}`;
  const leaveMenu = isHost && !!onEndForAll;
  const leaveIcon = <PhoneOff aria-hidden className="h-4 w-4" />;
  const leavePanel = (close: () => void) => (
    <div className="strata-call-leavepanel">
      <Button variant="secondary" onClick={() => { close(); onLeave(); }} icon={leaveIcon}>{`${leaveLabel} ${callNoun}`}</Button>
      <div className="strata-call-leavepanel__end">
        <Button variant="primary" tone="danger" busy={ending} onClick={() => { close(); onEndForAll?.(); }}>{`End ${callNoun} for everyone`}</Button>
        <p className="strata-call-leavepanel__note">Everyone is removed from the call.</p>
      </div>
    </div>
  );
  return (
    <div className={`strata-call-controls ${className}`.trim()} role="group" aria-label="Call controls" data-size={size}>
      <span className="strata-call-ctl" data-off={!micOn || !micUsable || undefined}>
        {device('microphone', micOn, micAccess, () => handlers.current.mic(), MIC_KEYS)}
        {micUsable && deviceMenu(['microphone', 'speaker'], 'Microphone and speaker')}
      </span>
      <span className="strata-call-ctl" data-off={!cameraOn || !camUsable || undefined}>
        {device('camera', cameraOn, cameraAccess, () => handlers.current.camera(), CAMERA_KEYS)}
        {camUsable && deviceMenu(['camera'], 'Camera')}
      </span>
      {(onShareChange || onShareOpen) && (
        shareDisabledReason
          ? <Button size={glyph} variant="secondary" aria-label="Share screen" disabled disabledReason={shareDisabledReason} reasonShown tipSide="top" icon={<MonitorUp aria-hidden className="h-4 w-4" />} />
          : (
            <Tooltip content={shareWord} side="top" describe={false}>
              <Button size={glyph} variant="secondary" aria-label={shareWord} pressed={sharing} onClick={onShare}
                icon={sharing ? <ScreenShareOff aria-hidden className="h-4 w-4" /> : <MonitorUp aria-hidden className="h-4 w-4" />} />
            </Tooltip>
          )
      )}
      {onEffects && toggle(effectsOn, 'Effects', Sparkles, () => onEffects())}
      {onReact && <ReactionsMenu onReact={onReact} size={size} disabledReason={reactionsDisabledReason} />}
      {onHandChange && (
        <Tooltip content={handRaised ? 'Lower hand' : 'Raise hand'} shortcut={HAND_KEYS} side="top" describe={false}>
          <Button size={glyph} variant="secondary" aria-label="Raise hand" pressed={handRaised} onClick={() => handlers.current.hand()} icon={<Hand aria-hidden className="h-4 w-4" />} />
        </Tooltip>
      )}
      {children}
      {onLayoutChange && (
        <Menu size={glyph} variant="secondary" side="top" align="end" aria-label={layoutName ? `Layout, ${layoutName}` : 'Layout'}
          icon={<LayoutGrid aria-hidden className="h-4 w-4" />} items={layoutMenu} />
      )}
      {onCaptionsChange && (
        captionsDisabledReason
          ? <Button size={glyph} variant="secondary" aria-label="Captions" disabled disabledReason={captionsDisabledReason} reasonShown tipSide="top" icon={<Subtitles aria-hidden className="h-4 w-4" />} />
          : toggle(captionsOn, captionsOn ? 'Hide captions' : 'Show captions', Subtitles, onCaptionsChange, null, 'Captions')
      )}
      {onChatChange && toggle(chatOpen, 'Chat', MessageSquare, onChatChange,
        chatUnread > 0 ? <span className="strata-call-ctl__badge" aria-hidden>{chatUnread > 99 ? '99+' : chatUnread}</span> : null,
        chatUnread > 0 ? `Chat, ${chatUnread} unread` : 'Chat')}
      {onPeopleChange && toggle(peopleOpen, 'People', Users, onPeopleChange,
        lobbyCount > 0 ? <span className="strata-call-ctl__badge" data-lobby aria-hidden>{lobbyCount}</span>
          : peopleCount != null ? <span className="strata-call-ctl__badge" data-quiet aria-hidden>{peopleCount}</span> : null,
        peopleName)}
      {moreItems.length > 0 && <Menu size={glyph} variant="ghost" side="top" align="end" aria-label="More call actions" icon={<MoreHorizontal aria-hidden className="h-4 w-4" />} items={moreItems} />}
      {onExpand && (
        <Tooltip content="Open the call" side="top" describe={false}>
          <Button size={glyph} variant="ghost" aria-label="Open the call" onClick={onExpand} icon={<Maximize2 aria-hidden className="h-4 w-4" />} />
        </Tooltip>
      )}
      <span className="strata-call-controls__gap" aria-hidden />
      {leaveMenu
        ? (
          <Popover
            size={size === 'sm' ? 'icon-sm' : undefined} variant="danger" side={leaveSide} align="end"
            aria-label={leaveLabel} title={`${leaveLabel} or end the ${callNoun}`} panelClassName="strata-call-panel strata-call-leavepanel-panel"
            icon={leaveIcon} label={size === 'sm' ? undefined : leaveLabel} chevron={size !== 'sm'}
          >
            {leavePanel}
          </Popover>
        )
        : size === 'sm'
          ? (
            <Tooltip content={leaveLabel} side="top" describe={false}>
              <Button size="icon-sm" variant="danger" aria-label={leaveLabel} onClick={onLeave} icon={leaveIcon} />
            </Tooltip>
          )
          : <Button variant="danger" onClick={onLeave} icon={leaveIcon}>{leaveLabel}</Button>}
    </div>
  );
}
