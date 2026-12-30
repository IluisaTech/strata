// @vitest-environment jsdom
/**
 * Call parts: tiles name who they show and how, the grid pages with "+N" and
 * keeps a share whole, the controls name what each press does and answer
 * Cmd/Ctrl+D and Cmd/Ctrl+E (only the newest set), a blocked device says so,
 * the bar shows the one line that matters, the pill says who is there,
 * joins and leaves are announced, and each part passes axe.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { announcerText } from '../announce';
import { detectPlatform } from '../Kbd';
import { axeCheck } from '../testing';
import {
  CallBar, CallControls, CallGrid, CallPill, ConsentNotice, DevicePicker, PreJoinCard, VideoTile,
  accessHowTo, callBrowser, callClock, callNames, consentTitle, gridShape, participantText, tileOrder, type CallParticipant,
} from './index';

afterEach(() => { cleanup(); vi.useRealTimers(); });

const P = (id: string, name: string, more: Partial<CallParticipant> = {}): CallParticipant => ({ id, name, ...more });
const ADA = P('ada', 'Ada Moss', { level: 0.5 });
const SAM = P('sam', 'Sam Okafor', { muted: true, quality: 'poor' });
const ME = P('me', 'Lee Wong', { isLocal: true });
const many = (n: number) => Array.from({ length: n }, (_, i) => P(`p${i}`, `Person ${i + 1}`));
const mod = (key: string) => ({ key, ctrlKey: detectPlatform() !== 'mac', metaKey: detectPlatform() === 'mac' });
const t0 = new Date(2026, 10, 14, 10, 0).getTime();
const CALL_CSS = readFileSync(join(__dirname, 'Call.css'), 'utf8');
/** One rule's declarations, on one line. */
const rule = (css: string, sel: string) => (new RegExp(`(?:^|\\n)${sel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*\\{([^}]*)\\}`).exec(css)?.[1] ?? '').replace(/\s+/g, ' ');
describe('model', () => {
  it('writes clocks, names and shapes', () => {
    expect(callClock(724_000)).toBe('12:04');
    expect(callClock(3_725_000)).toBe('1:02:05');
    expect(callNames(['Ada', 'Sam', 'Lee', 'Kim'], 2)).toBe('Ada, Sam and 2 more');
    expect(gridShape(1).cols).toBe(1);
    expect(gridShape(2).cols).toBe(2);
    expect(gridShape(5).cols).toBe(3);
    expect(gridShape(16).cols).toBe(4);
    expect(tileOrder([ADA, SAM, ME], 'me', 'sam').map((p) => p.id)).toEqual(['me', 'sam', 'ada']);
    expect(participantText(SAM)).toMatch(/Sam Okafor, muted, .*weak network/);
  });
});

describe('VideoTile', () => {
  it('names the person and their state, and draws the avatar with the camera off', () => {
    const { container } = render(<><VideoTile participant={ADA} /><VideoTile participant={SAM} /></>);
    expect(screen.getByRole('group', { name: /Ada Moss, speaking/ })).toBeTruthy();
    expect(screen.getByRole('group', { name: /Sam Okafor, muted/ })).toBeTruthy();
    expect(container.querySelectorAll('video')).toHaveLength(0);
    expect(container.querySelector('[data-speaking]')?.getAttribute('aria-label')).toMatch(/Ada/);
  });

  it('attaches media through the callback and detaches on unmount', () => {
    const detach = vi.fn();
    const attach = vi.fn(() => detach);
    const { container, unmount } = render(<VideoTile participant={P('a', 'Ada', { attach })} />);
    const video = container.querySelector('video')!;
    expect(attach).toHaveBeenCalledWith(video);
    expect(video.muted).toBe(true);
    unmount();
    expect(detach).toHaveBeenCalled();
  });

  it('pins by a named button', () => {
    const onPin = vi.fn();
    render(<VideoTile participant={ADA} onPin={onPin} />);
    fireEvent.click(screen.getByRole('button', { name: 'Pin Ada Moss' }));
    expect(onPin).toHaveBeenCalledWith(true);
  });
});

describe('CallGrid', () => {
  it('pages past nine with a +N tile', () => {
    render(<CallGrid label="Huddle in #infra" participants={many(20)} />);
    expect(screen.getAllByRole('group')).toHaveLength(8);
    fireEvent.click(screen.getByRole('button', { name: '12 more people' }));
    expect(screen.getByText('2 of 3')).toBeTruthy();
    expect(screen.getByRole('group', { name: /Person 9\b/ })).toBeTruthy();
  });

  it('puts a share on the stage and everyone in the strip', () => {
    const screenShare = P('sam:screen', 'Sam Okafor', { isScreen: true });
    render(<CallGrid label="Call" participants={[ADA, SAM, ME]} screen={screenShare} />);
    expect(screen.getByRole('group', { name: /Sam Okafor's screen/ })).toBeTruthy();
    expect(screen.getAllByRole('listitem')).toHaveLength(3);
  });

  it('offers Stop sharing on your own share instead of showing it large', () => {
    const stop = vi.fn();
    render(<CallGrid label="Call" participants={[ADA, ME]} screen={P('me:screen', 'Lee Wong', { isScreen: true, isLocal: true })} onStopShare={stop} />);
    fireEvent.click(screen.getByRole('button', { name: 'Stop sharing' }));
    expect(stop).toHaveBeenCalled();
  });

  it('says reconnecting in words', () => {
    render(<CallGrid label="Call" participants={[ADA, SAM]} reconnecting />);
    expect(document.querySelector('.strata-call-grid__veil')?.getAttribute('role')).toBe('status');
    expect(screen.getByText('Reconnecting…')).toBeTruthy();
  });

  it('passes axe', async () => {
    const { container } = render(<CallGrid label="Call" participants={many(12)} onPin={() => {}} />);
    expect(await axeCheck(container)).toEqual([]);
  });
});

describe('CallControls', () => {
  it('names what each press does', () => {
    render(<CallControls micOn cameraOn={false} onMicChange={() => {}} onCameraChange={() => {}} onShareChange={() => {}} onLeave={() => {}} />);
    expect(screen.getByRole('group', { name: 'Call controls' })).toBeTruthy();
    for (const name of ['Mute', 'Turn on camera', 'Share screen', 'Leave']) expect(screen.getByRole('button', { name })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Mute' }).closest('[aria-keyshortcuts]')).toBeTruthy();
  });

  it('answers Cmd/Ctrl+D and Cmd/Ctrl+E, only in the newest set', () => {
    const a = vi.fn();
    const b = vi.fn();
    const cam = vi.fn();
    render(<>
      <CallControls micOn onMicChange={a} cameraOn onCameraChange={() => {}} onLeave={() => {}} />
      <CallControls micOn={false} onMicChange={b} cameraOn={false} onCameraChange={cam} onLeave={() => {}} />
    </>);
    fireEvent.keyDown(window, mod('d'));
    fireEvent.keyDown(window, mod('e'));
    expect(a).not.toHaveBeenCalled();
    expect(b).toHaveBeenCalledWith(true);
    expect(cam).toHaveBeenCalledWith(true);
  });

  it('says a device is blocked or missing', () => {
    render(<CallControls micOn={false} onMicChange={() => {}} cameraOn={false} onCameraChange={() => {}} onLeave={() => {}} micAccess="denied" cameraAccess="missing" onRetryAccess={() => {}} />);
    expect(screen.getByRole('button', { name: 'Microphone blocked by the browser' })).toBeTruthy();
    const cam = screen.getByRole('button', { name: 'Turn on camera' });
    expect(cam.getAttribute('aria-disabled') === 'true' || cam.hasAttribute('disabled')).toBe(true);
  });

  it('passes axe', async () => {
    const { container } = render(<CallControls micOn cameraOn onMicChange={() => {}} onCameraChange={() => {}} onShareChange={() => {}} onLeave={() => {}}
      devices={{ microphones: [{ deviceId: 'm', label: 'Built-in' }], onSelect: () => {} }} more={[{ label: 'Copy link', onSelect: () => {} }]} />);
    expect(await axeCheck(container)).toEqual([]);
  });
});

describe('DevicePicker', () => {
  it('lists devices and says why one is blocked', () => {
    const onSelect = vi.fn();
    render(<DevicePicker microphones={[{ deviceId: 'a', label: '' }, { deviceId: 'b', label: 'USB mic' }]} cameras={[]} onSelect={onSelect} cameraAccess="denied" onRetryAccess={() => {}} level={0.5} />);
    const mic = screen.getByRole('combobox', { name: 'Microphone Microphone 1' });
    fireEvent.click(mic);
    fireEvent.click(screen.getByRole('option', { name: 'USB mic' }));
    expect(onSelect).toHaveBeenCalledWith('microphone', 'b');
    expect(screen.getByText('Camera blocked by the browser')).toBeTruthy();
    expect(screen.getByRole('meter', { name: 'Microphone level' })).toBeTruthy();
  });
});

describe('CallBar', () => {
  const controls = <CallControls size="sm" micOn cameraOn={false} onMicChange={() => {}} onCameraChange={() => {}} onLeave={() => {}} shortcuts={false} />;

  it('shows the scope, the clock and the faces', () => {
    render(<CallBar scope="#infra" status="connected" startedAt={t0} now={t0 + 724_000} participants={[ME, ADA, SAM]} controls={controls} />);
    expect(screen.getByRole('region', { name: 'Huddle in #infra' })).toBeTruthy();
    expect(screen.getByText('12:04')).toBeTruthy();
    expect(screen.getByRole('list', { name: '3 in the huddle' })).toBeTruthy();
    expect(screen.getByText('Ada Moss, speaking')).toBeTruthy();
  });

  it('shows the one line that matters', () => {
    const line = () => document.querySelector('.strata-call-bar__notice')!;
    const { rerender } = render(<CallBar scope="#infra" status="connected" participants={[ME]} ringing={['Sam Okafor']} onCopyLink={() => {}} />);
    expect(line().getAttribute('role')).toBe('status');
    expect(line().textContent).toMatch(/Ringing Sam Okafor…/);
    rerender(<CallBar scope="#infra" status="connected" participants={[ME, ADA]} sharing={{ name: 'Lee', isLocal: true }} onStopShare={() => {}} quality="poor" />);
    expect(line().textContent).toMatch(/^You're sharing/);
    rerender(<CallBar scope="#infra" status="failed" participants={[]} errorDetail="503 from media.example" onRetry={() => {}} />);
    expect(line().textContent).toMatch(/Can't reach the call server/);
    rerender(<CallBar scope="#infra" status="ended" participants={[]} summary="14 min · 3 people" onRejoin={() => {}} />);
    expect(line().textContent).toMatch(/Huddle ended · 14 min · 3 people/);
    expect(screen.queryByRole('group', { name: 'Call controls' })).toBeNull();
  });

  it('says a blocked or missing microphone, with Try again', () => {
    const line = () => document.querySelector('.strata-call-bar__notice')!;
    const retry = vi.fn();
    const { rerender } = render(<CallBar scope="#infra" status="connected" participants={[ME, ADA]} micAccess="denied" onRetryAccess={retry} />);
    expect(line().textContent).toMatch(/^Microphone blocked\. You can listen\./);
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(retry).toHaveBeenCalled();
    rerender(<CallBar scope="#infra" status="connected" participants={[ME, ADA]} micAccess="missing" />);
    expect(line().textContent).toBe('No microphone found. You can listen.');
  });

  it('announces people joining and leaving, not the first list', () => {
    vi.useFakeTimers();
    const { rerender } = render(<CallBar scope="#infra" status="connected" participants={[ME, ADA]} />);
    act(() => { vi.advanceTimersByTime(100); });
    expect(announcerText()).not.toMatch(/joined/);
    rerender(<CallBar scope="#infra" status="connected" participants={[ME, SAM]} />);
    act(() => { vi.advanceTimersByTime(100); });
    expect(announcerText()).toMatch(/Sam Okafor joined\. Ada Moss left/);
  });

  it('passes axe', async () => {
    const { container } = render(<CallBar scope="#infra" onOpenScope={() => {}} status="connected" participants={[ME, ADA, SAM, ...many(3)]} recording notes encrypted controls={controls} />);
    expect(await axeCheck(container)).toEqual([]);
  });
});

describe('CallPill', () => {
  it('starts, joins and opens', () => {
    const onJoin = vi.fn();
    const { rerender } = render(<CallPill state="idle" onStart={() => {}} />);
    expect(screen.getByRole('button', { name: 'Start huddle' })).toBeTruthy();
    rerender(<CallPill state="live" participants={[ADA, SAM, ME, P('k', 'Kim Lee')]} onJoin={onJoin} />);
    fireEvent.click(screen.getByRole('button', { name: 'Join huddle with Ada Moss, Sam Okafor, Lee Wong and 1 more' }));
    expect(onJoin).toHaveBeenCalled();
    rerender(<CallPill state="joined" participants={[ADA]} onOpen={() => {}} />);
    const open = screen.getByRole('button', { name: 'In huddle with Ada Moss. Open it' });
    expect(open.getAttribute('aria-pressed')).toBe('true');
    expect(open.textContent).toContain('In huddle');
    expect(open.textContent).not.toContain('Open');
  });

  it('passes axe', async () => {
    const { container } = render(<><CallPill state="live" participants={[ADA, SAM]} /><CallPill state="unavailable" /></>);
    expect(await axeCheck(container)).toEqual([]);
  });
});

describe('PreJoinCard', () => {
  it('joins, and a guest needs a name first', () => {
    const onJoin = vi.fn();
    const { rerender } = render(<PreJoinCard title="Weekly infra review" preview={ME} micOn cameraOn={false} onMicChange={() => {}} onCameraChange={() => {}} onJoin={onJoin} inCall={[ADA]} />);
    expect(screen.getByRole('heading', { name: 'Weekly infra review' })).toBeTruthy();
    expect(screen.getByText('Ada Moss is in the call')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Turn off microphone' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Join' }));
    expect(onJoin).toHaveBeenCalledTimes(1);
    rerender(<PreJoinCard title="Weekly infra review" preview={ME} micOn cameraOn={false} onMicChange={() => {}} onCameraChange={() => {}} onJoin={onJoin} guest guestName="" />);
    fireEvent.click(screen.getByRole('button', { name: 'Ask to join' }));
    expect(onJoin).toHaveBeenCalledTimes(1);
    rerender(<PreJoinCard title="x" preview={ME} micOn cameraOn onMicChange={() => {}} onCameraChange={() => {}} onJoin={onJoin} state="denied" />);
    expect(document.querySelector('.strata-call-prejoin__line')?.textContent).toBe("You don't have access to this meeting.");
  });

  it('Join can be off with a reason, written beside it, and Join with audio off waits with it', async () => {
    const onJoin = vi.fn();
    const { container } = render(<PreJoinCard title="Weekly infra review" preview={ME} micOn cameraOn={false} onMicChange={() => {}} onCameraChange={() => {}}
      onJoin={onJoin} onJoinMuted={() => {}} joinDisabledReason="This meeting isn't set up yet." />);
    const join = screen.getByRole('button', { name: 'Join' });
    expect(join.getAttribute('aria-disabled')).toBe('true');
    expect(screen.getByText("This meeting isn't set up yet.")).toBeTruthy();
    expect(join.getAttribute('aria-describedby')?.split(' ').map((id) => document.getElementById(id)?.textContent)).toContain("This meeting isn't set up yet.");
    expect(screen.queryByRole('button', { name: /Join with audio off/ })).toBeNull();
    fireEvent.click(join);
    expect(onJoin).not.toHaveBeenCalled();
    expect(await axeCheck(container)).toEqual([]);
  });

  it('a guest\'s reason gives way to the caller\'s', () => {
    render(<PreJoinCard title="x" preview={ME} micOn cameraOn onMicChange={() => {}} onCameraChange={() => {}} onJoin={() => {}} guest guestName="" joinDisabledReason="This meeting isn't set up yet." />);
    expect(screen.getByText("This meeting isn't set up yet.")).toBeTruthy();
    expect(screen.queryByText('Enter your name first')).toBeNull();
  });

  it('the name plate and the toggles never meet, and the name keeps the full width (the CSS contract)', () => {
    // jsdom cannot measure, so the contract is read: the toggles sit over the stage's foot; the plate moves to the
    // stage's top corner with the tile's full width, so it never meets the toggles and a long name is not cut for them.
    const { container } = render(<PreJoinCard title="x" preview={P('me', 'Bartholomew Featherstonehaugh-Smythe', { isLocal: true })} micOn cameraOn={false}
      onMicChange={() => {}} onCameraChange={() => {}} onJoin={() => {}} />);
    const stage = container.querySelector('.strata-call-prejoin__stage')!;
    expect(stage.querySelector('.strata-call-tile__plate .strata-call-tile__name')?.textContent).toBe('Bartholomew Featherstonehaugh-Smythe (you)');
    expect(stage.querySelector(':scope > .strata-call-prejoin__toggles')).toBeTruthy();
    const plate = rule(CALL_CSS, '.strata-call-prejoin__stage .strata-call-tile__plate');
    expect(plate).toMatch(/top: 8px;.*bottom: auto;.*max-width: calc\(100% - 16px\)/);
    expect(rule(CALL_CSS, '.strata-call-prejoin__toggles')).toMatch(/bottom: 14px/);
    expect(rule(CALL_CSS, '.strata-call-tile__name')).toMatch(/min-width: 0;.*overflow: hidden;.*text-overflow: ellipsis;.*white-space: nowrap/);
  });

  it('a narrow card stacks the side under the preview (the CSS contract)', () => {
    expect(rule(CALL_CSS, '.strata-call-prejoin')).toMatch(/container: strata-call-prejoin \/ inline-size;.*flex-wrap: wrap/);
    expect(rule(CALL_CSS, '.strata-call-prejoin__preview')).toMatch(/flex: 1 1 22rem;.*min-width: 0;.*max-width: 36rem/);
    expect(rule(CALL_CSS, '.strata-call-prejoin__side')).toMatch(/flex: 1 0 15rem;.*min-width: 0;.*max-width: 20rem/);
    // The query comes after the side's own rule, so its `max-width: none` wins.
    const q = CALL_CSS.indexOf('@container strata-call-prejoin (max-width: 39rem)');
    expect(q).toBeGreaterThan(CALL_CSS.indexOf('.strata-call-prejoin__side {'));
    expect(CALL_CSS.slice(q, CALL_CSS.indexOf('}\n}', q) + 1)).toMatch(/\.strata-call-prejoin__preview,\s*\.strata-call-prejoin__side \{ max-width: none; \}/);
    expect(rule(CALL_CSS, '.strata-call-prejoin__actions')).toMatch(/flex-wrap: wrap/);
  });

  it('passes axe', async () => {
    const { container } = render(<PreJoinCard title="Weekly infra review" when="Today 10:00–10:30" preview={ME} micOn cameraOn={false} onMicChange={() => {}} onCameraChange={() => {}} onJoin={() => {}} onJoinMuted={() => {}}
      devices={{ microphones: [{ deviceId: 'm', label: 'Built-in' }], cameras: [{ deviceId: 'c', label: 'FaceTime' }], onSelect: () => {} }} />);
    expect(await axeCheck(container)).toEqual([]);
  });
});

describe('ConsentNotice', () => {
  it('asks to continue or leave, and Escape leaves', () => {
    const onLeave = vi.fn();
    const onContinue = vi.fn();
    render(<ConsentNotice what={['recording']} by="Ada Moss" open onLeave={onLeave} onContinue={onContinue} />);
    expect(screen.getByRole('dialog', { name: consentTitle(['recording']) })).toBeTruthy();
    expect(screen.getByText(/Ada Moss turned it on/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    expect(onContinue).toHaveBeenCalled();
  });

  it('draws inline as a note', async () => {
    const { container } = render(<ConsentNotice variant="inline" what={['recording', 'notes']} onDismiss={() => {}} />);
    expect(screen.getByText('This call is being recorded and an AI agent is taking notes')).toBeTruthy();
    expect(await axeCheck(container)).toEqual([]);
  });
});

describe('call basics', () => {
  it('gives a tile its own options menu, named for the person', () => {
    const onSpot = vi.fn();
    render(<VideoTile participant={P('a', 'Ada Moss')} menu={[{ label: 'Spotlight for everyone', onSelect: onSpot }]} />);
    fireEvent.click(screen.getByRole('button', { name: 'Options for Ada Moss' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Spotlight for everyone' }));
    expect(onSpot).toHaveBeenCalled();
  });

  it('CallGrid puts tileMenu on each tile it returns one for; the rest keep their pin', () => {
    const pin = vi.fn();
    render(<CallGrid label="Call" participants={[ADA, ME]} onPin={pin} tileMenu={(p) => (p.isLocal ? undefined : [{ label: `Pin ${p.name}`, onSelect: () => pin(p.id) }])} />);
    fireEvent.click(screen.getByRole('button', { name: 'Options for Ada Moss' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Pin Ada Moss' }));
    expect(pin).toHaveBeenCalledWith('ada');
    expect(screen.queryByRole('button', { name: 'Options for Lee Wong' })).toBeNull();
  });

  it('a failed bar can say what failed and name its retry', () => {
    const retry = vi.fn();
    render(<CallBar scope="#infra" status="failed" participants={[]} failedText="Lost the connection" retryLabel="Rejoin" onRetry={retry} />);
    expect(screen.getByText('Lost the connection')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Rejoin' }));
    expect(retry).toHaveBeenCalled();
  });

  it('says what is weak on a tile: the network, in words, at grid size', () => {
    const { container } = render(<VideoTile participant={P('a', 'Ada Moss', { quality: 'poor' })} qualityHoldMs={0} />);
    expect(container.querySelector('.strata-call-tile__signal')?.textContent).toContain('Weak network');
  });

  it('writes how to allow a blocked device for each browser', () => {
    const chrome = 'Mozilla/5.0 (Macintosh) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36';
    const edge = `${chrome} Edg/130.0`;
    const safari = 'Mozilla/5.0 (Macintosh) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15';
    const firefox = 'Mozilla/5.0 (Macintosh; rv:132.0) Gecko/20100101 Firefox/132.0';
    expect(callBrowser(chrome)).toBe('chrome');
    expect(callBrowser(edge)).toBe('edge');
    expect(callBrowser(safari)).toBe('safari');
    expect(callBrowser(firefox)).toBe('firefox');
    expect(accessHowTo('camera', 'chrome')).toMatch(/left of the address bar, set Camera to Allow/);
    expect(accessHowTo('microphone', 'safari')).toMatch(/Safari › Settings for this website/);
    expect(accessHowTo('microphone', 'firefox')).toMatch(/crossed-out microphone/);
    expect(accessHowTo('camera', 'other')).toMatch(/try again/);
  });
});
