import { useEffect, useMemo, useState } from 'react';
import {
  MarkdownEditor, type CommentAnchor, type CommentThread, type MarkdownComments, type MarkdownMentions, type MentionItem,
} from '@iluisa/strata/kit/markdown-editor';
import type { MarkdownMentionResolver } from '@iluisa/strata/kit/markdown';

// A directory in memory: in an app, "@" searches the platform's people and agents.
// People's names are proper nouns, not title-case labels.
/* eslint-disable strata/sentence-case */
const DIRECTORY: MentionItem[] = [
  { kind: 'person', id: 'u-ada', label: 'Ada Lovelace', detail: 'Platform' },
  { kind: 'person', id: 'u-sam', label: 'Sam Okafor', detail: 'Billing' },
  { kind: 'person', id: 'u-lin', label: 'Lin Park', detail: 'Design' },
  { kind: 'agent', id: 'a-triage', label: 'Triage agent', detail: 'Sorts new issues' },
  { kind: 'agent', id: 'a-release', label: 'Release agent', detail: 'Writes release notes' },
];
/* eslint-enable strata/sentence-case */
const mentions: MarkdownMentions = {
  search: async (query, kinds) => {
    const q = query.toLowerCase();
    return DIRECTORY.filter((d) => kinds.includes(d.kind) && d.label.toLowerCase().includes(q));
  },
};
const resolveMention: MarkdownMentionResolver = (ref) => {
  const hit = DIRECTORY.find((d) => d.kind === ref.kind && d.id === ref.id);
  return hit ? { label: hit.label, href: `#${ref.kind}-${ref.id}` } : null;
};

const ME = { id: 'u-ada', name: 'Ada Lovelace' };
const TEXT = [
  '# Billing worker launch',
  '[@Sam Okafor](iluisa:person/u-sam) owns the rollout; [@Release agent](iluisa:agent/a-release) drafts the notes.',
  '## Plan',
  'We ship the billing worker on Friday, after the staging soak. The worker replaces the nightly batch, so invoices go out as each order closes.',
  '### Rollout',
  'Ten percent of accounts move first, then half on Monday, then everyone. Each step waits for a clean day of reconciliation.',
  '### Rollback',
  'If reconciliation drifts by more than a cent per thousand invoices, the batch job comes back on and the worker stops taking orders.',
  '## Checklist',
  '- [ ] Book the room\n- [ ] Send the summary\n- [ ] Tell support what changes for customers',
].join('\n\n');
// Anchors are on the text as read (no Markdown syntax; a mention by its name). An app gets them from onCreate
// and onAnchorsChange; this seed writes one by hand. `start` is only a hint: the words and their context decide.
const READ = [
  'Billing worker launch', '@Sam Okafor owns the rollout; @Release agent drafts the notes.', 'Plan',
  'We ship the billing worker on Friday, after the staging soak. The worker replaces the nightly batch, so invoices go out as each order closes.',
  'Rollout', 'Ten percent of accounts move first, then half on Monday, then everyone. Each step waits for a clean day of reconciliation.',
  'Rollback', 'If reconciliation drifts by more than a cent per thousand invoices, the batch job comes back on and the worker stops taking orders.',
  'Checklist', 'Book the room', 'Send the summary', 'Tell support what changes for customers',
].join('\n');
const at = (exact: string): CommentAnchor => {
  const start = READ.indexOf(exact);
  return { exact, prefix: READ.slice(Math.max(0, start - 32), start), suffix: READ.slice(start + exact.length, start + exact.length + 32), start, end: start + exact.length };
};

// What a server would keep: it outlives this page's example (leave the page and come back to see the comments found again).
const saved: { text: string; threads: CommentThread[] | null } = { text: TEXT, threads: null };

export default function NotesPeopleShare() {
  const [text, setText] = useState(saved.text);
  // A comment store in memory: in an app, these calls go to the server.
  const [threads, setThreads] = useState<CommentThread[]>(() => saved.threads ?? [
    {
      id: 't1', anchor: at('after the staging soak'), resolved: false,
      comments: [
        { id: 'c1', author: { id: 'a-triage', name: 'Triage agent', kind: 'agent', actingFor: { id: 'u-sam', name: 'Sam Okafor' } }, createdAt: Date.now() - 3_600_000, body: 'The soak has two open alerts. Hold until they clear?' },
        { id: 'c2', author: { id: 'u-sam', name: 'Sam Okafor' }, createdAt: Date.now() - 1_800_000, body: 'Both are known; I will close them Thursday.' },
      ],
    },
    {
      id: 't2', anchor: at('owns the rollout'), resolved: false,
      comments: [{ id: 'c3', author: { id: 'u-lin', name: 'Lin Park' }, createdAt: Date.now() - 7_200_000, body: 'And the rollback, if the soak fails?' }],
    },
    {
      id: 't4', anchor: at('then half on Monday'), resolved: false,
      comments: [{ id: 'c5', author: { id: 'u-sam', name: 'Sam Okafor' }, createdAt: Date.now() - 5_400_000, body: 'Monday is the finance close. Tuesday instead?' }],
    },
    {
      id: 't5', anchor: at('the batch job comes back on'), resolved: true,
      comments: [
        { id: 'c6', author: { id: 'u-lin', name: 'Lin Park' }, createdAt: Date.now() - 86_400_000, body: 'Who turns it back on?' },
        { id: 'c7', author: ME, createdAt: Date.now() - 80_000_000, body: 'The on-call engineer; it is step 4 of the runbook.' },
      ],
    },
    {
      id: 't3', anchor: at('Book the room'), resolved: false,
      comments: [{ id: 'c4', author: ME, createdAt: Date.now() - 600_000, body: 'Room 4B is free Friday at ten.' }],
    },
  ]);
  useEffect(() => { saved.text = text; saved.threads = threads; }, [text, threads]);
  const comments = useMemo<MarkdownComments>(() => {
    const now = () => new Date().toISOString();
    const edit = (id: string, f: (t: CommentThread) => CommentThread | null) =>
      setThreads((all) => all.flatMap((t) => (t.id === id ? (f(t) ? [f(t)!] : []) : [t])));
    return {
      threads,
      currentUser: ME,
      onCreate: (anchor, body) => setThreads((all) => [...all, { id: `t${Date.now()}`, anchor, resolved: false, comments: [{ id: `c${Date.now()}`, author: ME, createdAt: now(), body }] }]),
      onReply: (id, body) => edit(id, (t) => ({ ...t, comments: [...t.comments, { id: `c${Date.now()}`, author: ME, createdAt: now(), body }] })),
      onResolve: (id) => edit(id, (t) => ({ ...t, resolved: true })),
      onReopen: (id) => edit(id, (t) => ({ ...t, resolved: false })),
      onEdit: (id, commentId, body) => edit(id, (t) => ({ ...t, comments: t.comments.map((c) => (c.id === commentId ? { ...c, body, editedAt: now() } : c)) })),
      onDelete: (id, commentId) => edit(id, (t) => (commentId ? { ...t, comments: t.comments.filter((c) => c.id !== commentId) } : null)),
      // Anchors follow edits: keep them, so a reload finds the same words. (They can arrive as the page is left,
      // so the store is written at once, not only through this component's state.)
      onAnchorsChange: (changes) => {
        const moved = (all: CommentThread[]) => all.map((t) => ({ ...t, anchor: changes.find((c) => c.id === t.id)?.anchor ?? t.anchor }));
        if (saved.threads) saved.threads = moved(saved.threads);
        setThreads(moved);
      },
    };
  }, [threads]);

  // Comments sit in a rail beside the text, each card level with its words; select words, then Comment.
  // Resolved ones come back with "Show resolved". The outline lists the headings; `persistKey` remembers if it is hidden.
  return (
    <MarkdownEditor
      label="Launch notes"
      value={text}
      onChange={setText}
      mentions={mentions}
      resolveMention={resolveMention}
      comments={comments}
      persistKey="examples.launch-notes"
      showCount
      rows={12}
      maxRows={32}
    />
  );
}
