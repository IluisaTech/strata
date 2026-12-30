// @vitest-environment jsdom
/**
 * Meeting parts: the grid fills a wide stage, a poor connection shows only once
 * it lasts, the presenter stage shows a screen or a live file with follow, edit
 * and access controls, the share picker's states, effects, settings tabs,
 * reactions and the hand (with its shortcut), the People panel's lobby and host
 * menus, chat, the lobby and scheduled join cards, captions and recording. Each
 * state renders, is named, works from the keyboard, and passes axe.
 */
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { detectPlatform } from '../Kbd';
import { axeCheck } from '../testing';
import {
  CALL_REACTIONS, CallBar, CallChatPanel, CallControls, CallGrid, CallSettingsDialog, CallTranscriptPanel, CaptionsOverlay, EffectsPicker, LobbyCard,
  MeetingJoinCard, ParticipantsPanel, ReactionsMenu, RecordingIndicator, ShareAccessCard, SharePicker, ShareStage, VideoTile,
  callOrdinal, fileKindWord, transcriptRuns, gridFit, meetingWhen, participantText, raisedHands, tileOrder,
  type CallParticipant, type SharedFile,
} from './index';

afterEach(() => { cleanup(); vi.useRealTimers(); });

const P = (id: string, name: string, more: Partial<CallParticipant> = {}): CallParticipant => ({ id, name, ...more });
const ME = P('me', 'Lee Wong', { isLocal: true, role: 'host' });
const ADA = P('ada', 'Ada Moss', { level: 0.5, role: 'presenter' });
const SAM = P('sam', 'Sam Okafor', { muted: true, role: 'attendee', hand: 2 });
const KIM = P('kim', 'Kim Park', { role: 'attendee', hand: 1, hostMuted: true });
const GUEST = P('g1', 'Rae Diaz', { kind: 'guest' });
const many = (n: number) => Array.from({ length: n }, (_, i) => P(`p${i}`, `Person ${i + 1}`));
const DOC: SharedFile = { id: 'f1', kind: 'doc', name: 'Q3 plan', location: 'Finance' };
const mod = (key: string, more: Partial<KeyboardEvent> = {}) => ({ key, ctrlKey: detectPlatform() !== 'mac', metaKey: detectPlatform() === 'mac', ...more });
const t0 = new Date(2026, 10, 14, 10, 0).getTime();
const ownAlert = () => { const all = screen.getAllByRole('alert').filter((e) => !e.closest('[data-strata-announcer]')); expect(all).toHaveLength(1); return all[0]; };
/** The part's own status line (the kit's announcer is a status too, and outlives each test). */
const ownStatus = () => { const all = screen.getAllByRole('status').filter((e) => !e.closest('[data-strata-announcer]')); expect(all).toHaveLength(1); return all[0]; };

describe('meeting model', () => {
  it('fits tiles to the stage at 16:9', () => {
    expect(gridFit(6, 1200, 600)).toMatchObject({ cols: 3, rows: 2 });
    expect(gridFit(6, 600, 900)).toMatchObject({ cols: 2, rows: 3 });
    expect(gridFit(1, 800, 450).cols).toBe(1);
    expect(gridFit(49, 1600, 900).cols * gridFit(49, 1600, 900).rows).toBeGreaterThanOrEqual(49);
    expect(gridFit(5, 0, 0).cols).toBe(3);
  });

  it('orders hands and spotlights, and says them in words', () => {
    expect(raisedHands([ADA, SAM, KIM]).map((p) => p.id)).toEqual(['kim', 'sam']);
    expect(tileOrder([ADA, SAM, KIM], null, 'ada', ['kim']).map((p) => p.id)[0]).toBe('kim');
    expect(callOrdinal(1)).toBe('1st');
    expect(callOrdinal(12)).toBe('12th');
    expect(callOrdinal(22)).toBe('22nd');
    expect(participantText(KIM)).toBe('Kim Park, hand raised, 1st in line, muted by the host');
    expect(fileKindWord('board')).toBe('Whiteboard');
    expect(CALL_REACTIONS).toHaveLength(5);
  });

  it('writes when a meeting is', () => {
    const m = { start: t0, end: t0 + 30 * 60_000 };
    expect(meetingWhen(m, t0 - 12 * 60_000)).toBe('Today 10:00–10:30 · starts in 12 min');
    expect(meetingWhen(m, t0 + 5 * 60_000)).toBe('Today 10:00–10:30 · started 5 min ago');
    expect(meetingWhen(m, t0 + 40 * 60_000)).toBe('Today 10:00–10:30 · ended at 10:30');
    expect(meetingWhen(m, t0 - 86_400_000 + 60 * 60_000)).toMatch(/^Tomorrow 10:00/);
  });
});

describe('VideoTile meeting marks', () => {
  it('shows the hand, host mute, spotlight, pin, guest and a reaction', () => {
    const { container } = render(<>
      <VideoTile participant={KIM} spotlight pinned onPin={() => {}} />
      <VideoTile participant={{ ...GUEST, reaction: { emoji: '👏', key: 1 } }} size="strip" />
    </>);
    expect(screen.getByRole('group', { name: 'Kim Park, hand raised, 1st in line, muted by the host, pinned, spotlighted' })).toBeTruthy();
    expect(container.querySelector('.strata-call-hand__place')?.textContent).toBe('1');
    expect(container.querySelector('.strata-call-muted[data-host]')).toBeTruthy();
    expect(screen.getByText('Spotlight')).toBeTruthy();
    expect(screen.getByText('Guest')).toBeTruthy();
    expect(container.querySelector('.strata-call-tile__burst')?.textContent).toBe('👏');
  });

  it('shows a poor connection only once it lasts, a lost one at once', () => {
    vi.useFakeTimers();
    const tile = (q: CallParticipant['quality']) => <VideoTile participant={P('a', 'Ada', { quality: q })} />;
    const { rerender, container } = render(tile('poor'));
    expect(container.querySelector('.strata-call-quality')).toBeNull();
    act(() => { vi.advanceTimersByTime(3100); });
    expect(container.querySelector('.strata-call-quality[data-quality="poor"]')).toBeTruthy();
    rerender(tile('good'));
    expect(container.querySelector('.strata-call-quality')).toBeTruthy();
    act(() => { vi.advanceTimersByTime(3100); });
    expect(container.querySelector('.strata-call-quality')).toBeNull();
    rerender(tile('lost'));
    expect(container.querySelector('.strata-call-quality[data-quality="lost"]')).toBeTruthy();
  });
});

describe('CallBar faces are quiet', () => {
  it('draws a meter only on whoever speaks, and a hand when it is up', () => {
    const { container } = render(<CallBar scope="#infra" status="connected" participants={[{ ...ME, role: undefined }, ADA, P('x', 'Xu Li', { level: 0 }), { ...SAM, quality: 'poor' }]} qualityHoldMs={0} />);
    expect(container.querySelectorAll('.strata-call-bar__mark .strata-call-meter')).toHaveLength(1);
    expect(container.querySelectorAll('.strata-call-bar__hand')).toHaveLength(1);
    expect(container.querySelectorAll('.strata-call-bar__signal')).toHaveLength(1);
    expect(screen.getByText('Sam Okafor, hand raised, muted')).toBeTruthy();
  });
});

describe('CallGrid gallery and spotlight', () => {
  it('pages a large gallery at 49 and puts the spotlighted first', () => {
    render(<CallGrid label="Call" layout="gallery" participants={many(60)} spotlightIds={['p40']} />);
    const region = screen.getByRole('region', { name: 'Call' });
    expect(region.getAttribute('data-layout')).toBe('gallery');
    const tiles = within(region).getAllByRole('group');
    expect(tiles[0].getAttribute('aria-label')).toMatch(/^Person 41, spotlighted/);
    expect(screen.getByRole('button', { name: /12 more people/ })).toBeTruthy();
  });
});

describe('ShareStage', () => {
  const people = [ADA, SAM, KIM];

  it('shows someone else\'s screen and pins a person over it', () => {
    const onPin = vi.fn();
    const screenTile = P('ada:screen', 'Ada Moss', { isScreen: true });
    const { rerender } = render(<ShareStage label="Stage" presenter={ADA} screen={screenTile} participants={people} onPin={onPin} />);
    expect(screen.getByText('Ada Moss is presenting')).toBeTruthy();
    expect(within(screen.getByRole('list', { name: 'Everyone in the call' })).getAllByRole('listitem')).toHaveLength(3);
    rerender(<ShareStage label="Stage" presenter={ADA} screen={screenTile} participants={people} onPin={onPin} pinnedId="sam" />);
    fireEvent.click(screen.getByRole('button', { name: "Show Ada Moss's screen" }));
    expect(onPin).toHaveBeenCalledWith(null);
  });

  it('gives your own screen one Stop sharing', () => {
    const onStop = vi.fn();
    render(<ShareStage label="Stage" presenter={ME} screen={P('me:screen', 'Lee Wong', { isScreen: true, isLocal: true })} participants={people} onStop={onStop} />);
    expect(screen.getByText("You're presenting")).toBeTruthy();
    expect(screen.getByText('Everyone in the call sees your screen.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Stop sharing' }));
    expect(onStop).toHaveBeenCalled();
  });

  it('lets a viewer of a live file follow, or look around and come back', () => {
    const onFollow = vi.fn();
    const { rerender } = render(<ShareStage label="Stage" presenter={ADA} file={DOC} content={<div>editor</div>} participants={people} following onFollowChange={onFollow} />);
    expect(screen.getByText('Q3 plan')).toBeTruthy();
    expect(screen.getByText('Doc · Shared by Ada Moss')).toBeTruthy();
    expect(screen.getByText('Following Ada Moss')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Stop following' }));
    expect(onFollow).toHaveBeenCalledWith(false);
    rerender(<ShareStage label="Stage" presenter={ADA} file={DOC} content={<div>editor</div>} participants={people} following={false} onFollowChange={onFollow} />);
    fireEvent.click(screen.getByRole('button', { name: 'Back to Ada Moss' }));
    expect(onFollow).toHaveBeenLastCalledWith(true);
  });

  it('gives the presenter of a live file edit, access and stop', async () => {
    const onEdit = vi.fn();
    const onShareWithThem = vi.fn();
    const onStop = vi.fn();
    const { container } = render(<ShareStage label="Stage" presenter={ME} file={DOC} content={<div>editor</div>} participants={people}
      othersCanEdit={false} onOthersCanEditChange={onEdit} noAccessCount={2} onShareWithThem={onShareWithThem} onStop={onStop} />);
    expect(screen.getByText('Doc · Shared by you')).toBeTruthy();
    fireEvent.click(screen.getByRole('switch', { name: 'Let others edit' }));
    expect(onEdit).toHaveBeenCalledWith(true);
    expect(screen.getByText("2 can't see this")).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Share with them' }));
    fireEvent.click(screen.getByRole('button', { name: 'Stop sharing' }));
    expect(onShareWithThem).toHaveBeenCalled();
    expect(onStop).toHaveBeenCalled();
    expect(await axeCheck(container)).toEqual([]);
  });

  it('keeps a live file mounted, hidden, while a person is pinned', () => {
    render(<ShareStage label="Stage" presenter={ADA} file={DOC} content={<div>editor</div>} participants={people} pinnedId="sam" onPin={() => {}} />);
    const content = document.querySelector('.strata-call-share__content')!;
    expect(content.hasAttribute('hidden')).toBe(true);
    expect(content.textContent).toBe('editor');
    expect(screen.getByRole('button', { name: 'Show Q3 plan' })).toBeTruthy();
  });
});

describe('SharePicker', () => {
  const base = { open: true, onClose: () => {}, onShareScreen: () => {} };

  it('shares a screen or a recent file', async () => {
    const onShareScreen = vi.fn();
    const onPick = vi.fn();
    render(<SharePicker {...base} onShareScreen={onShareScreen} files={[DOC, { id: 'f2', kind: 'kanban', name: 'Launch' }]} onPickFile={onPick} onBrowse={() => {}} query="" onQueryChange={() => {}} />);
    const dialog = screen.getByRole('dialog', { name: 'Share' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Share a screen, window or tab' }));
    expect(onShareScreen).toHaveBeenCalled();
    expect(within(dialog).getByText(/Share tab audio/)).toBeTruthy();
    expect(within(dialog).getByRole('list', { name: 'Recent files' })).toBeTruthy();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Share Q3 plan, Doc, in Finance' }));
    expect(onPick).toHaveBeenCalledWith(DOC);
    expect(within(dialog).getByRole('button', { name: 'Share Launch, Kanban board' })).toBeTruthy();
    expect(within(dialog).getByRole('button', { name: 'Browse…' })).toBeTruthy();
    expect(await axeCheck(dialog)).toEqual([]);
  });

  it('says loading, empty, no results and a failure', () => {
    const onRetry = vi.fn();
    const { rerender } = render(<SharePicker {...base} filesState="loading" />);
    expect(screen.getByText('Loading files')).toBeTruthy();
    rerender(<SharePicker {...base} files={[]} />);
    expect(ownStatus().textContent).toMatch(/No recent files/);
    rerender(<SharePicker {...base} files={[]} query="zeta" onQueryChange={() => {}} />);
    expect(screen.getByText('No files match "zeta"')).toBeTruthy();
    rerender(<SharePicker {...base} filesState="error" onRetry={onRetry} />);
    expect(ownAlert().textContent).toMatch(/didn't load/);
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(onRetry).toHaveBeenCalled();
  });

  it('reports the search as typed', () => {
    const onQuery = vi.fn();
    render(<SharePicker {...base} query="" onQueryChange={onQuery} />);
    fireEvent.change(screen.getByRole('searchbox', { name: 'Search files' }), { target: { value: 'plan' } });
    expect(onQuery).toHaveBeenCalledWith('plan');
  });

  it('keeps the screen action, disabled, with its reason', () => {
    render(<SharePicker {...base} screenDisabledReason="Your browser can't share a screen" />);
    const b = screen.getByRole('button', { name: /Share a screen, window or tab/ });
    expect(b.getAttribute('aria-disabled') === 'true' || b.hasAttribute('disabled')).toBe(true);
  });
});

describe('ShareAccessCard', () => {
  it('says each state and requests access', async () => {
    const onRequest = vi.fn();
    const { rerender, container } = render(<ShareAccessCard state="no-access" file={DOC} presenterName="Ada Moss" onRequestAccess={onRequest} />);
    expect(ownStatus().textContent).toMatch("You don't have access to Q3 plan");
    fireEvent.click(screen.getByRole('button', { name: 'Request access' }));
    expect(onRequest).toHaveBeenCalled();
    expect(await axeCheck(container)).toEqual([]);
    rerender(<ShareAccessCard state="requested" file={DOC} presenterName="Ada Moss" onRequestAccess={onRequest} />);
    expect(screen.getByText('Access requested')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Request access' })).toBeNull();
    rerender(<ShareAccessCard state="removed" file={DOC} />);
    expect(screen.getByText('Q3 plan was moved or deleted')).toBeTruthy();
    rerender(<ShareAccessCard state="presenter-lost-access" file={DOC} presenterName="Ada Moss" />);
    expect(screen.getByText('Ada Moss can no longer open Q3 plan.')).toBeTruthy();
    const onOpen = vi.fn();
    rerender(<ShareAccessCard state="ended" file={DOC} presenterName="Ada Moss" onOpen={onOpen} />);
    fireEvent.click(screen.getByRole('button', { name: 'Open file' }));
    expect(onOpen).toHaveBeenCalled();
  });
});

describe('EffectsPicker', () => {
  it('picks an effect or a picture, adds one, and says each state', async () => {
    const onChange = vi.fn();
    const { rerender, container } = render(<EffectsPicker value="none" onChange={onChange} images={[{ id: 'bg1', src: 'data:,', label: 'Office' }]} onAddImage={() => {}} />);
    expect(screen.getByRole('group', { name: 'Background' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'None' }).getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(screen.getByRole('button', { name: 'Blur (strong)' }));
    fireEvent.click(screen.getByRole('button', { name: 'Office' }));
    expect(onChange.mock.calls.map((c) => c[0])).toEqual(['blur-strong', 'bg1']);
    expect(screen.getByRole('button', { name: /Add image/ })).toBeTruthy();
    expect(await axeCheck(container)).toEqual([]);
    rerender(<EffectsPicker value="blur-light" onChange={onChange} state="loading" />);
    expect(screen.getByRole('button', { name: 'Blur (light)' }).getAttribute('aria-busy')).toBe('true');
    expect(ownStatus().textContent).toBe('Applying your background…');
    rerender(<EffectsPicker value="none" onChange={onChange} state="unsupported" />);
    const strong = screen.getByRole('button', { name: /Blur \(strong\)/ });
    expect(strong.getAttribute('aria-disabled') === 'true' || strong.hasAttribute('disabled')).toBe(true);
    const onRetry = vi.fn();
    rerender(<EffectsPicker value="blur-light" onChange={onChange} state="error" onRetry={onRetry} />);
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(onRetry).toHaveBeenCalled();
  });
});

describe('CallSettingsDialog', () => {
  it('opens on a tab and reports each setting', async () => {
    const onNoise = vi.fn();
    const onEcho = vi.fn();
    const onQuality = vi.fn();
    const onMirror = vi.fn();
    render(<CallSettingsDialog open onClose={() => {}} devices={{ microphones: [{ deviceId: 'm', label: 'Built-in' }], onSelect: () => {} }}
      effects={{ value: 'none', onChange: () => {} }} onNoiseSuppressionChange={onNoise} onEchoCancellationChange={onEcho} onVideoQualityChange={onQuality} onMirrorChange={onMirror} />);
    const dialog = screen.getByRole('dialog', { name: 'Call settings' });
    const tabs = within(dialog).getAllByRole('tab').map((t) => t.textContent);
    expect(tabs).toEqual(['Devices', 'Effects', 'Audio', 'Video', 'Shortcuts']);
    fireEvent.click(within(dialog).getByRole('tab', { name: 'Audio' }));
    fireEvent.click(within(dialog).getByRole('radio', { name: 'High' }));
    expect(onNoise).toHaveBeenCalledWith('high');
    fireEvent.click(within(dialog).getByRole('switch', { name: 'Echo cancellation' }));
    expect(onEcho).toHaveBeenCalledWith(false);
    fireEvent.click(within(dialog).getByRole('tab', { name: 'Video' }));
    fireEvent.click(within(dialog).getByRole('radio', { name: 'Data saver' }));
    expect(onQuality).toHaveBeenCalledWith('saver');
    fireEvent.click(within(dialog).getByRole('switch', { name: /Mirror my video/ }));
    expect(onMirror).toHaveBeenCalledWith(false);
    fireEvent.click(within(dialog).getByRole('tab', { name: 'Shortcuts' }));
    expect(within(dialog).getByRole('table', { name: 'Keyboard shortcuts in a call' })).toBeTruthy();
    expect(within(dialog).getByText('Raise or lower your hand')).toBeTruthy();
    expect(await axeCheck(dialog)).toEqual([]);
  });

  it('opens on Effects, and leaves the tab out without effects', () => {
    render(<CallSettingsDialog open onClose={() => {}} tab="effects" devices={{ onSelect: () => {} }} effects={{ value: 'none', onChange: () => {} }} />);
    expect(screen.getByRole('tab', { name: 'Effects' }).getAttribute('aria-selected')).toBe('true');
    expect(screen.getByRole('group', { name: 'Background' })).toBeTruthy();
    cleanup();
    render(<CallSettingsDialog open onClose={() => {}} tab="effects" devices={{ onSelect: () => {} }} />);
    expect(screen.queryByRole('tab', { name: 'Effects' })).toBeNull();
    expect(screen.getByRole('tab', { name: 'Devices' }).getAttribute('aria-selected')).toBe('true');
  });
});

describe('ReactionsMenu and the hand', () => {
  it('sends a reaction by name and raises the hand', async () => {
    const onReact = vi.fn();
    const onHand = vi.fn();
    render(<ReactionsMenu onReact={onReact} onHandChange={onHand} />);
    fireEvent.click(screen.getByRole('button', { name: 'Reactions' }));
    const group = screen.getByRole('group', { name: 'Send a reaction' });
    expect(within(group).getAllByRole('button').map((b) => b.getAttribute('aria-label'))).toEqual(['Like', 'Love', 'Laugh', 'Applause', 'Surprised']);
    fireEvent.click(within(group).getByRole('button', { name: 'Applause' }));
    expect(onReact).toHaveBeenCalledWith('👏');
    fireEvent.click(screen.getByRole('button', { name: 'Reactions' }));
    fireEvent.click(screen.getByRole('button', { name: 'Raise hand' }));
    expect(onHand).toHaveBeenCalledWith(true);
  });

  it('stays, disabled, when reactions are off', () => {
    render(<ReactionsMenu onReact={() => {}} disabledReason="Reactions are off in this meeting" />);
    const b = screen.getByRole('button', { name: 'Reactions' });
    expect(b.getAttribute('aria-disabled') === 'true' || b.hasAttribute('disabled')).toBe(true);
  });
});

describe('CallControls meeting buttons', () => {
  const base = { micOn: true, cameraOn: true, onMicChange: () => {}, onCameraChange: () => {}, onLeave: () => {} };

  it('names Share, Effects, Reactions, the hand, Chat and People with their counts', async () => {
    const onShareOpen = vi.fn();
    const onChat = vi.fn();
    const { container } = render(<CallControls {...base} onShareOpen={onShareOpen} onEffects={() => {}} onReact={() => {}} onHandChange={() => {}}
      onChatChange={onChat} chatUnread={3} onPeopleChange={() => {}} peopleCount={8} lobbyCount={2} />);
    fireEvent.click(screen.getByRole('button', { name: 'Share' }));
    expect(onShareOpen).toHaveBeenCalled();
    for (const name of ['Effects', 'Reactions', 'Raise hand', 'Chat, 3 unread', 'People, 8, 2 waiting in the lobby']) expect(screen.getByRole('button', { name })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Chat, 3 unread' }));
    expect(onChat).toHaveBeenCalledWith(true);
    expect(await axeCheck(container)).toEqual([]);
  });

  it('raises the hand with Cmd/Ctrl+Shift+K', () => {
    const onHand = vi.fn();
    render(<CallControls {...base} handRaised={false} onHandChange={onHand} />);
    fireEvent.keyDown(window, mod('K', { shiftKey: true }));
    expect(onHand).toHaveBeenCalledWith(true);
  });

  it('offers the host settings and lock in More, layout one level deep, and End meeting for everyone in two clicks', () => {
    const onEnd = vi.fn();
    const onLock = vi.fn();
    const onLayout = vi.fn();
    const onUnpin = vi.fn();
    render(<CallControls {...base} isHost onEndForAll={onEnd} onLockChange={onLock} locked={false} onSettings={() => {}} layout="grid" onLayoutChange={onLayout}
      layoutItems={[{ label: 'Unpin Ada', onSelect: onUnpin }]} />);
    fireEvent.click(screen.getByRole('button', { name: 'More call actions' }));
    expect(screen.getByRole('menuitem', { name: /Settings/ })).toBeTruthy();
    expect(screen.queryByRole('menuitem', { name: /Layout/ })).toBeNull();
    fireEvent.click(screen.getByRole('menuitemcheckbox', { name: /Lock meeting/ }));
    expect(onLock).toHaveBeenCalledWith(true);
    fireEvent.click(screen.getByRole('button', { name: /^Layout/ }));
    fireEvent.click(screen.getByRole('menuitemcheckbox', { name: /Speaker/ }));
    expect(onLayout).toHaveBeenCalledWith('speaker');
    fireEvent.click(screen.getByRole('button', { name: /^Layout/ }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Unpin Ada' }));
    expect(onUnpin).toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Leave' }));
    fireEvent.click(screen.getByRole('button', { name: 'End meeting for everyone' }));
    expect(onEnd).toHaveBeenCalled();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('names the call in the leave panel, says what ending does, and leaves from it', () => {
    const onEnd = vi.fn();
    const onLeave = vi.fn();
    render(<CallControls {...base} onLeave={onLeave} isHost onEndForAll={onEnd} callNoun="huddle" />);
    fireEvent.click(screen.getByRole('button', { name: 'Leave' }));
    const end = screen.getByRole('button', { name: 'End huddle for everyone' });
    expect(end.parentElement?.textContent).toContain('Everyone is removed from the call.');
    expect(end.parentElement?.textContent).not.toMatch(/rejoin/);
    fireEvent.click(screen.getByRole('button', { name: 'Leave huddle' }));
    expect(onLeave).toHaveBeenCalled();
    expect(onEnd).not.toHaveBeenCalled();
  });

  it('opens the leave panel from the docked glyph too', () => {
    const onEnd = vi.fn();
    render(<CallControls {...base} size="sm" isHost onEndForAll={onEnd} callNoun="huddle" leaveSide="right" />);
    fireEvent.click(screen.getByRole('button', { name: 'Leave' }));
    fireEvent.click(screen.getByRole('button', { name: 'End huddle for everyone' }));
    expect(onEnd).toHaveBeenCalled();
  });

  it('draws a microphone or camera that is off in the destructive fill', () => {
    const { container } = render(<CallControls {...base} micOn={false} cameraOn />);
    expect(screen.getByRole('button', { name: 'Unmute' }).className).toMatch(/danger/);
    expect(screen.getByRole('button', { name: 'Turn off camera' }).className).not.toMatch(/danger/);
    expect(container).toBeTruthy();
  });

  it('keeps Leave a single button for attendees', () => {
    const onLeave = vi.fn();
    render(<CallControls {...base} onLeave={onLeave} onEndForAll={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: 'Leave' }));
    expect(onLeave).toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: /for everyone/ })).toBeNull();
  });
});

describe('ParticipantsPanel', () => {
  const people = [ME, ADA, SAM, KIM, GUEST];

  it('groups the call, orders hands, and admits from the lobby', async () => {
    const onAdmit = vi.fn();
    const onDeny = vi.fn();
    const onAdmitAll = vi.fn();
    const { container } = render(<ParticipantsPanel participants={people} lobby={[P('l1', 'Ola Ade', { kind: 'guest' }), P('l2', 'Jo Kent')]} isHost
      onAdmit={onAdmit} onDeny={onDeny} onAdmitAll={onAdmitAll} onAction={() => {}} inviteLink="https://iluisa.example/m/abc" onClose={() => {}} />);
    const panel = screen.getByRole('complementary', { name: 'People' });
    for (const name of ['In the lobby (2)', 'Raised hands (2)', 'Presenters (2)', 'Attendees (2)', 'Guests (1)']) expect(within(panel).getByRole('region', { name })).toBeTruthy();
    const hands = within(within(panel).getByRole('region', { name: 'Raised hands (2)' })).getAllByRole('listitem');
    expect(hands.map((h) => h.textContent)).toEqual([expect.stringMatching(/Kim Park/), expect.stringMatching(/Sam Okafor/)]);
    fireEvent.click(within(panel).getByRole('button', { name: 'Admit Ola Ade' }));
    fireEvent.click(within(panel).getByRole('button', { name: 'Deny Jo Kent' }));
    fireEvent.click(within(panel).getByRole('button', { name: 'Admit all' }));
    expect(onAdmit).toHaveBeenCalledWith('l1');
    expect(onDeny).toHaveBeenCalledWith('l2');
    expect(onAdmitAll).toHaveBeenCalled();
    expect(within(panel).getByRole('button', { name: 'Copy link to invite people' })).toBeTruthy();
    expect(within(panel).queryByRole('button', { name: 'Actions for Lee Wong' })).toBeNull();
    expect(await axeCheck(container)).toEqual([]);
  });

  it('gives the host a menu per row', () => {
    const onAction = vi.fn();
    render(<ParticipantsPanel participants={people} isHost onAction={onAction} spotlightIds={['ada']} />);
    fireEvent.click(screen.getAllByRole('button', { name: 'Actions for Kim Park' })[0]);
    fireEvent.click(screen.getByRole('menuitem', { name: 'Ask to unmute' }));
    expect(onAction).toHaveBeenLastCalledWith('ask-unmute', 'kim');
    fireEvent.click(screen.getAllByRole('button', { name: 'Actions for Ada Moss' })[0]);
    expect(screen.getByRole('menuitem', { name: 'Make an attendee' })).toBeTruthy();
    fireEvent.click(screen.getByRole('menuitem', { name: 'Stop spotlight' }));
    expect(onAction).toHaveBeenLastCalledWith('stop-spotlight', 'ada');
    fireEvent.click(screen.getAllByRole('button', { name: 'Actions for Rae Diaz' })[0]);
    expect(screen.queryByRole('menuitem', { name: 'Make a presenter' })).toBeNull();
    fireEvent.click(screen.getByRole('menuitem', { name: 'Remove from meeting' }));
    expect(onAction).toHaveBeenLastCalledWith('remove', 'g1');
  });

  it('gives attendees no menus, and searches', () => {
    render(<ParticipantsPanel participants={people} onAction={() => {}} />);
    expect(screen.queryByRole('button', { name: /^Actions for/ })).toBeNull();
    fireEvent.change(screen.getByRole('searchbox', { name: 'Search people' }), { target: { value: 'zz' } });
    expect(ownStatus().textContent).toBe('No one matches "zz"');
    fireEvent.change(screen.getByRole('searchbox', { name: 'Search people' }), { target: { value: 'ada' } });
    expect(screen.getByRole('region', { name: 'Presenters (1)' })).toBeTruthy();
    expect(screen.queryByRole('region', { name: /Attendees/ })).toBeNull();
  });

  it('puts everyone under In the call without roles', () => {
    render(<ParticipantsPanel participants={many(3)} />);
    expect(screen.getByRole('region', { name: 'In the call (3)' })).toBeTruthy();
  });
});

describe('CallChatPanel', () => {
  it('holds the slots and says each state', async () => {
    const onClose = vi.fn();
    const { rerender, container } = render(<CallChatPanel messages={<p>hello</p>} composer={<textarea aria-label="Message" />} onClose={onClose} />);
    const panel = screen.getByRole('complementary', { name: 'Chat' });
    expect(within(panel).getByText('hello')).toBeTruthy();
    expect(within(panel).getByRole('textbox', { name: 'Message' })).toBeTruthy();
    fireEvent.click(within(panel).getByRole('button', { name: 'Close chat' }));
    expect(onClose).toHaveBeenCalled();
    expect(await axeCheck(container)).toEqual([]);
    rerender(<CallChatPanel state="loading" composer={<textarea aria-label="Message" />} />);
    expect(ownStatus().textContent).toMatch('Opening the chat');
    rerender(<CallChatPanel state="empty" composer={<textarea aria-label="Message" />} />);
    expect(screen.getByText('No messages yet')).toBeTruthy();
    const onRetry = vi.fn();
    rerender(<CallChatPanel state="error" onRetry={onRetry} composer={<textarea aria-label="Message" />} />);
    expect(screen.queryByRole('textbox', { name: 'Message' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(onRetry).toHaveBeenCalled();
  });
});

describe('LobbyCard', () => {
  it('asks for a name, then waits, and says each outcome', async () => {
    const onAsk = vi.fn();
    const onName = vi.fn();
    const { rerender, container } = render(<LobbyCard title="Weekly infra review" state="name" name="" onNameChange={onName} onAsk={onAsk} />);
    expect(screen.getByRole('heading', { name: 'Weekly infra review' })).toBeTruthy();
    fireEvent.change(screen.getByRole('textbox', { name: 'Your name' }), { target: { value: 'Rae' } });
    expect(onName).toHaveBeenCalledWith('Rae');
    const ask = screen.getByRole('button', { name: /Ask to join/ });
    expect(ask.getAttribute('aria-disabled') === 'true' || ask.hasAttribute('disabled')).toBe(true);
    rerender(<LobbyCard title="Weekly infra review" state="name" name="Rae" onAsk={onAsk} />);
    fireEvent.click(screen.getByRole('button', { name: 'Ask to join' }));
    expect(onAsk).toHaveBeenCalled();
    expect(await axeCheck(container)).toEqual([]);
    const onCancel = vi.fn();
    rerender(<LobbyCard title="Weekly infra review" state="waiting" onCancel={onCancel} />);
    expect(ownStatus().textContent).toMatch('Waiting for the host to let you in');
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onCancel).toHaveBeenCalled();
    rerender(<LobbyCard title="Weekly infra review" state="denied" onAsk={onAsk} />);
    expect(screen.getByText('Someone in the meeting declined your request')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Ask again' })).toBeTruthy();
    rerender(<LobbyCard title="Weekly infra review" state="locked" onCancel={onCancel} />);
    expect(screen.getByText('This meeting is locked')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Ask again' })).toBeNull();
    rerender(<LobbyCard title="Weekly infra review" state="timeout" onAsk={onAsk} />);
    expect(screen.getByText('Nobody let you in')).toBeTruthy();
  });
});

describe('MeetingJoinCard and PreJoinCard', () => {
  it('writes the meeting\'s facts and joins now', async () => {
    const onJoin = vi.fn();
    const { container } = render(<MeetingJoinCard meeting={{ title: 'Weekly infra review', start: t0, end: t0 + 30 * 60_000, organizer: { id: 'ada', name: 'Ada Moss' } }}
      now={t0 - 12 * 60_000} preview={ME} micOn cameraOn={false} onMicChange={() => {}} onCameraChange={() => {}} onJoin={onJoin} onJoinMuted={() => {}} />);
    expect(screen.getByRole('heading', { name: 'Weekly infra review' })).toBeTruthy();
    expect(screen.getByText('Today 10:00–10:30 · starts in 12 min')).toBeTruthy();
    expect(screen.getByText('Organized by Ada Moss')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Join now' }));
    expect(onJoin).toHaveBeenCalled();
    const muted = screen.getByRole('button', { name: /Join with audio off/ });
    expect(muted.className).toMatch(/s-button-secondary/);
    expect(await axeCheck(container)).toEqual([]);
  });

  it('Join now is off with the caller\'s reason', async () => {
    const onJoin = vi.fn();
    const { container } = render(<MeetingJoinCard meeting={{ title: 'Weekly infra review', start: t0 }} now={t0} preview={ME} micOn cameraOn={false}
      onMicChange={() => {}} onCameraChange={() => {}} onJoin={onJoin} joinDisabledReason="This meeting isn't set up yet." />);
    const join = screen.getByRole('button', { name: 'Join now' });
    expect(join.getAttribute('aria-disabled')).toBe('true');
    expect(screen.getByText("This meeting isn't set up yet.")).toBeTruthy();
    fireEvent.click(join);
    expect(onJoin).not.toHaveBeenCalled();
    expect(await axeCheck(container)).toEqual([]);
  });
});

describe('CaptionsOverlay', () => {
  it('draws the last lines and logs only settled ones', () => {
    const lines = [
      { id: '1', speaker: 'Ada Moss', text: 'First', final: true },
      { id: '2', speaker: 'Sam Okafor', text: 'Second', final: true },
      { id: '3', speaker: 'Ada Moss', text: 'Third', final: true },
      { id: '4', speaker: 'Kim Park', text: 'Still talk', final: false },
    ];
    const { container, rerender } = render(<CaptionsOverlay lines={lines} />);
    expect(container.querySelectorAll('.strata-call-captions__line')).toHaveLength(3);
    expect(container.querySelector('[data-partial]')?.textContent).toMatch('Still talk');
    expect(screen.getByRole('log', { name: 'Captions' }).textContent).toBe('Ada Moss: Third');
    rerender(<CaptionsOverlay state="starting" />);
    expect(ownStatus().textContent).toBe('Starting captions…');
    rerender(<CaptionsOverlay state="unavailable" />);
    expect(ownStatus().textContent).toMatch("Captions aren't available");
    const onRetry = vi.fn();
    rerender(<CaptionsOverlay state="error" onRetry={onRetry} />);
    fireEvent.click(within(ownAlert()).getByRole('button', { name: 'Try again' }));
    expect(onRetry).toHaveBeenCalled();
  });
});

describe('Captions control', () => {
  it('toggles captions, and says why when they cannot show', async () => {
    const onCaptions = vi.fn();
    const { rerender } = render(<CallControls micOn cameraOn onMicChange={() => {}} onCameraChange={() => {}} onLeave={() => {}} onCaptionsChange={onCaptions} />);
    fireEvent.click(screen.getByRole('button', { name: 'Captions' }));
    expect(onCaptions).toHaveBeenCalledWith(true);
    rerender(<CallControls micOn cameraOn onMicChange={() => {}} onCameraChange={() => {}} onLeave={() => {}} onCaptionsChange={onCaptions} captionsOn />);
    expect(screen.getByRole('button', { name: 'Captions' }).getAttribute('aria-pressed')).toBe('true');
    rerender(<CallControls micOn cameraOn onMicChange={() => {}} onCameraChange={() => {}} onLeave={() => {}} onCaptionsChange={onCaptions}
      captionsDisabledReason="Captions show while the meeting is transcribed" />);
    const off = screen.getByRole('button', { name: /^Captions/ });
    expect(off.getAttribute('aria-disabled') === 'true' || (off as HTMLButtonElement).disabled).toBe(true);
    await axeCheck(document.body);
  });
});

describe('CallTranscriptPanel', () => {
  const lines = [
    { id: '1', speaker: 'Ada Moss', speakerId: 'ada', text: 'Shall we start?', at: '10:02', final: true },
    { id: '2', speaker: 'Ada Moss', speakerId: 'ada', text: 'First the release.', at: '10:02', final: true },
    { id: '3', speaker: 'Sam Okafor', speakerId: 'sam', text: 'It shipped Friday', at: '10:03', final: false },
  ];
  it('groups runs by speaker and dims the line still being heard', async () => {
    expect(transcriptRuns(lines).map((r) => [r.speaker, r.lines.length])).toEqual([['Ada Moss', 2], ['Sam Okafor', 1]]);
    // Two people with one name stay apart by id.
    expect(transcriptRuns([{ id: 'a', speaker: 'Kim', speakerId: 'k1', text: 'x' }, { id: 'b', speaker: 'Kim', speakerId: 'k2', text: 'y' }])).toHaveLength(2);
    const onClose = vi.fn();
    const { container } = render(<CallTranscriptPanel lines={lines} onClose={onClose} note="Lines from before you joined are in the saved transcript." />);
    const panel = screen.getByRole('complementary', { name: 'Transcript' });
    expect(within(panel).getAllByRole('listitem')).toHaveLength(2);
    expect(container.querySelector('[data-partial]')?.textContent).toBe('It shipped Friday');
    expect(panel.textContent).toMatch('Lines from before you joined');
    fireEvent.click(within(panel).getByRole('button', { name: 'Close transcript' }));
    expect(onClose).toHaveBeenCalled();
    await axeCheck(container);
  });
  it('says each state', () => {
    const { rerender } = render(<CallTranscriptPanel lines={[]} />);
    expect(screen.getByText('Nobody has spoken yet')).toBeTruthy();
    rerender(<CallTranscriptPanel state="starting" />);
    expect(ownStatus().textContent).toBe('Starting transcription…');
    rerender(<CallTranscriptPanel state="paused" lines={lines} />);
    expect(ownStatus().textContent).toBe('Paused');
    const onStart = vi.fn();
    rerender(<CallTranscriptPanel state="off" reason="Transcription is off." action={<button type="button" onClick={onStart}>Transcribe</button>} />);
    fireEvent.click(screen.getByRole('button', { name: 'Transcribe' }));
    expect(onStart).toHaveBeenCalled();
    rerender(<CallTranscriptPanel state="unavailable" reason="Your organization keeps transcription off." />);
    expect(ownStatus().textContent).toBe('Your organization keeps transcription off.');
    expect(screen.queryByRole('button', { name: 'Transcribe' })).toBeNull();
  });
});

describe('RecordingIndicator', () => {
  it('says each state, keeps the clock out of the status, and stops', async () => {
    const onStop = vi.fn();
    const { rerender, container } = render(<RecordingIndicator state="recording" startedAt={t0} now={t0 + 724_000} onStop={onStop} />);
    expect(ownStatus().textContent).toBe('Recording');
    expect(screen.getByRole('timer', { name: 'Recording for 12:04' }).textContent).toBe('12:04');
    fireEvent.click(screen.getByRole('button', { name: 'Stop recording' }));
    expect(onStop).toHaveBeenCalled();
    expect(await axeCheck(container)).toEqual([]);
    rerender(<RecordingIndicator state="starting" />);
    expect(ownStatus().textContent).toBe('Starting recording…');
    rerender(<RecordingIndicator state="paused" onStop={onStop} />);
    expect(ownStatus().textContent).toBe('Recording paused');
    rerender(<RecordingIndicator state="stopping" onStop={onStop} />);
    expect(screen.queryByRole('button', { name: 'Stop recording' })).toBeNull();
    rerender(<RecordingIndicator state="failed" reason="storage is full" />);
    expect(ownAlert().textContent).toBe('Recording stopped: storage is full');
  });
});
