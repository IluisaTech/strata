import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { CalendarDays, Copy, Hash } from 'lucide-react';
import {
  Button, CallBar, CallControls, CallGrid, CallPill, ConsentNotice, Menu, PageShell, PreJoinCard,
  type CallDevice, type CallParticipant, type DeviceAccess,
} from '@iluisa/strata/kit';
import { CALL_DEMO_STATES, go, type CallDemoState } from '../site/router';

/**
 * `#/demo/call/<state>`: the call parts as one huddle in a channel and one meeting, the way the suite's Chat
 * uses them: the header pill, the docked bar at the foot of the channel list, the stage with its grid and
 * controls, the pre-join card, and the recording notice. Every camera and screen here is a canvas drawn in
 * the page (`captureStream`); nothing is sent anywhere and no device is opened. The "State" menu walks
 * every state the parts draw.
 */

const LABEL: Record<CallDemoState, string> = {
  bar: 'Docked bar, in a call',
  live: 'Header pill, a call to join',
  connecting: 'Connecting, asking for the microphone',
  alone: 'Alone, ringing',
  two: 'Two people',
  many: 'Many people (+N)',
  share: 'Screen share with filmstrip',
  'own-share': 'Your own share',
  muted: 'Muted and camera off',
  poor: 'Poor network',
  reconnecting: 'Reconnecting',
  'no-permission': 'Microphone and camera blocked',
  'no-device': 'No camera',
  recording: 'Recording and notes on',
  consent: 'Joining a recorded call',
  failed: 'Call server unreachable',
  ended: 'Ended',
  prejoin: 'Meeting: pre-join with device check',
  guest: 'Meeting: guest link',
  lobby: 'Meeting: guest in the lobby',
  expired: 'Meeting: expired link',
  denied: 'Meeting: no access',
};

// People's names are proper nouns, not title-case labels.
/* eslint-disable strata/sentence-case */
const NAMES = ['Ada Lovelace', 'Sam Okafor', 'Lin Park', 'Maya Chen', 'Tomas Reyes', 'Priya Nair', 'Jon Berg', 'Kofi Mensah', 'Lena Vogel',
  'Omar Haddad', 'Iris Novak', 'Ben Carter', 'Yuki Sato', 'Nora Quinn', 'Ravi Shah', 'Elsa Lind', 'Hugo Martin', 'Zara Ali', 'Dev Patel', 'Mia Rossi'];
/* eslint-enable strata/sentence-case */

/** Hues for the fake cameras: muted, and never a status green. */
const HUES = [215, 20, 265, 190, 340, 35, 240, 0, 290, 205];

// The fake cameras and screen are pictures, drawn in the page; their colours are content, not interface roles.
/* eslint-disable strata/colour-role */
const streams = new Map<string, MediaStream | null>();

/** A fake camera: a soft room and a head and shoulders that sway a little, drawn on a canvas and captured. */
function fakeCamera(key: string, seed: number): MediaStream | null {
  if (streams.has(key)) return streams.get(key)!;
  let stream: MediaStream | null = null;
  try {
    const c = document.createElement('canvas');
    c.width = 640;
    c.height = 360;
    const g = c.getContext('2d');
    const cap = (c as HTMLCanvasElement & { captureStream?: (fps: number) => MediaStream }).captureStream;
    if (g && cap) {
      const hue = HUES[seed % HUES.length];
      let t = seed * 7;
      const draw = () => {
        t += 1;
        const bg = g.createLinearGradient(0, 0, 640, 360);
        bg.addColorStop(0, `hsl(${hue} 18% 74%)`);
        bg.addColorStop(1, `hsl(${hue} 14% 52%)`);
        g.fillStyle = bg;
        g.fillRect(0, 0, 640, 360);
        g.fillStyle = `hsl(${hue} 10% 86% / .5)`;
        g.fillRect(430, 40, 150, 110);
        const sway = Math.sin(t / 22) * 10;
        g.fillStyle = `hsl(${(hue + 30) % 360} 22% 30%)`;
        g.beginPath();
        g.ellipse(320 + sway, 400, 170, 130, 0, Math.PI, 0);
        g.fill();
        g.fillStyle = `hsl(28 30% ${58 + (seed % 3) * 8}%)`;
        g.beginPath();
        g.ellipse(320 + sway * 1.2, 175, 62, 76, 0, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = `hsl(${(hue + 200) % 360} 20% 18%)`;
        g.beginPath();
        g.ellipse(320 + sway * 1.2, 128, 66, 38, 0, Math.PI, 0);
        g.fill();
      };
      draw();
      setInterval(draw, 66);
      stream = cap.call(c, 15);
    }
  } catch {
    stream = null;
  }
  streams.set(key, stream);
  return stream;
}

/** A fake shared screen: an editor-like page with lines that scroll. */
function fakeScreen(): MediaStream | null {
  if (streams.has('screen')) return streams.get('screen')!;
  let stream: MediaStream | null = null;
  try {
    const c = document.createElement('canvas');
    c.width = 1280;
    c.height = 720;
    const g = c.getContext('2d');
    const cap = (c as HTMLCanvasElement & { captureStream?: (fps: number) => MediaStream }).captureStream;
    if (g && cap) {
      let t = 0;
      const draw = () => {
        t += 1;
        g.fillStyle = '#f7f6f3';
        g.fillRect(0, 0, 1280, 720);
        g.fillStyle = '#e9e7e2';
        g.fillRect(0, 0, 1280, 44);
        g.fillRect(0, 44, 220, 676);
        g.fillStyle = '#3a3936';
        g.font = '600 18px system-ui, sans-serif';
        g.fillText('deploy/pipeline.yaml', 240, 28);
        for (let i = 0; i < 9; i += 1) { g.fillStyle = i === 3 ? '#cfccc4' : '#d9d6cf'; g.fillRect(16, 70 + i * 34, 170 - (i % 3) * 30, 14); }
        for (let i = 0; i < 26; i += 1) {
          const y = 72 + i * 24 - (t % 24);
          g.fillStyle = '#b9b5ac';
          g.fillRect(240, y, 22, 10);
          g.fillStyle = ['#6f6a60', '#5b6f8f', '#8a5f86', '#6f6a60'][(i + Math.floor(t / 24)) % 4];
          g.fillRect(280 + ((i * 37) % 5) * 22, y, 260 + ((i * 53) % 7) * 70, 10);
        }
      };
      draw();
      setInterval(draw, 100);
      stream = cap.call(c, 10);
    }
  } catch {
    stream = null;
  }
  streams.set('screen', stream);
  return stream;
}

/* eslint-enable strata/colour-role */

/** A level that rises and falls, for whoever speaks. */
function useLevel(on: boolean): number {
  const [level, setLevel] = useState(on ? 0.5 : 0);
  useEffect(() => {
    if (!on) { setLevel(0); return undefined; }
    let t = 0;
    const id = setInterval(() => { t += 1; setLevel(Math.max(0, 0.35 + 0.3 * Math.sin(t / 2) + 0.15 * Math.sin(t * 1.7))); }, 140);
    return () => clearInterval(id);
  }, [on]);
  return level;
}

// Device names are the hardware's own.
/* eslint-disable strata/sentence-case */
const MICS: CallDevice[] = [{ deviceId: 'mic-1', label: 'MacBook Pro Microphone' }, { deviceId: 'mic-2', label: 'Studio USB Microphone' }];
const SPEAKERS: CallDevice[] = [{ deviceId: 'spk-1', label: 'MacBook Pro Speakers' }, { deviceId: 'spk-2', label: 'Headphones' }];
const CAMS: CallDevice[] = [{ deviceId: 'cam-1', label: 'FaceTime HD Camera' }, { deviceId: 'cam-2', label: 'Desk camera' }];
/* eslint-enable strata/sentence-case */

const now = Date.now();

export function CallDemo({ state = 'bar' }: { state?: CallDemoState }) {
  const [micOn, setMicOn] = useState(state !== 'muted');
  const [cameraOn, setCameraOn] = useState(!['muted', 'no-device', 'no-permission', 'connecting', 'poor'].includes(state));
  const [sharing, setSharing] = useState(state === 'own-share');
  const [ids, setIds] = useState({ mic: 'mic-1', speaker: 'spk-1', camera: 'cam-1' });
  const [guestName, setGuestName] = useState('');
  const [consentOpen, setConsentOpen] = useState(state === 'consent');
  const [noteShown, setNoteShown] = useState(true);
  const speaking = useLevel(true);
  const myLevel = useLevel(state === 'prejoin' || state === 'guest');

  useEffect(() => { document.title = `${LABEL[state]} · Call demo · Strata`; }, [state]);

  const people = useMemo(() => {
    const count = state === 'many' ? 20 : state === 'two' ? 2 : state === 'alone' || state === 'connecting' ? 1 : state === 'muted' || state === 'poor' ? 5 : 4;
    const list: CallParticipant[] = [];
    for (let i = 0; i < count; i += 1) {
      const name = i === 0 ? 'Lin Park' : NAMES[i === 2 ? 0 : i];
      const p: CallParticipant = { id: i === 0 ? 'me' : `p${i}`, name, isLocal: i === 0 };
      list.push(p);
    }
    if (state === 'muted') {
      list[1] = { ...list[1], muted: true };
      list[2] = { ...list[2], cameraOff: true };
      list[3] = { ...list[3], kind: 'guest', name: 'Rafael Costa', muted: true, cameraOff: true };
      list[4] = { id: 'agent', name: 'Notes agent', kind: 'agent', forPerson: { id: 'p1', name: 'Sam Okafor' }, cameraOff: true, muted: true };
    }
    if (state === 'poor') {
      list[0] = { ...list[0], quality: 'poor' };
      list[1] = { ...list[1], quality: 'poor' };
      list[3] = { ...list[3], quality: 'lost', cameraOff: true };
    }
    if (state === 'many') for (let i = 5; i < list.length; i += 3) list[i] = { ...list[i], cameraOff: true };
    return list;
  }, [state]);

  const withMedia = people.map((p, i): CallParticipant => {
    const camOff = p.isLocal ? !cameraOn : p.cameraOff;
    return {
      ...p,
      muted: p.isLocal ? !micOn : p.muted,
      cameraOff: camOff,
      media: camOff ? null : fakeCamera(p.id, i),
      level: !p.isLocal && i === Math.min(2, people.length - 1) && !p.muted ? speaking : 0,
    };
  });

  const otherShare = state === 'share' ? { id: 'p1:screen', name: 'Sam Okafor', isScreen: true, media: fakeScreen() } as CallParticipant : null;
  const ownShare = sharing ? { id: 'me:screen', name: 'Lin Park', isScreen: true, isLocal: true, media: fakeScreen() } as CallParticipant : null;
  const screen = ownShare ?? otherShare;

  const micAccess: DeviceAccess = state === 'no-permission' ? 'denied' : state === 'connecting' ? 'prompt' : 'granted';
  const cameraAccess: DeviceAccess = state === 'no-permission' ? 'denied' : state === 'no-device' ? 'missing' : 'granted';
  const devices = {
    microphones: MICS, speakers: SPEAKERS, cameras: CAMS, microphoneId: ids.mic, speakerId: ids.speaker, cameraId: ids.camera, level: micOn ? myLevel || speaking * 0.5 : 0,
    onSelect: (kind: 'microphone' | 'speaker' | 'camera', id: string) => setIds((x) => ({ ...x, [kind === 'microphone' ? 'mic' : kind]: id })),
    onTestSpeaker: () => {},
  };

  const status = state === 'connecting' ? 'connecting' : state === 'reconnecting' ? 'reconnecting' : state === 'failed' ? 'failed' : state === 'ended' ? 'ended' : 'connected';
  const meeting = ['prejoin', 'guest', 'lobby', 'expired', 'denied'].includes(state);
  const inChannel = ['bar', 'live', 'connecting', 'failed', 'ended'].includes(state);
  const inCall = state !== 'live' && !meeting;

  const smControls = (
    <CallControls size="sm" micOn={micOn} onMicChange={setMicOn} cameraOn={cameraOn} onCameraChange={setCameraOn} sharing={sharing} onShareChange={setSharing}
      onLeave={() => go({ kind: 'demo', name: 'call', state: 'ended' })} micAccess={micAccess} cameraAccess={cameraAccess} onRetryAccess={() => {}}
      onExpand={inChannel ? () => go({ kind: 'demo', name: 'call', state: 'two' }) : undefined} shortcuts={inChannel} />
  );

  const spotlight = screen && !screen.isLocal ? screen : inChannel && state === 'bar' ? withMedia[2] : null;

  const bar = inCall && (
    <CallBar
      scope="#infra" onOpenScope={() => go({ kind: 'demo', name: 'call', state: 'bar' })} status={status} startedAt={now - 724_000}
      participants={withMedia} spotlight={spotlight} controls={smControls} micAccess={micAccess}
      errorDetail="503 from calls.example.com · try 3 of 3" onRetry={() => go({ kind: 'demo', name: 'call', state: 'bar' })}
      ringing={state === 'alone' ? ['Sam Okafor'] : undefined} onCopyLink={() => {}}
      sharing={screen ? { name: screen.isLocal ? 'You' : 'Sam Okafor', isLocal: !!screen.isLocal } : null} onStopShare={() => setSharing(false)}
      onExpand={() => go({ kind: 'demo', name: 'call', state: 'share' })}
      quality={state === 'poor' ? 'poor' : 'good'} videoPaused={state === 'poor'} onResumeVideo={() => {}}
      recording={state === 'recording' || state === 'consent'} notes={state === 'recording'} encrypted
      summary="12 min · 4 people" onRejoin={() => go({ kind: 'demo', name: 'call', state: 'bar' })}
      announceChanges={inChannel}
    />
  );

  let main: ReactNode;
  if (meeting) {
    main = (
      <div className="flex min-h-0 flex-1 items-center justify-center p-10">
        <PreJoinCard
          title="Weekly infra review" when="Today 10:00–10:30 · started 4 min ago"
          inCall={state === 'expired' || state === 'denied' ? [] : withMedia.slice(1, 4).map((p) => ({ ...p, id: `m-${p.id}` }))}
          preview={{ ...withMedia[0], media: cameraOn ? fakeCamera('me', 0) : null }}
          micOn={micOn} onMicChange={setMicOn} cameraOn={cameraOn} onCameraChange={setCameraOn} devices={devices} onRetryAccess={() => {}}
          onJoin={() => go({ kind: 'demo', name: 'call', state: state === 'guest' ? 'lobby' : 'two' })} onJoinMuted={() => go({ kind: 'demo', name: 'call', state: 'muted' })}
          guest={state === 'guest' || state === 'lobby'} guestName={guestName} onGuestNameChange={setGuestName}
          state={state === 'lobby' ? 'lobby' : state === 'expired' ? 'expired' : state === 'denied' ? 'denied' : 'ready'}
          onRequestAccess={() => {}} onCancel={() => go({ kind: 'demo', name: 'call', state: 'guest' })}
          actions={state === 'prejoin' ? <Button variant="ghost" size="sm">Open notes</Button> : undefined}
        />
      </div>
    );
  } else if (inChannel) {
    main = (
      <div className="flex min-h-0 flex-1 flex-col justify-end gap-4 p-6 text-sm">
        {[['Sam Okafor', 'Rollout of the ingress change is at 50%. Errors flat.'], ['Ada Lovelace', 'Jumping in the huddle to look at the p99 graph together.']].map(([who, text]) => (
          <p key={text}><span className="font-semibold">{who}</span> <span className="text-ink-muted">{text}</span></p>
        ))}
        {state === 'ended' && (
          <p className="flex items-center gap-2 text-small text-ink-muted" role="note">
            <span aria-hidden className="h-px flex-1 bg-edge" />Huddle ended · 12 min · Lin Park, Sam Okafor, Ada Lovelace and 1 more<span aria-hidden className="h-px flex-1 bg-edge" />
          </p>
        )}
      </div>
    );
  } else {
    main = (
      <div className="flex min-h-0 flex-1 flex-col gap-3 p-4">
        {state === 'recording' && noteShown && (
          <ConsentNotice variant="inline" what={['recording', 'notes']} by="Sam Okafor" onDismiss={() => setNoteShown(false)} />
        )}
        <div className="min-h-0 flex-1">
          <CallGrid
            label="Huddle in #infra" participants={withMedia} screen={screen} speakerId={withMedia[Math.min(2, withMedia.length - 1)]?.id} reconnecting={state === 'reconnecting'}
            onPin={() => {}} onStopShare={() => setSharing(false)}
            waiting={state === 'alone' ? (
              <>
                <span>Ringing Sam Okafor…</span>
                <Button variant="secondary" size="sm" icon={<Copy aria-hidden className="h-3.5 w-3.5" />}>Copy link</Button>
              </>
            ) : undefined}
          />
        </div>
        <CallControls
          micOn={micOn} onMicChange={setMicOn} cameraOn={cameraOn} onCameraChange={setCameraOn} sharing={sharing} onShareChange={setSharing}
          onLeave={() => go({ kind: 'demo', name: 'call', state: 'ended' })} micAccess={micAccess} cameraAccess={cameraAccess} onRetryAccess={() => {}}
          devices={devices} more={[{ label: 'Start recording', onSelect: () => {} }, { label: 'Copy link', onSelect: () => {} }]}
        />
        <ConsentNotice what={['recording']} by="Sam Okafor" open={consentOpen} onContinue={() => setConsentOpen(false)} onLeave={() => go({ kind: 'demo', name: 'call', state: 'ended' })} />
      </div>
    );
  }

  return (
    <div className="flex h-screen bg-canvas text-ink">
      <nav aria-label="Channels" className="flex w-56 flex-none flex-col border-r border-edge bg-surface p-3">
        <p className="mb-2 px-2 text-small font-medium text-ink-muted">Channels</p>
        {['infra', 'design', 'incidents'].map((c, i) => (
          <a key={c} href="#/demo/call" aria-current={!meeting && i === 0 ? 'page' : undefined}
            className={`flex items-center gap-2 rounded-md px-2 py-1 text-sm ${!meeting && i === 0 ? 'bg-sunken font-medium text-ink' : 'text-ink-muted hover:bg-sunken'}`}>
            <Hash aria-hidden className="h-3.5 w-3.5" />{c}
          </a>
        ))}
        <span className="flex-1" />
        {bar}
      </nav>
      <main className="flex min-w-0 flex-1 flex-col">
        <PageShell srTitle={meeting ? 'Weekly infra review' : '#infra'} className="flex min-h-0 flex-1 flex-col">
          <header className="flex h-12 flex-none items-center gap-2 border-b border-edge bg-surface px-5">
            {meeting
              ? <span aria-hidden className="flex items-center gap-1 text-sm font-semibold"><CalendarDays className="h-4 w-4 text-ink-muted" />Weekly infra review</span>
              : <span aria-hidden className="flex items-center gap-1 text-sm font-semibold"><Hash className="h-4 w-4 text-ink-muted" />infra</span>}
            <span className="flex-1" />
            <Menu size="sm" variant="secondary" align="end" label={`State: ${LABEL[state]}`}
              items={CALL_DEMO_STATES.map((s) => ({ label: LABEL[s], onSelect: () => go({ kind: 'demo', name: 'call', state: s }) }))} />
            {!meeting && (
              <CallPill
                state={state === 'live' ? 'live' : inCall && status !== 'ended' && status !== 'failed' ? 'joined' : 'idle'} participants={withMedia.slice(state === 'live' ? 1 : 0)} startedAt={now - 724_000}
                onJoin={() => go({ kind: 'demo', name: 'call', state: 'bar' })} onOpen={() => go({ kind: 'demo', name: 'call', state: 'two' })}
                onStart={() => go({ kind: 'demo', name: 'call', state: 'alone' })}
              />
            )}
          </header>
          {main}
        </PageShell>
      </main>
    </div>
  );
}

export default CallDemo;
