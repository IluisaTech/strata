import { useEffect, useState } from 'react';
import { Lock, MoreHorizontal, Share2 } from 'lucide-react';
import { Avatar, AvatarGroup, Breadcrumbs, Button, Menu, PageShell, Switch, pushToast } from '@iluisa/strata/kit';
import { DiagramScene, createLocalCanvasRoom, insertTemplate, type LocalCanvasRoom, type ShapeInput } from '@iluisa/strata/kit/canvas-core';
import { CanvasNotice, DiagramCanvas, type CanvasPeer } from '@iluisa/strata/kit/canvas';
import { useTheme } from '../site/Shell';

/**
 * `#/demo/diagrams`: the diagram canvas as a whole page, the way a whiteboard app uses it (FigJam, Miro): a slim
 * header (where it is, who is here, Share) over a board that fills the rest. `#/demo/diagrams/<start>` opens
 * on `empty`, `flowchart` (the default), `board` (a retro of sticky notes), `architecture` or `no-access` (the
 * board's place-holder, `CanvasNotice`, for a reader the board is not shared with). "Simulate others"
 * puts Lin on the same board through an in-memory room (`createLocalCanvasRoom`); an app connects its
 * realtime gateway instead. Built from kit parts only.
 */

// People's names are proper nouns, not title-case labels.
/* eslint-disable strata/sentence-case */
const ME = { id: 'u-ada', name: 'Ada Lovelace' };
const LIN = { id: 'u-lin', name: 'Lin Park' };
const SAM = { id: 'u-sam', name: 'Sam Okafor' };
/* eslint-enable strata/sentence-case */

export type DiagramStart = 'empty' | 'flowchart' | 'board' | 'architecture' | 'no-access';
const TITLES: Record<DiagramStart, string> = { empty: 'Untitled diagram', flowchart: 'Request handling', board: 'Sprint 42 retro', architecture: 'Production architecture', 'no-access': 'Q3 planning' };

const RETRO: [string, string[]][] = [
  ['Went well', ['Canary caught the cache bug before anyone saw it', 'Pairing on the billing worker', 'Docs shipped with the feature']],
  ['To improve', ['Staging was down two days', 'Too many meetings on Tuesday', 'Flaky e2e on the login flow']],
  ['Actions', ['Lin: alert on staging health', 'Sam: move standup to async', 'Ada: quarantine the flaky test']],
];
const RETRO_COLORS = ['teal', 'orange', 'violet'] as const;

function seed(scene: DiagramScene, start: DiagramStart) {
  if (start === 'empty' || start === 'no-access') return;
  if (start !== 'board') { insertTemplate(scene, start); return; }
  const inputs: ShapeInput[] = [];
  // Sections fit their notes (64 px for the title chip, 24 px around) and share a bottom edge across the row.
  const rows = Math.max(...RETRO.map(([, notes]) => Math.ceil(notes.length / 2)));
  RETRO.forEach(([title, notes], i) => {
    const x = -690 + i * 470;
    inputs.push({ id: `f${i}`, type: 'frame', x, y: -240, w: 440, h: 64 + rows * 204 - 16 + 24, text: title, color: RETRO_COLORS[i] });
    notes.forEach((text, j) => inputs.push({
      id: `s${i}${j}`, type: 'sticky', parent: `f${i}`, color: RETRO_COLORS[i], text,
      x: x + 24 + (j % 2) * 204, y: -176 + Math.floor(j / 2) * 204, w: 188, h: 188,
    }));
  });
  scene.createMany(inputs);
}

/** Lin, simulated: she wanders over the board and now and then picks a shape up and moves it. */
function useLin(room: LocalCanvasRoom | null, on: boolean): CanvasPeer[] {
  const [peer, setPeer] = useState<CanvasPeer[]>([]);
  useEffect(() => {
    if (!room || !on) { setPeer([]); return undefined; }
    const lin = room.join();
    const scene = new DiagramScene(lin.doc);
    let t = 0;
    let picked: string | null = null;
    const tick = window.setInterval(() => {
      t += 1;
      const shapes = scene.all().filter((s) => s.type === 'sticky' || s.type === 'geo');
      const a = t / 18;
      const cursor = { x: Math.round(Math.sin(a) * 260 + 120), y: Math.round(Math.sin(a * 1.7) * 160 - 20) };
      if (t % 40 === 0 && shapes.length) picked = shapes[(t / 40) % shapes.length | 0].id;
      if (picked && t % 40 < 12) {
        const s = scene.get(picked);
        if (s) { scene.update(picked, { x: s.x + (t % 40 < 6 ? 4 : -4) }); cursor.x = s.x + s.w / 2; cursor.y = s.y + s.h / 2; }
      } else picked = null;
      // Sam only watches: a second cursor, drifting the other way.
      const sam = { ...SAM, cursor: { x: Math.round(Math.cos(a * 0.8) * 320 - 60), y: Math.round(Math.cos(a * 1.3) * 200 + 60) } };
      setPeer([{ ...LIN, cursor, selection: picked ? [picked] : [] }, sam]);
    }, 80);
    return () => { window.clearInterval(tick); scene.destroy(); lin.setOnline(false); setPeer([]); };
  }, [room, on]);
  return peer;
}

export function DiagramsDemo({ start = 'flowchart' }: { start?: DiagramStart }) {
  const [theme, setTheme] = useTheme();
  // One room per board, made in an effect so a remount (and Strict Mode's double run) gets a fresh one.
  const [board, setBoard] = useState<{ room: LocalCanvasRoom; scene: DiagramScene } | null>(null);
  useEffect(() => {
    const room = createLocalCanvasRoom({ latency: 60 });
    const scene = new DiagramScene(room.join().doc);
    scene.ensureInitialized(TITLES[start]);
    seed(scene, start);
    scene.undoManager.clear();
    setBoard({ room, scene });
    return () => { setBoard(null); scene.destroy(); room.destroy(); };
  }, [start]);
  const room = board?.room ?? null;
  const title = TITLES[start];
  useEffect(() => { document.title = `${title} · Strata`; }, [title]);
  const [simulate, setSimulate] = useState(false);
  const peers = useLin(room, simulate);
  const here = [ME, ...peers.map(({ id, name }) => ({ id, name }))];
  const share = () => {
    void navigator.clipboard?.writeText(window.location.href).catch(() => {});
    pushToast({ kind: 'neutral', message: 'Link copied' });
  };

  return (
    <div className="flex h-screen flex-col bg-canvas">
      <header className="z-20 flex h-14 shrink-0 items-center gap-4 border-b border-edge bg-frame px-4">
        <div className="min-w-0 flex-1">
          <Breadcrumbs items={[{ label: 'Strata', href: '#/overview' }, { label: 'Diagrams', href: '#/demo/diagrams' }]} current={title} />
        </div>
        <AvatarGroup label={`${here.map((p) => p.name).join(', ')} ${here.length > 1 ? 'are' : 'is'} on this board`} size="sm">
          {here.map((p) => <Avatar key={p.id} person={p} />)}
        </AvatarGroup>
        <Switch label="Simulate others" checked={simulate} onChange={setSimulate} />
        {start !== 'no-access' ? <Button variant="primary" size="sm" icon={<Share2 aria-hidden className="h-4 w-4" />} onClick={share}>Share</Button> : null}
        <Menu
          size="icon"
          variant="ghost"
          aria-label="Board options"
          icon={<MoreHorizontal aria-hidden className="h-4 w-4" />}
          align="end"
          items={[
            { label: 'Theme', onSelect: () => {}, items: (['system', 'light', 'dark'] as const).map((t) => ({ label: t === 'system' ? 'System' : t === 'light' ? 'Light' : 'Dark', checked: theme === t, onSelect: () => setTheme(t) })) },
            { label: 'Open', onSelect: () => {}, items: (Object.keys(TITLES) as DiagramStart[]).map((k) => ({ label: TITLES[k], checked: k === start, onSelect: () => { window.location.hash = `/demo/diagrams/${k}`; } })) },
          ]}
        />
      </header>
      <main className="relative min-h-0 flex-1">
        <PageShell srTitle={title} className="h-full">
          {start === 'no-access' ? (
            <CanvasNotice
              icon={<Lock />}
              title="You don’t have access to this board"
              description="Ask its owner to share it with you."
              // The header's Share (the other primary) is not drawn on this screen.
              // eslint-disable-next-line strata/one-primary
              actions={<><Button variant="primary" size="sm" onClick={() => pushToast({ kind: 'neutral', message: 'Request sent' })}>Request access</Button><Button size="sm" onClick={() => { window.location.hash = '/demo/diagrams'; }}>All diagrams</Button></>}
            />
          ) : board ? <DiagramCanvas key={start} scene={board.scene} label={title} peers={peers} /> : null}
        </PageShell>
      </main>
    </div>
  );
}

export default DiagramsDemo;
