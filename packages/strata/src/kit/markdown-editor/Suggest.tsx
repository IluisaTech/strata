/**
 * The "@" and "/" pickers' list: a listbox at the caret, its rows in named
 * groups, driven from the text (the WAI-ARIA combobox pattern on the editor:
 * focus stays in the text, which points at the list with `aria-controls` and
 * at the current row with `aria-activedescendant`). A press on a row never
 * takes focus from the text.
 */
import { AtSign, Bot, Box, Calendar as CalendarIcon, CalendarDays, CheckSquare, Code, Heading1, Heading2, Heading3, ImagePlus, List, ListOrdered, Minus, Quote, Table, Users } from 'lucide-react';
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Avatar } from '../Avatar';
import type { RichCommand } from './rich/engine';

export type MentionKind = 'person' | 'group' | 'agent' | 'resource';

/** One result of a mention search. */
export interface MentionItem {
  kind: MentionKind;
  /** The platform id: what is stored (`iluisa:<kind>/<id>`). */
  id: string;
  /** The name as shown (and kept in the text as it was when picked). */
  label: string;
  /** A second line: an email, a team, what the agent does. */
  detail?: string;
  /** A picture on this site (a person's). */
  image?: string;
}

/** Where "@" finds people, groups, AI agents and resources. */
export interface MarkdownMentions {
  /** Results for what was typed after "@" (`''` right after it: suggestions). Aborted when the query moves on. */
  search(query: string, kinds: readonly MentionKind[], signal: AbortSignal): Promise<MentionItem[]>;
  /** The kinds searched. Default people and AI agents. */
  kinds?: readonly MentionKind[];
  /** Whether "@" also offers dates (Today, Tomorrow, Pick a date…). Default true; "/" offers Date either way. */
  dates?: boolean;
}

/** An app's own row in the "/" menu: what it is called, and what a pick does (the typed "/query" is gone by then). */
export interface MarkdownSlashItem {
  id: string;
  label: string;
  /** A second line. */
  detail?: string;
  icon?: ReactNode;
  /** The menu group. Default "Insert". */
  group?: string;
  /** Other words that find it ("link", "doc"). */
  aliases?: readonly string[];
  /** Runs at the caret where "/" was typed; `MarkdownEditorHandle.insert(text, 'cursor')` writes there. */
  onSelect: () => void;
}

export interface SuggestRow {
  id: string;
  label: string;
  detail?: string;
  icon: ReactNode;
  group: string;
  /** What a pick does (the shell reads it). */
  pick: { type: 'slash'; cmd: RichCommand | 'picture' | 'mention' } | { type: 'app'; item: MarkdownSlashItem } | { type: 'mention'; item: MentionItem } | { type: 'date'; iso: string } | { type: 'calendar' };
}

const I = 'h-4 w-4';
interface SlashSpec { label: string; cmd: RichCommand | 'picture'; aliases: string[]; icon: ReactNode; group: string }
export const SLASH_ITEMS: readonly SlashSpec[] = [
  { label: 'Heading 1', cmd: 'heading1', aliases: ['h1', 'title'], icon: <Heading1 aria-hidden className={I} />, group: 'Text' },
  { label: 'Heading 2', cmd: 'heading2', aliases: ['h2', 'subtitle'], icon: <Heading2 aria-hidden className={I} />, group: 'Text' },
  { label: 'Heading 3', cmd: 'heading3', aliases: ['h3'], icon: <Heading3 aria-hidden className={I} />, group: 'Text' },
  { label: 'Quote', cmd: 'quote', aliases: ['blockquote'], icon: <Quote aria-hidden className={I} />, group: 'Text' },
  { label: 'Code block', cmd: 'codeblock', aliases: ['code', 'pre'], icon: <Code aria-hidden className={I} />, group: 'Text' },
  { label: 'Bulleted list', cmd: 'bullet', aliases: ['ul', 'bullets'], icon: <List aria-hidden className={I} />, group: 'Lists' },
  { label: 'Numbered list', cmd: 'ordered', aliases: ['ol', 'numbers'], icon: <ListOrdered aria-hidden className={I} />, group: 'Lists' },
  { label: 'Checklist', cmd: 'task', aliases: ['todo', 'tasks', 'checkbox'], icon: <CheckSquare aria-hidden className={I} />, group: 'Lists' },
  { label: 'Table', cmd: 'table', aliases: ['grid'], icon: <Table aria-hidden className={I} />, group: 'Insert' },
  { label: 'Picture', cmd: 'picture', aliases: ['image', 'img', 'photo'], icon: <ImagePlus aria-hidden className={I} />, group: 'Insert' },
  { label: 'Divider', cmd: 'divider', aliases: ['hr', 'line', 'rule'], icon: <Minus aria-hidden className={I} />, group: 'Insert' },
];

const words = (s: string) => s.toLowerCase().split(/\s+/).filter(Boolean);
/** A spec matches when every typed word starts one of its label's words, or an alias. */
function matches(spec: { label: string; aliases: readonly string[] }, query: string): boolean {
  const q = words(query);
  if (!q.length) return true;
  const own = [...words(spec.label), ...spec.aliases];
  return q.every((w) => own.some((o) => o.startsWith(w)));
}

/**
 * The "/" rows for a query: Picture only where pictures can be added, "Mention a person" only where "@" finds
 * people, then the app's own rows (`items`), each in its group.
 */
export function slashRows(query: string, o: { picture: boolean; mentions: boolean; items?: readonly MarkdownSlashItem[] }): SuggestRow[] {
  const rows: SuggestRow[] = SLASH_ITEMS
    .filter((s) => (s.cmd !== 'picture' || o.picture) && matches(s, query))
    .map((s) => ({ id: `slash-${s.cmd}`, label: s.label, icon: s.icon, group: s.group, pick: { type: 'slash', cmd: s.cmd } }));
  if (matches({ label: 'Date', aliases: ['today', 'tomorrow', 'calendar', 'day'] }, query)) {
    rows.push({ id: 'slash-date', label: 'Date', detail: 'Pick a day', icon: <CalendarDays aria-hidden className={I} />, group: 'Insert', pick: { type: 'calendar' } });
  }
  if (o.mentions && matches({ label: 'Mention a person', aliases: ['@', 'people', 'user', 'tag'] }, query)) {
    rows.push({ id: 'slash-mention', label: 'Mention a person', icon: <AtSign aria-hidden className={I} />, group: 'Insert', pick: { type: 'slash', cmd: 'mention' } });
  }
  for (const item of o.items ?? []) {
    if (!matches({ label: item.label, aliases: item.aliases ?? [] }, query)) continue;
    rows.push({ id: `slash-app-${item.id}`, label: item.label, detail: item.detail, icon: item.icon ?? <Box aria-hidden className={I} />, group: item.group ?? 'Insert', pick: { type: 'app', item } });
  }
  // Rows of one group sit together (the list draws a heading where the group changes).
  const order = [...new Set(rows.map((r) => r.group))];
  return order.flatMap((g) => rows.filter((r) => r.group === g));
}

/** An ISO day (local), `days` from today. */
export function isoDay(days: number, now: Date = new Date()): string {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** The "@" date rows: Today, Tomorrow, Pick a date… (only those the query still matches). */
export function dateRows(query: string): SuggestRow[] {
  const q = query.toLowerCase().trim();
  const all: SuggestRow[] = [
    { id: 'date-today', label: 'Today', detail: undefined, icon: <CalendarIcon aria-hidden className={I} />, group: 'Dates', pick: { type: 'date', iso: isoDay(0) } },
    { id: 'date-tomorrow', label: 'Tomorrow', icon: <CalendarIcon aria-hidden className={I} />, group: 'Dates', pick: { type: 'date', iso: isoDay(1) } },
    { id: 'date-pick', label: 'Pick a date…', icon: <CalendarDays aria-hidden className={I} />, group: 'Dates', pick: { type: 'calendar' } },
  ];
  if (!q) return all;
  return all.filter((r) => r.label.toLowerCase().startsWith(q) || (r.id === 'date-pick' && ('date'.startsWith(q) || 'pick'.startsWith(q))));
}

const KIND_GROUP: Record<MentionKind, string> = { person: 'People', group: 'Groups', agent: 'AI agents', resource: 'Resources' };
export function mentionRows(items: readonly MentionItem[]): SuggestRow[] {
  const order: MentionKind[] = ['person', 'agent', 'group', 'resource'];
  return [...items]
    .sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind))
    .map((item) => ({
      id: `m-${item.kind}-${item.id}`,
      label: item.label,
      detail: item.detail,
      group: KIND_GROUP[item.kind],
      icon: item.kind === 'person' ? <Avatar size="sm" person={{ id: item.id, name: item.label, image: item.image }} />
        : item.kind === 'agent' ? <Bot aria-hidden className={I} />
          : item.kind === 'group' ? <Users aria-hidden className={I} /> : <Box aria-hidden className={I} />,
      pick: { type: 'mention', item },
    }));
}

export function SuggestList({ id, label, rows, active, status, at, onPick, onHover }: {
  id: string;
  label: string;
  rows: readonly SuggestRow[];
  active: number;
  /** A line under the rows: searching, nothing found, a failed search. */
  status: string | null;
  /** Under the caret (`top`), or over it (`above`, the caret's top) where there is no room under it. */
  at: { left: number; top: number; above?: number };
  onPick: (i: number) => void;
  onHover: (i: number) => void;
}) {
  const groups: { name: string; rows: { row: SuggestRow; i: number }[] }[] = [];
  rows.forEach((row, i) => {
    const g = groups[groups.length - 1];
    if (g && g.name === row.group) g.rows.push({ row, i });
    else groups.push({ name: row.group, rows: [{ row, i }] });
  });
  // On screen: over the caret when the list would run off the bottom, moved in from the right edge; the current row in view.
  const box = useRef<HTMLDivElement>(null);
  const [place, setPlace] = useState<{ left: number; top: number }>(at);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const left = Math.max(8, Math.min(at.left, vw - r.width - 8));
    const flip = at.above != null && at.top + r.height > vh - 8 && at.above - r.height >= 8;
    const top = flip ? at.above! - r.height : at.top;
    if (left !== place.left || top !== place.top) setPlace({ left, top });
  });
  useLayoutEffect(() => {
    // Only the list scrolls: scrollIntoView would also move the page under the caret.
    const list = box.current?.querySelector<HTMLElement>('.strata-md-suggest__list');
    const row = list?.querySelector<HTMLElement>(`[id="${id}-${active}"]`);
    if (!list || !row) return;
    const lr = list.getBoundingClientRect();
    const rr = row.getBoundingClientRect();
    if (rr.top < lr.top) list.scrollTop -= lr.top - rr.top;
    else if (rr.bottom > lr.bottom) list.scrollTop += rr.bottom - lr.bottom;
  }, [id, active]);
  return (
    <div
      ref={box}
      className="strata-md-suggest z-[110] s-corner-surface border border-edge bg-raised shadow-raised"
      data-popover-layer=""
      style={{ position: 'fixed', left: place.left, top: place.top }}
      // A press here keeps the caret in the text.
      onMouseDown={(e) => e.preventDefault()}
    >
      <div id={id} role="listbox" aria-label={label} className="strata-md-suggest__list">
        {groups.map((g) => (
          <div key={g.name} role="group" aria-labelledby={`${id}-${g.name.replace(/\W/g, '')}`}>
            <div id={`${id}-${g.name.replace(/\W/g, '')}`} className="strata-md-suggest__group" aria-hidden>{g.name}</div>
            {g.rows.map(({ row, i }) => (
              <div
                key={row.id}
                id={`${id}-${i}`}
                role="option"
                aria-selected={i === active}
                className="strata-md-suggest__row"
                onClick={() => onPick(i)}
                onMouseMove={() => { if (i !== active) onHover(i); }}
              >
                <span className="strata-md-suggest__icon">{row.icon}</span>
                <span className="strata-md-suggest__text">
                  <span className="strata-md-suggest__label">{row.label}</span>
                  {row.detail && <span className="strata-md-suggest__detail">{row.detail}</span>}
                </span>
              </div>
            ))}
          </div>
        ))}
      </div>
      {status && <div className="strata-md-suggest__status">{status}</div>}
    </div>
  );
}
