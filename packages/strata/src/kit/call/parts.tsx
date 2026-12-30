/**
 * The call parts' small pieces: the element a stream is attached to, the
 * level meter, the quality glyph (held steady), the muted and raised-hand
 * glyphs, a file kind's glyph, a measured box, the side panel shell, the
 * running clock and the join/leave announcer. None is exported from the
 * barrel but `useCallAnnouncer` and `useCallClock`.
 */
import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { FileText, Hand, Kanban, Lock, MicOff, Shapes, SignalLow, StickyNote, Table, Workflow, WifiOff, X } from 'lucide-react';
import { announce } from '../announce';
import { Button } from '../Button';
import { callClock, callOrdinal, type CallAttach, type CallMedia, type CallParticipant, type CallQuality, type SharedFileKind } from './model';

/** Puts `media` (or the library's `attach`) on a `<video>` and takes it off again. */
export function useAttachedMedia(media: CallMedia | undefined, attach: CallAttach | undefined, on: boolean) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || !on) return undefined;
    if (attach) {
      const undo = attach(el);
      return () => { if (typeof undo === 'function') undo(); };
    }
    if (!media) return undefined;
    const isTrack = typeof MediaStreamTrack !== 'undefined' && media instanceof MediaStreamTrack;
    const stream = isTrack && typeof MediaStream !== 'undefined' ? new MediaStream([media as MediaStreamTrack]) : media;
    el.srcObject = stream as MediaStream;
    // A paused element shows a frozen frame: start it (a blocked play is the browser's, never the call's).
    const played = typeof el.play === 'function' ? el.play() : undefined;
    if (played && typeof (played as Promise<void>).catch === 'function') (played as Promise<void>).catch(() => {});
    return () => { el.srcObject = null; };
  }, [media, attach, on]);
  return ref;
}

/**
 * How loud, as bars: three short bars on a tile or an avatar, ten segments in
 * a device picker. Ink, never green: speaking is not a status. Decorative
 * unless `label` is given (the picker's live level is a `meter`).
 */
export function LevelMeter({ level = 0, bars = 3, label, className = '' }: { level?: number; bars?: number; label?: string; className?: string }) {
  const v = Math.min(1, Math.max(0, level));
  const lit = Math.round(v * bars + (v > 0.02 && v * bars < 1 ? 1 : 0));
  const a11y = label
    ? { role: 'meter', 'aria-label': label, 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': Math.round(v * 100) }
    : { 'aria-hidden': true as const };
  return (
    <span className={`strata-call-meter ${className}`.trim()} data-bars={bars} {...a11y}>
      {Array.from({ length: bars }, (_, i) => <span key={i} className="strata-call-meter__bar" data-lit={i < lit || undefined} />)}
    </span>
  );
}

/** The amber (poor) or red (lost) connection glyph; nothing while it is good. */
/** What a bad connection is called: the network, weak or dropped (not "poor connection": say what is weak). */
export function qualityWord(quality: 'poor' | 'lost'): string {
  return quality === 'poor' ? 'Weak network' : 'Network dropped';
}

export function QualityGlyph({ quality, labelled = false }: { quality?: CallQuality; labelled?: boolean }) {
  if (quality !== 'poor' && quality !== 'lost') return null;
  const word = qualityWord(quality);
  // One glyph, never a faint full set behind it: a second set of bars beside the speaking meter read as noise.
  return (
    <span className="strata-call-quality" data-quality={quality} role={labelled ? 'img' : undefined} aria-label={labelled ? word : undefined} aria-hidden={labelled ? undefined : true} title={word}>
      {quality === 'poor' ? <SignalLow className="h-3.5 w-3.5" aria-hidden /> : <WifiOff className="h-3.5 w-3.5" aria-hidden />}
    </span>
  );
}

/**
 * The connection to draw, held steady: `poor` shows only once it has lasted
 * `holdMs` and goes only once it has been good for as long; `lost` shows at
 * once. A connection that flickers between good and poor draws nothing, so
 * the glyph means "this is a problem now", not every dropped packet.
 */
export function useSettledQuality(quality: CallQuality | undefined, holdMs = 3000): 'poor' | 'lost' | undefined {
  const bad = quality === 'poor' || quality === 'lost' ? quality : undefined;
  const [shown, setShown] = useState<'poor' | 'lost' | undefined>(holdMs <= 0 ? bad : bad === 'lost' ? 'lost' : undefined);
  useEffect(() => {
    if (holdMs <= 0 || bad === 'lost' || (bad === 'poor' && shown)) { setShown(bad); return undefined; }
    if (bad === shown) return undefined;
    const t = setTimeout(() => setShown(bad), holdMs);
    return () => clearTimeout(t);
  }, [bad, shown, holdMs]);
  return shown;
}

/** The slashed microphone on a tile or an avatar; with a lock when the host muted them. */
export function MutedGlyph({ byHost = false }: { byHost?: boolean }) {
  return (
    <span className="strata-call-muted" data-host={byHost || undefined} aria-hidden title={byHost ? 'Muted by the host' : undefined}>
      <MicOff className="h-3.5 w-3.5" />
      {byHost && <Lock className="strata-call-muted__lock" />}
    </span>
  );
}

/** A raised hand and its place in line ("✋ 2"). */
export function HandBadge({ place }: { place: number }) {
  return (
    <span className="strata-call-hand" aria-hidden title={`Hand raised, ${callOrdinal(place)} in line`}>
      <Hand className="h-3.5 w-3.5" />
      <span className="strata-call-hand__place">{place}</span>
    </span>
  );
}

const FILE_ICONS: Record<SharedFileKind, typeof FileText> = { doc: FileText, diagram: Workflow, board: Shapes, sheet: Table, kanban: Kanban, note: StickyNote };

/** The glyph for a kind of Iluisa file. Decorative: the kind is said in words beside it. */
export function FileKindIcon({ kind, className = 'h-4 w-4' }: { kind: SharedFileKind; className?: string }) {
  const Icon = FILE_ICONS[kind] ?? FileText;
  return <Icon aria-hidden className={className} />;
}

/** The width and height of an element, kept current with a `ResizeObserver` (0 × 0 where there is none). */
export function useElementSize<T extends HTMLElement>(): [RefObject<T>, { width: number; height: number }] {
  const ref = useRef<T>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(([entry]) => {
      const box = entry.contentRect;
      setSize((s) => (Math.round(s.width) === Math.round(box.width) && Math.round(s.height) === Math.round(box.height) ? s : { width: box.width, height: box.height }));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, size];
}

/**
 * The shell of a call's side panel (People, Chat): a header with the title
 * and a close button, the body, and an optional foot. A `complementary`
 * landmark named by its title.
 */
export function CallSideShell({ title, count, onClose, actions, children, foot, className = '' }: {
  title: string; count?: number; onClose?: () => void; actions?: ReactNode; children: ReactNode; foot?: ReactNode; className?: string;
}) {
  return (
    <aside className={`strata-call-side ${className}`.trim()} aria-label={title}>
      <div className="strata-call-side__head">
        <h2 className="strata-call-side__title">
          {title}
          {count != null && <span className="strata-call-side__count">{count}</span>}
        </h2>
        <span className="strata-call-side__actions">
          {actions}
          {onClose && <Button variant="ghost" size="icon-sm" aria-label={`Close ${title.toLowerCase()}`} onClick={onClose} icon={<X aria-hidden className="h-4 w-4" />} />}
        </span>
      </div>
      <div className="strata-call-side__body">{children}</div>
      {foot && <div className="strata-call-side__foot">{foot}</div>}
    </aside>
  );
}

const toMs = (t: number | string | Date) => (t instanceof Date ? t.getTime() : typeof t === 'number' ? t : new Date(t).getTime());

/** "12:04" since `startedAt`, ticking each second; fixed at `now` when given. */
export function useCallClock(startedAt: number | string | Date | undefined, now?: number): string {
  const [tick, setTick] = useState(() => Date.now());
  useEffect(() => {
    if (startedAt == null || now != null) return undefined;
    const t = setInterval(() => setTick(Date.now()), 1000);
    return () => clearInterval(t);
  }, [startedAt, now]);
  if (startedAt == null) return '';
  return callClock((now ?? tick) - toMs(startedAt));
}

/**
 * Says "Ada Moss joined" and "Sam Okafor left" through the kit's announcer as
 * people come and go. The first list is the call as you found it (nothing is
 * said); your own entry and screen shares are never announced. Mount it once
 * per call (`CallBar` does, unless told not to).
 */
export function useCallAnnouncer(participants: CallParticipant[], enabled = true): void {
  const seen = useRef<Map<string, string> | null>(null);
  useEffect(() => {
    const people = participants.filter((p) => !p.isLocal && !p.isScreen);
    const now = new Map(people.map((p) => [p.id, p.name]));
    const before = seen.current;
    seen.current = now;
    if (!before || !enabled) return;
    const joined = people.filter((p) => !before.has(p.id)).map((p) => `${p.name} joined`);
    const left = [...before].filter(([id]) => !now.has(id)).map(([, name]) => `${name} left`);
    const said = [...joined, ...left];
    if (said.length) announce(said.join('. '));
  }, [participants, enabled]);
}
