import { Fragment, type ReactNode } from 'react';
import { DataTable, Section, type Column } from '@iluisa/strata/kit';
import { CodeBlock } from './CodeBlock';
import { inline } from './Markdown';

/**
 * A whole markdown file (TASTE.md, CHANGELOG.md) as a site page: `##` and
 * `###` become kit Sections (so the heading levels follow the page's one h1),
 * and their bodies are paragraphs, nested lists, tables and code. Nothing is
 * set as HTML.
 */
interface Item { text: string; children: Item[] }
export type DocBlock =
  | { kind: 'p'; text: string }
  | { kind: 'list'; ordered: boolean; items: Item[] }
  | { kind: 'table'; head: string[]; rows: string[][] }
  | { kind: 'code'; code: string };
export interface DocSection { level: 2 | 3; title: string; body: DocBlock[]; children: DocSection[] }
export interface Doc { title: string; intro: DocBlock[]; sections: DocSection[] }

const cells = (line: string) => line.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, '|'));

export function parseBlocks(lines: string[]): DocBlock[] {
  const out: DocBlock[] = [];
  let para: string[] = [];
  let list: { ordered: boolean; items: Item[]; stack: { indent: number; item: Item }[] } | null = null;
  const flush = () => {
    if (para.length) out.push({ kind: 'p', text: para.join(' ') });
    para = [];
    if (list) out.push({ kind: 'list', ordered: list.ordered, items: list.items });
    list = null;
  };
  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    if (/^\s*```/.test(raw)) {
      flush();
      const code: string[] = [];
      while (++i < lines.length && !/^\s*```/.test(lines[i])) code.push(lines[i]);
      out.push({ kind: 'code', code: code.join('\n') });
      continue;
    }
    if (/^\s*\|/.test(raw)) {
      flush();
      const rows: string[][] = [];
      for (; i < lines.length && /^\s*\|/.test(lines[i]); i++) rows.push(cells(lines[i]));
      i--;
      const [head, ...rest] = rows;
      out.push({ kind: 'table', head, rows: rest.filter((r) => !r.every((c) => /^:?-{2,}:?$/.test(c))) });
      continue;
    }
    if (!raw.trim() || /^-{3,}$/.test(raw.trim())) { flush(); continue; }
    const li = /^(\s*)([-*]|\d+\.)\s+(.*)$/.exec(raw);
    if (li) {
      if (para.length) { out.push({ kind: 'p', text: para.join(' ') }); para = []; }
      const indent = li[1].length;
      const item: Item = { text: li[3], children: [] };
      if (!list) list = { ordered: /\d/.test(li[2]), items: [], stack: [] };
      while (list.stack.length && list.stack[list.stack.length - 1].indent >= indent) list.stack.pop();
      const parent = list.stack[list.stack.length - 1];
      (parent ? parent.item.children : list.items).push(item);
      list.stack.push({ indent, item });
      continue;
    }
    if (list && /^\s+\S/.test(raw)) {
      // A wrapped line of the current list item.
      const cur = list.stack[list.stack.length - 1];
      if (cur) { cur.item.text += ` ${raw.trim()}`; continue; }
    }
    if (list) { out.push({ kind: 'list', ordered: list.ordered, items: list.items }); list = null; }
    para.push(raw.trim());
  }
  flush();
  return out;
}

export function parseDoc(md: string): Doc {
  const lines = md.replace(/\r\n/g, '\n').split('\n');
  let title = '';
  const intro: string[] = [];
  const sections: DocSection[] = [];
  let cur: { s: DocSection; lines: string[] } | null = null;
  const all: { s: DocSection; lines: string[] }[] = [];
  let fenced = false;
  for (const line of lines) {
    if (/^\s*```/.test(line)) fenced = !fenced;
    const h = fenced ? null : /^(#{1,3}) (.+)$/.exec(line);
    if (h && h[1].length === 1 && !title) { title = h[2].trim(); continue; }
    if (h && h[1].length >= 2) {
      const s: DocSection = { level: h[1].length as 2 | 3, title: h[2].trim(), body: [], children: [] };
      if (s.level === 2 || !sections.length) sections.push(s);
      else sections[sections.length - 1].children.push(s);
      cur = { s, lines: [] };
      all.push(cur);
      continue;
    }
    (cur ? cur.lines : intro).push(line);
  }
  for (const a of all) a.s.body = parseBlocks(a.lines);
  return { title, intro: parseBlocks(intro), sections };
}

/** A rule's Wrong and Right lines, drawn as the do and don't panels Primer and Geist use. */
const VERDICT = /^\*\*(Wrong|Right):\*\*\s*/;
// N4: two quiet panels on the page's own plane. The verdict is the label's
// mark and colour (and a light tint on Wrong), not a green fill: a full
// green box is decoration (T-02), and a code chip inside a fill nests boxes.
const PANEL = {
  Wrong: { box: 'border-danger-border bg-danger-bg', label: 'text-danger', mark: '✕' },
  Right: { box: 'border-edge bg-panel', label: 'text-success', mark: '✓' },
} as const;

function Verdict({ kind, text }: { kind: 'Wrong' | 'Right'; text: string }) {
  const p = PANEL[kind];
  return (
    <div className={`rounded-md border px-3 py-2 ${p.box}`} data-verdict={kind.toLowerCase()}>
      <p className={`mb-0.5 text-small font-medium ${p.label}`}><span aria-hidden>{p.mark} </span>{kind}</p>
      <div className="text-sm text-ink">{inline(text)}</div>
    </div>
  );
}

function List({ items, ordered }: { items: Item[]; ordered: boolean }) {
  const verdicts = items.filter((it) => VERDICT.test(it.text));
  if (!ordered && verdicts.length) {
    const rest = items.filter((it) => !VERDICT.test(it.text));
    const first = items.findIndex((it) => VERDICT.test(it.text));
    const before = rest.filter((it) => items.indexOf(it) < first);
    const after = rest.filter((it) => items.indexOf(it) > first);
    return (
      <div className="space-y-3">
        {before.length > 0 && <List items={before} ordered={false} />}
        <div className="grid grid-cols-2 gap-3" data-verdicts>
          {verdicts.map((it, j) => {
            const kind = VERDICT.exec(it.text)![1] as 'Wrong' | 'Right';
            return <Verdict key={j} kind={kind} text={it.text.replace(VERDICT, '')} />;
          })}
        </div>
        {after.length > 0 && <List items={after} ordered={false} />}
      </div>
    );
  }
  const Tag = ordered ? 'ol' : 'ul';
  return (
    <Tag className={`${ordered ? 'list-decimal' : 'list-disc'} space-y-1 pl-5`}>
      {items.map((it, j) => (
        <li key={j}>
          {inline(it.text)}
          {it.children.length > 0 && <div className="mt-1"><List items={it.children} ordered={false} /></div>}
        </li>
      ))}
    </Tag>
  );
}

type Row = Record<string, string> & { id: string };

function Table({ head, rows }: { head: string[]; rows: string[][] }) {
  const columns: Column<Row>[] = head.map((h, c) => ({ key: `c${c}`, header: h, render: (r: Row) => <>{inline(r[`c${c}`] ?? '')}</> }));
  const data: Row[] = rows.map((r, i) => ({ id: String(i), ...Object.fromEntries(r.map((v, c) => [`c${c}`, v])) }));
  return <DataTable columns={columns} rows={data} rowKey={(r) => r.id} boxed />;
}

export function Blocks({ blocks }: { blocks: DocBlock[] }) {
  return (
    <div className="space-y-3 text-sm leading-relaxed text-ink" data-md-doc>
      {blocks.map((b, i) => (
        <Fragment key={i}>
          {b.kind === 'p' && <p className="max-w-3xl">{inline(b.text)}</p>}
          {b.kind === 'list' && <div className="max-w-3xl"><List items={b.items} ordered={b.ordered} /></div>}
          {b.kind === 'table' && <Table head={b.head} rows={b.rows} />}
          {b.kind === 'code' && <CodeBlock code={b.code} label="code" />}
        </Fragment>
      ))}
    </div>
  );
}

/** A section id: a rule's own id (`T-07`), else the title in kebab case. */
export const sectionId = (title: string) => /^T-\d{2}\b/.exec(title)?.[0] ?? title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** The sections; the one `anchor` names (a deep link, `#/taste/T-35`) is marked so the eye lands on it. */
export function DocSections({ sections, anchor }: { sections: DocSection[]; anchor?: string }): ReactNode {
  return sections.map((s) => {
    const id = sectionId(s.title);
    const here = !!anchor && id === anchor;
    const section = (
      <Section key={s.title} id={id} title={/`/.test(s.title) ? <>{inline(s.title)}</> : s.title} weight={s.level === 2 ? 'page-section' : 'group'}>
        <div className="space-y-6">
          {s.body.length > 0 && <Blocks blocks={s.body} />}
          {s.children.length > 0 && <DocSections sections={s.children} anchor={anchor} />}
        </div>
      </Section>
    );
    // The fill spreads into the gutter, so the rule's text does not move.
    return here ? <div key={s.title} className="-mx-4 rounded-lg bg-sunken px-4" data-anchored={id}>{section}</div> : section;
  });
}

/** Every rule (`### T-xx …`) in id order, for the contents at the top of the taste page. */
export function ruleIndex(doc: Doc): { id: string; title: string }[] {
  const out: { id: string; title: string }[] = [];
  const walk = (list: DocSection[]) => list.forEach((s) => {
    const m = /^(T-\d{2})\s+(.+)$/.exec(s.title);
    if (m) out.push({ id: m[1], title: m[2] });
    walk(s.children);
  });
  walk(doc.sections);
  return out.sort((a, b) => a.id.localeCompare(b.id));
}
