/**
 * Comments on the editor's words, three ways (a chunk of its own, loaded with
 * the first editor that has comments, so one without them never loads the
 * Markdown renderer):
 *
 * - `CommentsRail` (the default, Word's and Google Docs' margin): every thread
 *   a card in a column beside the text, level with its words; cards push apart
 *   when they would overlap, the current one sits at its words. A new comment
 *   is written in a card there. Escape goes back to the text.
 * - `CommentsLayer` (where there is no room for the rail, or
 *   `commentsView="markers"`): a selection offers Comment, which opens a
 *   composer by the words; each open thread is a count in the margin, on its
 *   first line, that opens the thread by its words (replies, Resolve, Edit,
 *   Delete). Escape closes what is open and the focus goes back to the text.
 *   The rail uses its selection's Comment action too.
 * - `CommentsPane` (the full list, Docs' "all comments"): a thread per commented
 *   run of words with its quote and comments, Open and Resolved, and
 *   "Unanchored" for threads whose words were removed. F6 moves between it and
 *   the text; Escape in it goes back to the thread's words.
 */
import { Bot, MessageSquare, MessageSquarePlus, MoreHorizontal } from 'lucide-react';
import { useId, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Avatar } from '../Avatar';
import { Button } from '../Button';
import { Tooltip } from '../Tooltip';
import { Dialog } from '../Dialog';
import { Markdown, type MarkdownMentionResolver } from '../markdown';
import { Menu, type MenuEntry } from '../Menu';
import { SegmentedControl } from '../SegmentedControl';
import { Timestamp } from '../Timestamp';
import type { CommentAnchor } from './rich/anchor';
import { escapeOpen, takeEscape } from './rich/escape';
import { stackRail, type RailItem } from './rail';

export type { CommentAnchor } from './rich/anchor';

export interface CommentAuthor {
  id: string;
  name: string;
  /** An AI agent writes as itself, marked as one. Default `person`. */
  kind?: 'person' | 'agent';
  /** A picture on this site. */
  image?: string;
  /** For an agent: the person it acted for, named beside it. Without it the agent is shown on its own, never as acting for the viewer. */
  actingFor?: { id: string; name: string; image?: string };
}

export interface Comment {
  id: string;
  author: CommentAuthor;
  /** When it was written: an ISO string, epoch milliseconds or a `Date`. */
  createdAt: string | number | Date;
  editedAt?: string | number | Date;
  /** Markdown. */
  body: string;
}

export interface CommentThread {
  id: string;
  /** Where it sits (from `onCreate`, then `onAnchorsChange`); `null` for one that sits nowhere. */
  anchor: CommentAnchor | null;
  resolved: boolean;
  comments: Comment[];
}

export interface MarkdownComments {
  threads: readonly CommentThread[];
  /** Who is writing: the author of new comments, and whose comments may be edited by default. */
  currentUser: CommentAuthor;
  /** A new thread on the anchor's words. The app adds it to `threads`. */
  onCreate: (anchor: CommentAnchor, body: string) => void | Promise<unknown>;
  onReply: (threadId: string, body: string) => void | Promise<unknown>;
  onResolve: (threadId: string) => void;
  onReopen: (threadId: string) => void;
  /** Without it, comments cannot be edited. */
  onEdit?: (threadId: string, commentId: string, body: string) => void | Promise<unknown>;
  /** A comment, or (without `commentId`) the whole thread. Without it, nothing can be deleted. */
  onDelete?: (threadId: string, commentId?: string) => void;
  /** Anchors moved by edits (saved a second after the writing pauses): store them with the threads. */
  onAnchorsChange?: (changes: { id: string; anchor: CommentAnchor }[]) => void;
  /** Whether the current user may edit or delete a comment. Default: their own. */
  canEdit?: (comment: Comment) => boolean;
  /** Whether the current user may resolve and reopen threads (default true; a viewer who can only read, false). */
  canResolve?: boolean;
  /**
   * Why comments can't be added right now (the service behind them isn't there yet, say). Every Comment control
   * (the bubble on selected words, the right-click row, the toolbar button, Mod+Alt+M) stays where it is, drawn
   * disabled with this reason, so nothing moves when comments come back. Threads already passed still show.
   */
  unavailable?: string;
}

/** The compact editor a comment is written in (the shell passes its own `MarkdownEditor`). */
export type CommentComposer = (p: { label: string; value: string; onChange: (v: string) => void; onSubmit: () => void; placeholder?: string; autoFocus?: boolean }) => ReactNode;

const quote = (s: string) => (s.length > 120 ? `${s.slice(0, 117).trimEnd()}…` : s);

export function CommentsPane({
  comments, order, unanchored, active, draft, composer, resolveMention, onActivate, onBack, onDraftDone, paneRef,
}: {
  comments: MarkdownComments;
  /** Anchored thread ids in reading order. */
  order: readonly string[];
  /** Thread ids whose words are gone. */
  unanchored: readonly string[];
  active: string | null;
  /** A comment being started on these words. */
  draft: { anchor: CommentAnchor } | null;
  composer: CommentComposer;
  resolveMention?: MarkdownMentionResolver;
  /** A thread picked in the pane: mark its words. */
  onActivate: (id: string) => void;
  /** Escape: back to the text (at the thread's words). */
  onBack: (id: string | null) => void;
  onDraftDone: () => void;
  paneRef: React.RefObject<HTMLElement | null>;
}) {
  const [filter, setFilter] = useState<'open' | 'resolved'>('open');
  const place = (t: CommentThread) => { const i = order.indexOf(t.id); return i < 0 ? Number.MAX_SAFE_INTEGER : i; };
  const shown = comments.threads
    .filter((t) => (filter === 'open' ? !t.resolved : t.resolved))
    .sort((a, b) => place(a) - place(b));
  // Resolved threads are not drawn in the text, so none of them is "unanchored".
  const lost = filter === 'open' ? shown.filter((t) => unanchored.includes(t.id) || !order.includes(t.id)) : [];
  const anchored = shown.filter((t) => !lost.includes(t));
  const openCount = comments.threads.filter((t) => !t.resolved).length;
  const resolvedCount = comments.threads.length - openCount;

  // A thread made current from the text (the caret, Mod+Alt+.) comes into view in the pane.
  useEffect(() => {
    if (!active) return;
    const el = paneRef.current?.querySelector(`[data-thread-card="${cssId(active)}"]`);
    if (el && 'scrollIntoView' in el) (el as HTMLElement).scrollIntoView({ block: 'nearest' });
  }, [active, paneRef]);

  const [confirm, setConfirm] = useState<{ threadId: string; commentId?: string } | null>(null);
  const lostId = useId();
  // A thread reopened from Resolved: the pane goes to Open, with the focus on that thread's Reply.
  const [reopened, setReopened] = useState<string | null>(null);
  useEffect(() => {
    if (!reopened) return;
    const card = paneRef.current?.querySelector<HTMLElement>(`[data-thread-card="${cssId(reopened)}"]`);
    const reply = card?.querySelector<HTMLElement>('[data-reply]');
    reply?.focus();
    // Until the text has placed it (drawn, or known to be unanchored), its card may still move between the lists.
    if (reply && (order.includes(reopened) || unanchored.includes(reopened))) setReopened(null);
  }, [reopened, comments.threads, filter, order, unanchored, paneRef]);
  const leave = (t: CommentThread) => (t.resolved ? () => { setFilter('open'); setReopened(t.id); } : () => onBack(null));

  const onKey = (e: KeyboardEvent<HTMLElement>) => {
    if (!escapeOpen(e)) return;
    // A menu or a field's own Escape comes first.
    if ((e.target as HTMLElement).closest('[role="menu"], [role="dialog"]')) return;
    takeEscape(e);
    const card = (e.target as HTMLElement).closest<HTMLElement>('[data-thread-card]');
    onBack(card?.dataset.threadCard ?? null);
  };

  return (
    <aside ref={paneRef as React.RefObject<HTMLElement>} className="strata-md-comments" aria-label="Comments" onKeyDown={onKey}>
      <div className="strata-md-comments__head">
        <SegmentedControl
          label="Show comments"
          value={filter}
          onChange={setFilter}
          segments={[{ value: 'open', label: 'Open', count: openCount }, { value: 'resolved', label: 'Resolved', count: resolvedCount }]}
        />
      </div>
      {draft && (
        <NewThread draft={draft} comments={comments} composer={composer} onDone={onDraftDone} />
      )}
      {!draft && !shown.length && (
        <p className="strata-md-comments__empty">
          {filter === 'open' ? 'No open comments. Select words and press Comment.' : 'No resolved comments.'}
        </p>
      )}
      {anchored.map((t) => (
        <ThreadCard key={t.id} thread={t} active={t.id === active} comments={comments} composer={composer} resolveMention={resolveMention}
          onActivate={onActivate} onDelete={(commentId) => setConfirm({ threadId: t.id, commentId })} onLeave={leave(t)} />
      ))}
      {lost.length > 0 && (
        <section aria-labelledby={lostId} className="strata-md-comments__lost">
          <h3 id={lostId} className="strata-md-comments__lostname">Unanchored</h3>
          <p className="strata-md-comments__note">The words these were on were removed.</p>
          {lost.map((t) => (
            <ThreadCard key={t.id} thread={t} active={t.id === active} lost comments={comments} composer={composer} resolveMention={resolveMention}
              onActivate={onActivate} onDelete={(commentId) => setConfirm({ threadId: t.id, commentId })} onLeave={leave(t)} />
          ))}
        </section>
      )}
      <DeleteConfirm comments={comments} confirm={confirm} onClose={() => setConfirm(null)} />
    </aside>
  );
}

function DeleteConfirm({ comments, confirm, onClose }: { comments: MarkdownComments; confirm: { threadId: string; commentId?: string } | null; onClose: () => void }) {
  const n = confirm ? comments.threads.find((t) => t.id === confirm.threadId)?.comments.length ?? 0 : 0;
  return (
    <Dialog
      open={!!confirm}
      title={confirm?.commentId ? 'Delete this comment?' : 'Delete this thread?'}
      onClose={onClose}
      footer={(
        <>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button variant="danger" onClick={() => {
            if (!confirm) return;
            comments.onDelete?.(confirm.threadId, confirm.commentId);
            onClose();
          }}>Delete</Button>
        </>
      )}
    >
      {confirm && (confirm.commentId ? 'The comment is removed for everyone.' : n === 1 ? 'The thread and its comment are removed for everyone.' : `The thread and its ${n} comments are removed for everyone.`)}
    </Dialog>
  );
}

const cssId = (id: string) => (typeof CSS !== 'undefined' && CSS.escape ? CSS.escape(id) : id.replace(/["\\]/g, '\\$&'));

function NewThread({ draft, comments, composer, onDone, cancelOnEmptyBlur = false }: {
  draft: { anchor: CommentAnchor }; comments: MarkdownComments; composer: CommentComposer; onDone: () => void;
  /** In a popover: the focus leaving an empty comment cancels it (one with words stays, as in Word). */
  cancelOnEmptyBlur?: boolean;
}) {
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const post = async () => {
    if (!body.trim() || busy) return;
    setBusy(true);
    try { await comments.onCreate(draft.anchor, body.trim()); onDone(); } finally { setBusy(false); }
  };
  return (
    <div
      className="strata-md-comments__card"
      data-draft=""
      role="group"
      aria-label="New comment"
      onBlur={(e) => {
        const to = e.relatedTarget as Node | null;
        // A list the composer opened ("@") lives outside this box: the focus never goes there.
        if (cancelOnEmptyBlur && !body.trim() && !busy && !(to && e.currentTarget.contains(to))) onDone();
      }}
    >
      <blockquote className="strata-md-comments__quote">{quote(draft.anchor.exact)}</blockquote>
      {composer({ label: 'Comment', value: body, onChange: setBody, onSubmit: post, placeholder: 'Add a comment', autoFocus: true })}
      <div className="strata-md-comments__actions">
        <Button size="sm" variant="ghost" onClick={onDone}>Cancel</Button>
        {/* The empty box above is the cue; the reason is a tooltip, so the row keeps its height on the first keystroke (an inline reason wrapped it in a rail). */}
        <Button size="sm" variant="primary" onClick={post} disabled={!body.trim() || busy} disabledReason={busy ? 'Posting' : 'Write a comment first'} reasonShown>Comment</Button>
      </div>
    </div>
  );
}

function ThreadCard({ thread, active, lost = false, replying = false, comments, composer, resolveMention, onActivate, onDelete, onLeave }: {
  thread: CommentThread; active: boolean; lost?: boolean; comments: MarkdownComments; composer: CommentComposer;
  /** Opens with its reply box (a thread opened from its marker: typing goes straight into the reply, as in Word). */
  replying?: boolean;
  resolveMention?: MarkdownMentionResolver; onActivate: (id: string) => void; onDelete: (commentId?: string) => void;
  /** The card leaves this list (resolved, reopened): the focus goes back to the text. */
  onLeave: () => void;
}) {
  const [reply, setReply] = useState<string | null>(replying && !thread.resolved ? '' : null);
  const [editing, setEditing] = useState<{ id: string; body: string } | null>(null);
  const first = thread.comments[0];
  const mine = (c: Comment) => (comments.canEdit ? comments.canEdit(c) : c.author.id === comments.currentUser.id);
  const name = first ? `Comment by ${first.author.name}${first.author.kind === 'agent' && first.author.actingFor ? ` for ${first.author.actingFor.name}` : ''}${thread.anchor ? ` on “${quote(thread.anchor.exact)}”` : ''}` : 'Comment';
  const sendReply = async () => {
    if (!reply?.trim()) return;
    await comments.onReply(thread.id, reply.trim());
    closeReply();
  };
  // A reply posted or cancelled hands the focus back to the card's Reply, not to the page.
  const backToReply = useRef(false);
  const closeReply = () => { backToReply.current = true; kept.current = ''; setReply(null); };
  // Escape puts the reply away with its words kept (Reply brings them back); Cancel throws them away.
  const kept = useRef('');
  const onReplyKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!escapeOpen(e)) return;
    // Opened with the thread and still empty: Escape closes the thread itself, in one press.
    if (replying && !(reply ?? '').trim()) return;
    takeEscape(e);
    const words = reply ?? '';
    closeReply();
    kept.current = words;
  };
  useEffect(() => {
    if (reply != null || !backToReply.current) return;
    backToReply.current = false;
    ref.current?.querySelector<HTMLElement>('[data-reply]')?.focus();
  }, [reply]);
  const saveEdit = async () => {
    if (!editing?.body.trim()) return;
    await comments.onEdit?.(thread.id, editing.id, editing.body.trim());
    setEditing(null);
  };
  const ref = useRef<HTMLElement>(null);
  return (
    <article
      ref={ref}
      className="strata-md-comments__card"
      data-thread-card={thread.id}
      data-active={active ? '' : undefined}
      data-lost={lost ? '' : undefined}
      aria-label={name}
      aria-current={active ? 'true' : undefined}
      // A press on the card (not on one of its controls) marks its words in the text.
      onClick={(e) => { if (!(e.target as HTMLElement).closest('button, a, input, textarea, [contenteditable="true"], [role="menu"]')) onActivate(thread.id); }}
    >
      {thread.anchor && <blockquote className="strata-md-comments__quote" data-lost={lost ? '' : undefined}>{quote(thread.anchor.exact)}</blockquote>}
      <ol className="strata-md-comments__list">
        {thread.comments.map((c, i) => {
          const items: MenuEntry[] = [];
          if (mine(c) && comments.onEdit) items.push({ label: 'Edit', onSelect: () => setEditing({ id: c.id, body: c.body }) });
          if (mine(c) && comments.onDelete) items.push({ label: i === 0 ? 'Delete thread' : 'Delete', tone: 'danger', onSelect: () => onDelete(i === 0 ? undefined : c.id) });
          return (
            <li key={c.id} className="strata-md-comments__comment">
              <div className="strata-md-comments__who">
                {c.author.kind !== 'agent'
                  ? <Avatar size="sm" person={{ id: c.author.id, name: c.author.name, image: c.author.image }} />
                  : c.author.actingFor
                    ? <Avatar size="sm" agent={{ id: c.author.id, name: c.author.name }} for={c.author.actingFor} />
                    : <span className="strata-md-comments__agent" aria-hidden><Bot className="h-3.5 w-3.5" /></span>}
                <span className="strata-md-comments__byline">
                <span className="strata-md-comments__name">
                  {c.author.name}
                  {c.author.kind === 'agent' && <><span aria-hidden className="strata-markdown__agent">AI</span><span className="strata-md-editor__hidden"> (AI agent)</span></>}
                  {c.author.kind === 'agent' && c.author.actingFor && <span className="strata-md-comments__for"> for {c.author.actingFor.name}</span>}
                </span>
                <span className="strata-md-comments__when">
                  <Timestamp value={c.createdAt} />
                  {c.editedAt != null && <span> · edited</span>}
                </span>
                </span>
                {items.length > 0 && (
                  <Menu aria-label={`More actions for ${c.author.name}’s comment`} icon={<MoreHorizontal aria-hidden className="h-4 w-4" />} variant="ghost" size="icon-sm" items={items} panelClassName="w-40" />
                )}
              </div>
              {editing?.id === c.id ? (
                <div className="strata-md-comments__edit">
                  {composer({ label: 'Edit comment', value: editing.body, onChange: (body) => setEditing({ id: c.id, body }), onSubmit: saveEdit, autoFocus: true })}
                  <div className="strata-md-comments__actions">
                    <Button size="sm" variant="ghost" onClick={() => setEditing(null)}>Cancel</Button>
                    <Button size="sm" variant="primary" onClick={saveEdit} disabled={!editing.body.trim()} disabledReason="A comment needs words">Save</Button>
                  </div>
                </div>
              ) : (
                <Markdown density="compact" resolveMention={resolveMention} headingBase={4}>{c.body}</Markdown>
              )}
            </li>
          );
        })}
      </ol>
      {reply == null ? (
        <div className="strata-md-comments__actions">
          {!thread.resolved && <Button size="sm" variant="ghost" data-reply="" onClick={() => setReply(kept.current)}>Reply</Button>}
          {comments.canResolve !== false && (thread.resolved
            ? <Button size="sm" variant="secondary" onClick={() => { comments.onReopen(thread.id); onLeave(); }}>Reopen</Button>
            : <Button size="sm" variant="secondary" onClick={() => { comments.onResolve(thread.id); onLeave(); }}>Resolve</Button>)}
        </div>
      ) : (
        <div className="strata-md-comments__reply" onKeyDown={onReplyKey}>
          {composer({ label: `Reply to ${first?.author.name ?? 'the thread'}`, value: reply, onChange: setReply, onSubmit: sendReply, placeholder: 'Reply', autoFocus: true })}
          <div className="strata-md-comments__actions">
            {replying && !thread.resolved && comments.canResolve !== false && (
              <Button size="sm" variant="ghost" className="strata-md-comments__lead" onClick={() => { comments.onResolve(thread.id); onLeave(); }}>Resolve</Button>
            )}
            <Button size="sm" variant="ghost" onClick={closeReply}>Cancel</Button>
            {/* As the draft's Comment: a tooltip reason, so the row does not jump when the first word goes in. */}
            <Button size="sm" variant="primary" onClick={sendReply} disabled={!reply.trim()} disabledReason="Write a reply first" reasonShown>Reply</Button>
          </div>
        </div>
      )}
    </article>
  );
}

// ---- the comments in the text: markers, the selection's Comment action, popovers ------------------------

/** Where a popover goes: under `top` (or over `above` where there is no room), its left at `left` or its right at `right`. */
interface FloatAt { top: number; above: number; left?: number; right?: number }

/** A non-modal box at a place in the text, kept on screen (the "@" list's rules). */
function Floating({ at, className, label, role, popRef, focus, onKeyDown, children }: {
  at: FloatAt; className: string; label?: string; role?: 'dialog'; popRef?: React.RefObject<HTMLDivElement | null>;
  /** Once placed (a browser focuses nothing in a hidden box), the focus goes to the first of these found. */
  focus?: readonly string[] | null;
  onKeyDown?: (e: KeyboardEvent<HTMLDivElement>) => void; children: ReactNode;
}) {
  const own = useRef<HTMLDivElement>(null);
  const box = popRef ?? own;
  const [place, setPlace] = useState<{ left: number; top: number } | null>(null);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const want = at.right != null ? at.right - r.width : at.left ?? 0;
    const left = Math.max(8, Math.min(want, vw - r.width - 8));
    const flip = at.top + r.height > vh - 8 && at.above - r.height >= 8;
    const top = flip ? at.above - r.height : at.top;
    if (!place || left !== place.left || top !== place.top) setPlace({ left, top });
  });
  const placed = !!place;
  useEffect(() => {
    const el = box.current;
    if (!placed || !focus || !el || el.contains(document.activeElement)) return;
    focusFirst(el, focus);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [placed, focus]);
  return createPortal(
    <div
      ref={box as React.RefObject<HTMLDivElement>}
      role={role}
      aria-label={role ? label : undefined}
      className={`${className} z-[105] s-corner-surface border border-edge bg-raised shadow-raised`}
      data-popover-layer=""
      style={{ position: 'fixed', left: place?.left ?? at.left ?? at.right ?? 0, top: place?.top ?? at.top, visibility: place ? undefined : 'hidden' }}
      onKeyDown={onKeyDown}
    >
      {children}
    </div>,
    document.body,
  );
}

/** What the layer needs of the engine (the shell's, through its live ref). */
export interface CommentsLayerEngine {
  coords(pos: number): { left: number; top: number; bottom: number } | null;
  commentSpans(): { id: string; from: number; to: number }[];
}

export interface CommentsLayerProps {
  engine: CommentsLayerEngine;
  /** The box the text is drawn in (markers sit in its right margin) and the element that scrolls. */
  write: HTMLElement;
  scroller: HTMLElement | null;
  comments: MarkdownComments;
  composer: CommentComposer;
  resolveMention?: MarkdownMentionResolver;
  /** Anything that may move the text (a new state, a new value): the markers and popovers are placed again. */
  tick: unknown;
  /** The draft's highlight id in the engine. */
  draftId: string;
  /** Markers drawn (the panel is closed). */
  markers: boolean;
  /** Selected words that can be commented on: the floating Comment action. */
  selected: { from: number; to: number } | null;
  /**
   * The Comment action sits in the margin beside the selection's first line, as Google Docs draws its add-comment
   * button, rather than over the words (a document with its comment rail beside the text).
   */
  bubbleInMargin?: boolean;
  draft: { anchor: CommentAnchor } | null;
  open: { id: string; focus: boolean } | null;
  commentKey: string;
  onComment: () => void;
  onOpen: (id: string, focus: boolean) => void;
  /** The popover closes; `back`: the focus goes to the text at the thread's words. */
  onClose: (back: boolean) => void;
  onDraftDone: () => void;
  popRef: React.RefObject<HTMLDivElement | null>;
}

/** The margin Comment action's distance from the text's edge. */
const BUBBLE_GAP = 4;

const countLabel = (n: number) => `${n} ${n === 1 ? 'comment' : 'comments'}`;

/**
 * The comments as Quip and Word draw them when no list is open: the commented words highlighted, a small count
 * marker in the right margin on the line where each thread starts, and the thread itself in a popover beside the
 * text when its marker or its words are pressed. Selected words get a floating Comment action; a new comment is
 * written in a popover at the words.
 */
/** Where the focus goes in an open thread: its reply box, else its Reply, else its first button. */
const POP_FOCUS = ['[contenteditable="true"]', '[data-reply]', 'button:not([disabled])'] as const;
/** Focuses the first element found for the first selector that finds one (a selector list would take document order). */
function focusFirst(root: ParentNode, selectors: readonly string[]) {
  for (const sel of selectors) {
    const el = root.querySelector<HTMLElement>(sel);
    if (el) { el.focus(); return true; }
  }
  return false;
}

// The markers' column (2.75rem, MarkdownEditor.css): an open thread sits left of it, so the other markers stay in reach.
const MARGIN = 44;

export function CommentsLayer(p: CommentsLayerProps) {
  const { engine, write, scroller, comments, open, draft } = p;
  const [spots, setSpots] = useState<{ id: string; top: number; count: number; label: string }[]>([]);
  const [at, setAt] = useState<{ bubble: FloatAt | null; draft: FloatAt | null; thread: FloatAt | null }>({ bubble: null, draft: null, thread: null });
  // A scroll or a resize places them again (the layout effect below runs on every render).
  const [, setScrolled] = useState(0);
  useEffect(() => {
    const bump = () => setScrolled((n) => n + 1);
    // Capture: the page or any box around the editor scrolling moves the words too (fixed popovers follow them).
    document.addEventListener('scroll', bump, { passive: true, capture: true });
    window.addEventListener('resize', bump);
    return () => { document.removeEventListener('scroll', bump, { capture: true }); window.removeEventListener('resize', bump); };
  }, []);
  const byId = new Map(comments.threads.map((t) => [t.id, t]));
  useLayoutEffect(() => {
    const w = write.getBoundingClientRect();
    const view = (scroller ?? write).getBoundingClientRect();
    const spans = engine.commentSpans();
    const next: typeof spots = [];
    let floor = -Infinity;
    for (const s of spans) {
      const t = byId.get(s.id);
      if (!t || t.resolved || !p.markers) continue;
      const c = engine.coords(s.from);
      // Scrolled out of the text's view: no marker (a view with no size has no layout to judge by).
      if (!c || (view.height > 0 && (c.bottom < view.top || c.top > view.bottom - 4))) continue;
      // Two threads on one line: the second sits under the first, as Word stacks its cards.
      const top = Math.max(c.top - w.top, floor);
      floor = top + 22;
      next.push({ id: s.id, top, count: t.comments.length, label: `${countLabel(t.comments.length)} on “${quote(t.anchor?.exact ?? '')}”` });
    }
    const span = (id: string) => spans.find((s) => s.id === id);
    // Right to left, the margin (and the markers) are on the left.
    let rtl = false;
    try { rtl = window.getComputedStyle(write).direction === 'rtl'; } catch { /* no layout */ }
    const below = (from: number, to: number, side: 'start' | 'margin'): FloatAt | null => {
      const a = engine.coords(from);
      const b = engine.coords(to);
      if (!a || !b) return null;
      if (side === 'start') return { top: b.bottom + 6, above: a.top - 6, left: a.left };
      return rtl ? { top: a.bottom + 6, above: a.top - 6, left: w.left + MARGIN } : { top: a.bottom + 6, above: a.top - 6, right: w.right - MARGIN };
    };
    const d = draft ? span(p.draftId) : undefined;
    const o = open ? span(open.id) : undefined;
    const sel = p.selected && !draft ? engine.coords(p.selected.from) : null;
    const next2 = {
      bubble: !sel ? null
        : !p.bubbleInMargin ? { top: sel.top - 38, above: sel.top - 38, left: sel.left }
          // Beside the line, in the gutter between the text and the rail (the left one when right to left).
          : rtl ? { top: sel.top - 4, above: sel.top - 4, right: w.left - BUBBLE_GAP } : { top: sel.top - 4, above: sel.top - 4, left: w.right + BUBBLE_GAP },
      draft: d ? below(d.from, d.to, 'start') : null,
      thread: o ? below(o.from, o.to, 'margin') : null,
    };
    if (JSON.stringify(next) !== JSON.stringify(spots)) setSpots(next);
    if (JSON.stringify(next2) !== JSON.stringify(at)) setAt(next2);
  });

  // A press outside an open thread (not on its marker or its words) closes it.
  useEffect(() => {
    if (!open) return;
    const down = (e: MouseEvent) => {
      const t = e.target as Element | null;
      if (!t || p.popRef.current?.contains(t) || t.closest('[data-comment-marker], .strata-md-rich-comment, [role="dialog"][aria-modal="true"], [data-popover-layer]')) return;
      p.onClose(false);
    };
    document.addEventListener('mousedown', down, true);
    return () => document.removeEventListener('mousedown', down, true);
  }, [open, p]);

  const [confirm, setConfirm] = useState<{ threadId: string; commentId?: string } | null>(null);
  const thread = open ? byId.get(open.id) : undefined;
  const onPopKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!escapeOpen(e)) return;
    if ((e.target as HTMLElement).closest('[role="menu"]')) return;
    takeEscape(e);
    p.onClose(true);
  };
  return (
    <>
      {spots.length > 0 && (
        <div className="strata-md-markers">
          {spots.map((m) => (
            <button
              key={m.id}
              type="button"
              className="strata-md-marker"
              data-comment-marker={m.id}
              data-open={open?.id === m.id ? '' : undefined}
              style={{ top: m.top }}
              aria-label={m.label}
              aria-haspopup="dialog"
              aria-expanded={open?.id === m.id}
              // A press keeps the text's selection; the click opens the thread with the focus in it.
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => (open?.id === m.id ? p.onClose(true) : p.onOpen(m.id, true))}
            >
              <MessageSquare aria-hidden className="h-3 w-3" />
              <span aria-hidden>{m.count}</span>
            </button>
          ))}
        </div>
      )}
      {at.bubble && p.selected && !draft && (
        <Floating at={at.bubble} className={p.bubbleInMargin ? 'strata-md-bubble strata-md-bubble--margin' : 'strata-md-bubble'}>
          {p.bubbleInMargin ? (
            // In the margin, a glyph that fits the gutter beside the line (the words are not covered, nor the rail's cards).
            comments.unavailable ? (
              <Button size="icon-sm" variant="secondary" icon={<MessageSquarePlus aria-hidden className="h-4 w-4" />} aria-label="Comment" disabled disabledReason={comments.unavailable} />
            ) : (
              <Tooltip content="Comment" shortcut="Mod-Alt-m" describe={false} side="top" align="start">
                <Button
                  size="icon-sm"
                  variant="secondary"
                  icon={<MessageSquarePlus aria-hidden className="h-4 w-4" />}
                  aria-label="Comment"
                  aria-keyshortcuts={p.commentKey}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={p.onComment}
                />
              </Tooltip>
            )
          ) : (
          <Button
            size="sm"
            variant="ghost"
            icon={<MessageSquarePlus aria-hidden className="h-4 w-4" />}
            aria-keyshortcuts={p.commentKey}
            // A press keeps the selection (and the focus) in the text.
            onMouseDown={(e) => e.preventDefault()}
            onClick={p.onComment}
            disabled={!!comments.unavailable}
            disabledReason={comments.unavailable}
          >
            Comment
          </Button>
          )}
        </Floating>
      )}
      {draft && at.draft && (
        <Floating at={at.draft} className="strata-md-pop" onKeyDown={(e) => {
          if (!escapeOpen(e)) return;
          takeEscape(e);
          p.onDraftDone();
        }}>
          <NewThread draft={draft} comments={comments} composer={p.composer} onDone={p.onDraftDone} cancelOnEmptyBlur />
        </Floating>
      )}
      {thread && at.thread && !thread.resolved && (
        <Floating at={at.thread} className="strata-md-pop" label={`Comments on “${quote(thread.anchor?.exact ?? '')}”`} role="dialog" popRef={p.popRef} focus={open?.focus ? POP_FOCUS : null} onKeyDown={onPopKey}>
          <ThreadCard
            key={thread.id}
            thread={thread}
            active
            replying={!!open?.focus}
            comments={comments}
            composer={p.composer}
            resolveMention={p.resolveMention}
            onActivate={() => {}}
            onDelete={(commentId) => setConfirm({ threadId: thread.id, commentId })}
            onLeave={() => p.onClose(true)}
          />
        </Floating>
      )}
      <DeleteConfirm comments={comments} confirm={confirm} onClose={() => setConfirm(null)} />
    </>
  );
}

// ---- the rail: every thread beside its words (Word's and Google Docs' margin) ----------------------------

export interface CommentsRailProps {
  engine: CommentsLayerEngine & { locateComments(threads: { id: string; anchor: CommentAnchor | null }[]): { id: string; from: number; to: number }[] };
  /** The box the text is drawn in: it gets the room the last cards need below the text (`--strata-md-rail-tail`). */
  write: HTMLElement;
  /** The element the text scrolls in. */
  scroller: HTMLElement | null;
  comments: MarkdownComments;
  composer: CommentComposer;
  resolveMention?: MarkdownMentionResolver;
  /** Anything that may move the text: the cards are placed again. */
  tick: unknown;
  draftId: string;
  draft: { anchor: CommentAnchor } | null;
  /** The current thread: its card sits at its words, the others give way. */
  active: string | null;
  /** The thread pointed at (its words hovered): its card is marked. */
  hover: string | null;
  /** Thread ids whose words are gone. */
  unanchored: readonly string[];
  showResolved: boolean;
  railRef: React.RefObject<HTMLElement | null>;
  onActivate: (id: string) => void;
  /** Escape: back to the text (at the thread's words). */
  onBack: (id: string | null) => void;
  onHover: (id: string | null) => void;
  onDraftDone: () => void;
}

/**
 * The comments beside the text, each card level with its words (Word's contextual view, the Google Docs margin).
 * Cards that would overlap push apart in reading order; the current one sits exactly at its words and is drawn
 * out toward them. Resolved threads show only with "Show resolved"; threads whose words are gone come last.
 */
export function CommentsRail(p: CommentsRailProps) {
  const { engine, comments, draft, active, showResolved, railRef } = p;
  const [, setScrolled] = useState(0);
  useEffect(() => {
    const bump = () => setScrolled((n) => n + 1);
    document.addEventListener('scroll', bump, { passive: true, capture: true });
    window.addEventListener('resize', bump);
    return () => { document.removeEventListener('scroll', bump, { capture: true }); window.removeEventListener('resize', bump); };
  }, []);
  const byId = new Map(comments.threads.map((t) => [t.id, t]));
  // Reading order: the drawn threads (and the draft) by their words, the resolved ones where their words are, then the rest.
  const spans = engine.commentSpans();
  const resolved = showResolved ? comments.threads.filter((t) => t.resolved) : [];
  const located = resolved.length ? engine.locateComments(resolved.map((t) => ({ id: t.id, anchor: t.anchor }))) : [];
  const placed = [...spans.filter((s) => s.id === p.draftId ? !!draft : byId.has(s.id)), ...located].sort((a, b) => a.from - b.from || a.to - b.to);
  const placedIds = new Set(placed.map((s) => s.id));
  const rest = comments.threads.filter((t) => !placedIds.has(t.id) && (!t.resolved || showResolved));
  const order = [...placed.map((s) => s.id), ...rest.map((t) => t.id)];
  const current = draft ? p.draftId : active;

  const slots = useRef(new Map<string, HTMLElement>());
  const [tops, setTops] = useState<Record<string, number>>({});
  useLayoutEffect(() => {
    const rail = railRef.current;
    if (!rail) return;
    const r = rail.getBoundingClientRect();
    const items: RailItem[] = [];
    let last = 0;
    for (const s of placed) {
      const c = engine.coords(s.from);
      const want = c ? c.top - r.top : last;
      last = want;
      items.push({ id: s.id, want, height: slots.current.get(s.id)?.getBoundingClientRect().height ?? 0 });
    }
    for (const t of rest) items.push({ id: t.id, want: last, height: slots.current.get(t.id)?.getBoundingClientRect().height ?? 0 });
    const next = Object.fromEntries(stackRail(items, current));
    if (JSON.stringify(next) !== JSON.stringify(tops)) setTops(next);
    // Room below the text for cards pushed past its end, so every card can be scrolled to.
    const end = items.reduce((m, it) => Math.max(m, (next[it.id] ?? 0) + it.height), 0);
    const sc = p.scroller;
    const was = parseFloat(p.write.style.getPropertyValue('--strata-md-rail-tail')) || 0;
    const content = sc ? sc.scrollHeight - was : r.height - was;
    const tail = Math.max(0, Math.ceil(end + (sc?.scrollTop ?? 0) - content + 8));
    if (tail !== was) p.write.style.setProperty('--strata-md-rail-tail', `${tail}px`);
  });
  useEffect(() => () => { p.write.style.removeProperty('--strata-md-rail-tail'); }, [p.write]);

  const [confirm, setConfirm] = useState<{ threadId: string; commentId?: string } | null>(null);
  // A thread reopened here: the focus goes to its Reply once it is drawn as open.
  const [reopened, setReopened] = useState<string | null>(null);
  useEffect(() => {
    if (!reopened) return;
    const reply = railRef.current?.querySelector<HTMLElement>(`[data-rail-card="${cssId(reopened)}"] [data-reply]`);
    if (reply) { reply.focus(); setReopened(null); }
  }, [reopened, comments.threads, railRef]);

  const onKey = (e: KeyboardEvent<HTMLElement>) => {
    if (!escapeOpen(e)) return;
    if ((e.target as HTMLElement).closest('[role="menu"], [role="dialog"]')) return;
    takeEscape(e);
    const id = (e.target as HTMLElement).closest<HTMLElement>('[data-rail-card]')?.dataset.railCard ?? null;
    if (id === p.draftId) p.onDraftDone();
    else p.onBack(id);
  };
  const point = (id: string | null) => () => p.onHover(id);
  return (
    <aside ref={railRef as React.RefObject<HTMLElement>} className="strata-md-rail" aria-label="Comments" onKeyDown={onKey}>
      {order.map((id) => {
        const style = { top: tops[id] ?? 0 };
        if (id === p.draftId) {
          return draft && (
            <div key={id} className="strata-md-rail__slot" data-rail-card={id} data-current="" style={style} ref={(el) => { if (el) slots.current.set(id, el); else slots.current.delete(id); }}>
              <NewThread draft={draft} comments={comments} composer={p.composer} onDone={p.onDraftDone} cancelOnEmptyBlur />
            </div>
          );
        }
        const t = byId.get(id);
        if (!t) return null;
        const lost = !t.resolved && (p.unanchored.includes(id) || !placedIds.has(id));
        return (
          <div
            key={id}
            className="strata-md-rail__slot"
            data-rail-card={id}
            data-current={id === current ? '' : undefined}
            data-hover={id === p.hover ? '' : undefined}
            data-resolved={t.resolved ? '' : undefined}
            style={style}
            ref={(el) => { if (el) slots.current.set(id, el); else slots.current.delete(id); }}
            onMouseEnter={point(id)}
            onMouseLeave={point(null)}
            // The focus coming into a card makes it the current one (its words scroll into view, its card to them).
            onFocus={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) { p.onHover(id); if (!t.resolved && id !== active && !lost) p.onActivate(id); } }}
            onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) p.onHover(null); }}
          >
            <ThreadCard
              thread={t}
              active={id === active}
              lost={lost}
              comments={comments}
              composer={p.composer}
              resolveMention={p.resolveMention}
              onActivate={p.onActivate}
              onDelete={(commentId) => setConfirm({ threadId: t.id, commentId })}
              onLeave={t.resolved ? () => setReopened(t.id) : () => p.onBack(null)}
            />
          </div>
        );
      })}
      <DeleteConfirm comments={comments} confirm={confirm} onClose={() => setConfirm(null)} />
    </aside>
  );
}
