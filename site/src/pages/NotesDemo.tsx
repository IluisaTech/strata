import { useEffect, useMemo, useRef, useState } from 'react';
import { Link2, MoreHorizontal, Share2 } from 'lucide-react';
import { Avatar, AvatarGroup, Breadcrumbs, Button, Menu, PageShell, StandalonePage, Switch, pushToast } from '@iluisa/strata/kit';
import {
  CollabStatusChip, MarkdownEditor, dateWords, loadCollab, recognizerContext, recognizers, type CollabPeer, type CollabStatus, type CommentAnchor,
  type CommentThread, type LocalCollab, type LocalCollabPeer, type MarkdownComments, type MarkdownEditorHandle, type MarkdownMentions, type MarkdownSlashItem, type MentionItem, type Recognizer,
} from '@iluisa/strata/kit/markdown-editor';
import type { MarkdownImageResolver, MarkdownMentionResolver } from '@iluisa/strata/kit/markdown';
import { useTheme } from '../site/Shell';

/**
 * `#/demo/notes`: the MarkdownEditor as a whole page, as a shared document app would use it (Quip, Paper):
 * a slim header (where it is, who is in it, Share), the document in a centred measure with its outline and
 * comments in the margins, a toolbar that sticks under the header. Built from kit parts only.
 */

// People's names are proper nouns, not title-case labels.
/* eslint-disable strata/sentence-case */
const PEOPLE = [
  { id: 'u-ada', name: 'Ada Lovelace' }, { id: 'u-sam', name: 'Sam Okafor' }, { id: 'u-lin', name: 'Lin Park' },
];
const DIRECTORY: MentionItem[] = [
  { kind: 'person', id: 'u-ada', label: 'Ada Lovelace', detail: 'Platform' },
  { kind: 'person', id: 'u-sam', label: 'Sam Okafor', detail: 'Billing' },
  { kind: 'person', id: 'u-lin', label: 'Lin Park', detail: 'Design' },
  { kind: 'agent', id: 'a-release', label: 'Release agent', detail: 'Writes release notes' },
];
/* eslint-enable strata/sentence-case */
const ME = PEOPLE[0];
// "@" is for people (and agents); dates and links are in the "/" menu.
const mentions: MarkdownMentions = {
  search: async (query, kinds) => DIRECTORY.filter((d) => kinds.includes(d.kind) && d.label.toLowerCase().includes(query.toLowerCase())),
  dates: false,
};
const resolveMention: MarkdownMentionResolver = (ref) => {
  const hit = DIRECTORY.find((d) => d.kind === ref.kind && d.id === ref.id);
  return hit ? { label: hit.label } : null;
};
// Pictures on this site; the diagram has a dark version.
const resolveImage: MarkdownImageResolver = ({ src }) => (
  /pipeline\.svg$/.test(src) ? { src, darkSrc: src.replace('pipeline.svg', 'pipeline-dark.svg'), ratio: 'auto' } : { src, ratio: 'auto' }
);

const TEXT = [
  '# Billing worker launch plan',
  '[@Sam Okafor](iluisa:person/u-sam) owns the rollout and [@Release agent](iluisa:agent/a-release) drafts the notes. We go live on Friday, after the staging soak; the go/no-go call is next Tuesday at 10am.',
  '## Why we are doing this',
  'The nightly batch sends invoices up to a day after an order closes, and a failed night means two days. Finance reconciles by hand every Monday. The worker sends each invoice as its order closes, so the books are current all day and a failure touches one invoice, not a night of them.',
  '![Orders flow through the billing worker to invoices and the ledger](media/pipeline.svg "The worker sits between orders and invoicing")',
  '## Rollout',
  '### Week one',
  'Ten percent of accounts move first, on 7 Nov. Each step waits for a clean day of reconciliation: every invoice the worker sent matches the batch\'s shadow run to the cent.',
  '### Week two',
  'Half on Monday, then everyone the Monday after. Support hears about each step a day before it happens.',
  '| Step | Accounts | Starts | Owner |\n| --- | --- | --- | --- |\n| Canary | 10% | 7 Nov | Sam |\n| Half | 50% | 16 Nov | Lin |\n| Everyone | 100% | 23 Nov | Ada |',
  '## Rollback',
  'If reconciliation drifts by more than a cent per thousand invoices, the batch job comes back on and the worker stops taking orders. The on-call follows the runbook from INC-1234, the last time the batch drifted.',
  'The vendor\'s status board, pasted from their site:',
  '![The payment vendor\'s status board](https://status.vendor.example/board.png)',
  '## Checklist',
  '- [x] Staging soak green for 48 hours\n- [ ] Book the room for the go/no-go\n- [ ] Send the summary to finance by Friday\n- [ ] Tell support what changes for customers',
  '## Where we planned it',
  '![Three ridges under a pale sky](media/ridge.svg#size=small "The offsite, in October")',
  'We agreed the plan at the offsite. The open question then was whether the worker should also send credit notes; it will, from week two.',
].join('\n\n');

// An anchor by its words alone (the editor finds them; their context decides between repeats).
const at = (exact: string): CommentAnchor => ({ exact, prefix: '', suffix: '', start: 0, end: exact.length });
const ago = (min: number) => new Date(Date.now() - min * 60_000).toISOString();
const SEED: CommentThread[] = [
  { id: 't1', anchor: at('after the staging soak'), resolved: false, comments: [
    { id: 'c1', author: { id: 'u-sam', name: 'Sam Okafor' }, createdAt: ago(90), body: 'The soak has two open alerts. Both are known; I will close them Thursday.' },
    { id: 'c2', author: ME, createdAt: ago(60), body: 'Thanks. Hold the call if either is still open.' },
  ] },
  { id: 't2', anchor: at('Ten percent of accounts move first'), resolved: false, comments: [
    { id: 'c3', author: { id: 'u-lin', name: 'Lin Park' }, createdAt: ago(240), body: 'Which ten percent? The smallest accounts first would keep the blast radius down.' },
  ] },
  { id: 't3', anchor: at('Half on Monday'), resolved: false, comments: [
    { id: 'c4', author: { id: 'u-sam', name: 'Sam Okafor' }, createdAt: ago(180), body: 'Monday is the finance close. Tuesday instead?' },
  ] },
  { id: 't4', anchor: at('the batch job comes back on'), resolved: false, comments: [
    { id: 'c5', author: { id: 'u-lin', name: 'Lin Park' }, createdAt: ago(300), body: 'Who turns it back on, and how long does it take?' },
    { id: 'c6', author: ME, createdAt: ago(280), body: 'The on-call engineer; step 4 of the runbook, about five minutes.' },
  ] },
  { id: 't5', anchor: at('Book the room for the go/no-go'), resolved: false, comments: [
    { id: 'c7', author: ME, createdAt: ago(20), body: 'Room 4B is free Tuesday at ten.' },
  ] },
  { id: 't6', anchor: at('send credit notes'), resolved: true, comments: [
    { id: 'c8', author: { id: 'u-sam', name: 'Sam Okafor' }, createdAt: ago(3000), body: 'Week two, agreed.' },
  ] },
];

// Dates with actions an app would wire to its own reminders and tasks; here they say what they would do.
const DATE: Recognizer = {
  ...recognizers.date,
  actions: () => [{ id: 'remind', label: 'Add reminder' }, { id: 'task', label: 'Create task' }],
};
const INCIDENT: Recognizer = {
  id: 'incident',
  label: 'incident',
  match: /\bINC-\d{3,6}\b/,
  actions: () => [{ id: 'open-incident', label: 'Open incident' }],
  chip: (e) => ({ label: e.text, href: `https://incidents.example.com/${e.text}` }),
};
const RECOGNIZERS = [DATE, INCIDENT];
const onRecognizerAction = (action: string, e: { value: string; text: string }) => {
  const day = () => dateWords(e.value, recognizerContext());
  if (action === 'remind') pushToast({ kind: 'success', message: `Reminder set for ${day()}`, detail: `From “${e.text}”` });
  else if (action === 'task') pushToast({ kind: 'success', message: `Task created, due ${day()}` });
  else pushToast({ kind: 'info', message: `${e.text}: batch drift, resolved`, detail: 'An app would open the incident here.' });
};

const titleOf = (md: string) => /^#\s+(.+)$/m.exec(md)?.[1]?.trim() || 'Untitled';

/**
 * "Simulate a second editor": Ada and Sam in two panes on one in-memory relay (`createLocalCollab()`, a little
 * delay each way), Lin with no pane who can type a line. An app connects `y-websocket` or its own relay instead.
 */
interface Room { relay: LocalCollab; ada: LocalCollabPeer; sam: LocalCollabPeer; lin: LocalCollabPeer }
function useRoom(on: boolean): Room | null {
  const [room, setRoom] = useState<Room | null>(null);
  useEffect(() => {
    if (!on) return undefined;
    let gone = false;
    let made: LocalCollab | null = null;
    void loadCollab().then((c) => {
      if (gone) return;
      made = c.createLocalCollab({ latency: 120 });
      setRoom({ relay: made, ada: made.join(ME), sam: made.join(PEOPLE[1]), lin: made.join(PEOPLE[2]) });
    });
    return () => { gone = true; made?.destroy(); setRoom(null); };
  }, [on]);
  return room;
}
function useStatus(p: LocalCollabPeer | undefined): CollabStatus {
  const [s, set] = useState<CollabStatus>('reconnecting');
  useEffect(() => { if (!p) return undefined; set(p.status()); return p.onStatus(set); }, [p]);
  return s;
}

export function NotesDemo() {
  const [theme, setTheme] = useTheme();
  const [text, setText] = useState(TEXT);
  const [threads, setThreads] = useState<CommentThread[]>(SEED);
  const comments = useMemo<MarkdownComments>(() => {
    const edit = (id: string, f: (t: CommentThread) => CommentThread | null) =>
      setThreads((all) => all.flatMap((t) => (t.id === id ? (f(t) ? [f(t)!] : []) : [t])));
    return {
      threads,
      currentUser: ME,
      onCreate: (anchor, body) => setThreads((all) => [...all, { id: `t${Date.now()}`, anchor, resolved: false, comments: [{ id: `c${Date.now()}`, author: ME, createdAt: ago(0), body }] }]),
      onReply: (id, body) => edit(id, (t) => ({ ...t, comments: [...t.comments, { id: `c${Date.now()}`, author: ME, createdAt: ago(0), body }] })),
      onResolve: (id) => edit(id, (t) => ({ ...t, resolved: true })),
      onReopen: (id) => edit(id, (t) => ({ ...t, resolved: false })),
      onEdit: (id, commentId, body) => edit(id, (t) => ({ ...t, comments: t.comments.map((c) => (c.id === commentId ? { ...c, body, editedAt: ago(0) } : c)) })),
      onDelete: (id, commentId) => edit(id, (t) => (commentId ? { ...t, comments: t.comments.filter((c) => c.id !== commentId) } : null)),
      onAnchorsChange: (changes) => setThreads((all) => all.map((t) => ({ ...t, anchor: changes.find((c) => c.id === t.id)?.anchor ?? t.anchor }))),
    };
  }, [threads]);
  const title = titleOf(text);
  useEffect(() => { document.title = `${title} · Strata`; }, [title]);
  const [simulate, setSimulate] = useState(false);
  const room = useRoom(simulate);
  const samStatus = useStatus(room?.sam);
  const [samText, setSamText] = useState(TEXT);
  const [present, setPresent] = useState<CollabPeer[]>([]);
  useEffect(() => { if (!room) setPresent([]); }, [room]);
  const startSimulating = (on: boolean) => { if (on) setSamText(text); setSimulate(on); };
  // An app's own "/" row: a link to another page, written at the caret (an app would open its own picker first).
  const editor = useRef<MarkdownEditorHandle>(null);
  const slashItems = useMemo<MarkdownSlashItem[]>(() => [{
    id: 'link-page', label: 'Link to a page', detail: 'Another document', group: 'Links', aliases: ['doc', 'page', 'link'],
    icon: <Link2 aria-hidden className="h-4 w-4" />,
    onSelect: () => editor.current?.insert('[Rollout runbook](#/markdown-editor) ', 'cursor'),
  }], []);
  const editorProps = {
    variant: 'document' as const, hideLabel: true, mentions, resolveMention, resolveImage, recognizers: RECOGNIZERS, onRecognizerAction, slashItems,
  };
  const share = () => {
    void navigator.clipboard?.writeText(window.location.href).catch(() => {});
    pushToast({ kind: 'neutral', message: 'Link copied' });
  };

  return (
    <div className="min-h-screen bg-canvas" style={{ ['--strata-md-sticky-top' as string]: '3.5rem' }}>
      <header className="sticky top-0 z-20 flex h-14 items-center gap-4 border-b border-edge bg-frame px-4">
        <div className="min-w-0 flex-1">
          <Breadcrumbs items={[{ label: 'Strata', href: '#/overview' }, { label: 'MarkdownEditor', href: '#/markdown-editor' }]} current={title} />
        </div>
        {room ? (
          <>
            <Button size="sm" variant="ghost" onClick={() => room.lin.typeAfter('Support hears about each step a day before it happens.', ' Lin will post each step in #billing-launch.')}>
              Lin types a line
            </Button>
            <AvatarGroup label={`${[ME, ...present.map((p) => p.user)].map((p) => p.name).join(', ')} ${present.length ? 'are' : 'is'} in this document`} size="sm">
              {[ME, ...present.map((p) => p.user)].map((p) => <Avatar key={p.id} person={p} />)}
            </AvatarGroup>
          </>
        ) : (
          <AvatarGroup label={`${PEOPLE.map((p) => p.name).join(', ')} are in this document`} size="sm">
            {PEOPLE.map((p) => <Avatar key={p.id} person={p} />)}
          </AvatarGroup>
        )}
        <Switch label="Simulate a second editor" checked={simulate} onChange={startSimulating} />
        <Button variant="primary" size="sm" icon={<Share2 aria-hidden className="h-4 w-4" />} onClick={share}>Share</Button>
        <Menu
          size="icon"
          variant="ghost"
          aria-label="Document options"
          icon={<MoreHorizontal aria-hidden className="h-4 w-4" />}
          align="end"
          items={[
            { label: 'Theme', onSelect: () => {}, items: (['system', 'light', 'dark'] as const).map((t) => ({ label: t === 'system' ? 'System' : t === 'light' ? 'Light' : 'Dark', checked: theme === t, onSelect: () => setTheme(t) })) },
            'separator',
            { label: 'Back to MarkdownEditor', onSelect: () => { window.location.hash = '/markdown-editor'; } },
          ]}
        />
      </header>
      {/* No top padding alone: the document's toolbar slot is the space under the header (it shows there, then sticks). */}
      <StandalonePage className={`px-4 pb-24 ${simulate ? 'pt-4' : ''}`}>
        {/* The editor draws "#" one level down (it sits under a page's own title); this page's title is the document's. */}
        <PageShell srTitle={title}>
          {!simulate ? (
            <MarkdownEditor {...editorProps} ref={editor} label="Launch plan" value={text} onChange={setText} comments={comments} showCount />
          ) : !room ? null : (
            <div className="grid grid-cols-2 gap-6">
              <section aria-label={`${ME.name} (you)`} className="min-w-0">
                <div className="mb-2 flex h-8 items-center gap-2 text-sm text-ink-muted">
                  <Avatar person={ME} size="sm" /> {ME.name} (you)
                  <span className="ml-auto"><CollabStatusChip status="connected" /></span>
                </div>
                <MarkdownEditor
                  {...editorProps}
                  label="Launch plan"
                  value={text}
                  onChange={setText}
                  comments={comments}
                  collab={{ doc: room.ada.doc, awareness: room.ada.awareness, user: ME, whenSynced: room.ada.whenSynced, onPresence: setPresent }}
                />
              </section>
              <section aria-label={PEOPLE[1].name} className="min-w-0">
                <div className="mb-2 flex h-8 items-center gap-2 text-sm text-ink-muted">
                  <Avatar person={PEOPLE[1]} size="sm" /> {PEOPLE[1].name}
                  <Switch className="ml-auto items-center" label="Online" checked={samStatus !== 'offline'} onChange={(on) => room.sam.setOnline(on)} />
                </div>
                <MarkdownEditor
                  {...editorProps}
                  label={`Launch plan, as ${PEOPLE[1].name}`}
                  value={samText}
                  onChange={setSamText}
                  collab={{ doc: room.sam.doc, awareness: room.sam.awareness, user: PEOPLE[1], whenSynced: room.sam.whenSynced, status: samStatus }}
                />
              </section>
            </div>
          )}
        </PageShell>
      </StandalonePage>
    </div>
  );
}

export default NotesDemo;
