import { useEffect, useRef, useState } from 'react';
import { Hash, Paperclip, Reply, SendHorizontal, Users } from 'lucide-react';
import {
  Avatar, Button, FilePickButton, PageShell, Section, Surface, MessageList, MessageRow, PresenceBadge, PresenceDot, ReactionBar, ReactionPicker, Textarea,
  TypingIndicator, toggleReaction, type PresenceState, type ReactionCount,
} from '@iluisa/strata/kit';

/**
 * `#/demo/chat`: the chat parts as one channel, the way the suite's Chat uses them: the timeline with its day
 * dividers and "New" pill, rows that fold, reactions, who is typing, the members with presence, and a message box
 * with a file-pick button. The first message you send fails on purpose, to show the failed row with Retry and
 * Delete. Built from kit parts only; nothing is sent anywhere.
 */

// People's names are proper nouns, not title-case labels.
/* eslint-disable strata/sentence-case */
type Person = { id: string; name: string; presence: PresenceState; agent?: boolean; unclaimed?: boolean };
const PEOPLE: Person[] = [
  { id: 'u-ada', name: 'Ada Lovelace', presence: 'active' },
  { id: 'u-sam', name: 'Sam Okafor', presence: 'away' },
  { id: 'u-lin', name: 'Lin Park', presence: 'offline' },
  { id: 'a-release', name: 'Release agent', presence: 'unknown', agent: true },
  { id: 'a-triage', name: 'Triage agent', presence: 'unknown', agent: true, unclaimed: true },
];
/* eslint-enable strata/sentence-case */
const ME = PEOPLE[0];
const byId = (id: string) => PEOPLE.find((p) => p.id === id)!;

type Msg = { id: string; author: string; at: string; text: string; reactions: ReactionCount[]; replies?: number; state?: 'sending' | 'failed' };
const at = (days: number, h: number, m = 0) => { const d = new Date(); d.setDate(d.getDate() - days); d.setHours(h, m, 0, 0); return d.toISOString(); };
const START: Msg[] = [
  { id: 'm1', author: 'u-sam', at: at(1, 16, 2), text: 'Beta checklist is up. Owners are on each line.', reactions: [{ emoji: '👍', count: 2, who: 'Ada Lovelace, Lin Park', mine: true }] },
  { id: 'm2', author: 'u-sam', at: at(1, 16, 3), text: 'Load test runs overnight.', reactions: [] },
  { id: 'm3', author: 'a-release', at: at(0, 8, 40), text: 'Load test passed: p99 212 ms at 3× expected traffic.', reactions: [{ emoji: '🎉', count: 3, who: 'Ada Lovelace, Sam Okafor, Lin Park', mine: true }], replies: 2 },
  { id: 'm4', author: 'u-lin', at: at(0, 9, 5), text: 'Docs are ready for review whenever you are.', reactions: [] },
];

function avatarOf(p: Person) {
  return p.agent ? <Avatar agent={{ id: p.id, name: p.name }} for={p.unclaimed ? undefined : ME} size="lg" /> : <Avatar person={p} size="lg" />;
}

export function ChatDemo() {
  const [messages, setMessages] = useState(START);
  const [draft, setDraft] = useState('');
  const [files, setFiles] = useState<string[]>([]);
  const [typing, setTyping] = useState<string[]>(['Sam Okafor']);
  const [members, setMembers] = useState(true);
  const list = useRef<HTMLDivElement>(null);
  const failNext = useRef(true);

  useEffect(() => { document.title = '#beta-launch · Chat demo · Strata'; }, []);
  useEffect(() => { const t = setTimeout(() => setTyping([]), 6000); return () => clearTimeout(t); }, []);
  useEffect(() => { list.current?.scrollTo({ top: list.current.scrollHeight }); }, [messages.length]);

  const react = (id: string, emoji: string) => setMessages((ms) => ms.map((m) => (m.id === id ? { ...m, reactions: toggleReaction(m.reactions, emoji) } : m)));
  const settle = (id: string) => {
    const fail = failNext.current;
    failNext.current = false;
    setTimeout(() => setMessages((ms) => ms.map((m) => (m.id === id ? { ...m, state: fail ? 'failed' : undefined } : m))), 700);
  };
  const send = () => {
    const text = draft.trim() || (files.length ? `Attached ${files.join(', ')}` : '');
    if (!text) return;
    const id = `m${Date.now()}`;
    setMessages((ms) => [...ms, { id, author: ME.id, at: new Date().toISOString(), text, reactions: [], state: 'sending' }]);
    setDraft('');
    setFiles([]);
    settle(id);
  };
  const retry = (id: string) => {
    setMessages((ms) => ms.map((m) => (m.id === id ? { ...m, state: 'sending' } : m)));
    settle(id);
  };
  const discard = (id: string) => setMessages((ms) => ms.filter((m) => m.id !== id));

  return (
    <div className="flex h-screen bg-canvas text-ink">
      <nav aria-label="Channels" className="hidden w-56 flex-none border-r border-edge bg-surface p-3 md:block">
        <p className="mb-2 px-2 text-small font-medium text-ink-muted">Channels</p>
        {['beta-launch', 'design', 'incidents'].map((c, i) => (
          <a key={c} href="#/demo/chat" aria-current={i === 0 ? 'page' : undefined}
            className={`flex items-center gap-2 rounded-md px-2 py-1 text-sm ${i === 0 ? 'bg-sunken font-medium text-ink' : 'text-ink-muted hover:bg-sunken'}`}>
            <Hash aria-hidden className="h-3.5 w-3.5" />{c}
          </a>
        ))}
      </nav>
      <main className="flex min-w-0 flex-1 flex-col">
        <PageShell srTitle="#beta-launch" className="flex min-h-0 flex-1 flex-col">
        <header className="flex h-12 flex-none items-center gap-2 border-b border-edge bg-surface px-5">
          <span aria-hidden className="flex items-center gap-1 text-sm font-semibold"><Hash className="h-4 w-4 text-ink-muted" />beta-launch</span>
          <span className="flex-1" />
          <Button variant="ghost" size="sm" icon={<Users aria-hidden className="h-4 w-4" />} pressed={members} onClick={() => setMembers((v) => !v)}>
            {PEOPLE.length} members
          </Button>
        </header>
        <div className="flex min-h-0 flex-1">
          <div className="flex min-w-0 flex-1 flex-col">
            <MessageList
              ref={list}
              label="Messages in beta-launch"
              items={messages}
              getKey={(m) => m.id}
              getTime={(m) => m.at}
              newFrom="m3"
              head={<p className="px-5 pb-2 pt-4 text-small text-ink-muted">This is the start of #beta-launch.</p>}
              renderItem={(m, { prev, newDay }) => {
                const p = byId(m.author);
                return (
                  <MessageRow
                    messageId={m.id}
                    author={{ name: p.name, avatar: avatarOf(p) }}
                    badge={p.agent ? 'AI agent' : undefined}
                    meta={p.agent ? `for ${ME.name}` : undefined}
                    time={m.at}
                    compact={!newDay && prev?.author === m.author}
                    state={m.state}
                    status={m.state === 'failed' ? <>
                      Not sent
                      <Button variant="link" size="sm" onClick={() => retry(m.id)}>Retry</Button>
                      <Button variant="link" size="sm" onClick={() => discard(m.id)}>Delete</Button>
                    </> : m.state === 'sending' ? 'Sending…' : undefined}
                    tools={<>
                      <ReactionPicker onPick={(e) => react(m.id, e)} />
                      <Button variant="ghost" size="icon-sm" aria-label="Reply in thread" icon={<Reply aria-hidden className="h-4 w-4" />} />
                    </>}
                    footer={<>
                      <ReactionBar reactions={m.reactions} onToggle={(e) => react(m.id, e)} />
                      {m.replies ? <a href="#/demo/chat" className="mt-1 inline-block text-small font-medium text-accent underline">{m.replies} replies</a> : null}
                    </>}
                  >
                    <p>{m.text}</p>
                  </MessageRow>
                );
              }}
            />
            <form className="flex-none px-5 pb-2" onSubmit={(e) => { e.preventDefault(); send(); }}>
              <Surface frame="bordered" density="row" className="p-2">
                <Textarea autosize maxRows={8} aria-label="Message #beta-launch" placeholder="Message #beta-launch" value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }}
                  className="border-0 shadow-none" />
                {files.length > 0 && <p className="px-2 text-small text-ink-muted">{files.join(', ')}</p>}
                <div className="mt-1 flex items-center">
                  <FilePickButton size="icon-sm" label="Attach files" multiple icon={<Paperclip aria-hidden className="h-4 w-4" />}
                    onFiles={(f) => setFiles((x) => [...x, ...f.map((y) => y.name)])} />
                  <span className="flex-1" />
                  <Button type="submit" variant="primary" size="icon-sm" aria-label="Send" icon={<SendHorizontal aria-hidden className="h-4 w-4" />} />
                </div>
              </Surface>
              <TypingIndicator names={typing} className="px-1" />
            </form>
          </div>
          {members && (
            <aside aria-label="Members" className="hidden w-64 flex-none border-l border-edge bg-surface p-4 lg:block">
              <Section title="Members" weight="group">
              <ul className="grid gap-2">
                {PEOPLE.map((p) => (
                  <li key={p.id} className="flex items-center gap-2 text-sm">
                    {p.agent ? <Avatar agent={{ id: p.id, name: p.name }} for={p.unclaimed ? undefined : ME} /> : <PresenceBadge state={p.presence} labelled><Avatar person={p} /></PresenceBadge>}
                    <span className="min-w-0 flex-1 truncate">{p.name}{p.id === ME.id ? ' (you)' : ''}</span>
                    {p.agent ? <span className="rounded border border-edge px-1 text-xs text-ink-muted">AI agent</span> : <PresenceDot state={p.presence} />}
                  </li>
                ))}
              </ul>
              </Section>
            </aside>
          )}
        </div>
        </PageShell>
      </main>
    </div>
  );
}

export default ChatDemo;
