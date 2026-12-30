/**
 * The recognisers in the engine: a plugin that finds what each recogniser matches in the text blocks and draws a
 * dotted underline over it (a decoration: the document never changes). Only the blocks a change touched are
 * read again; a find keeps its id while its words stay (mapped through every change, a remote one included).
 * Never inside code (a code block or inline code); words in a link, and date mentions, are found as chips.
 * Overlaps go to the recogniser listed first. "Ignore" is remembered for that span until its words change.
 */
import type { Node as PMNode } from 'prosemirror-model';
import { Plugin, PluginKey, type EditorState, type Transaction } from 'prosemirror-state';
import { Decoration, DecorationSet } from 'prosemirror-view';

/** A recogniser as the engine runs it (the shell binds its context). */
export interface EngineRecognizer {
  id: string;
  scan(text: string): { from: number; to: number; value: string }[];
  /** What a screen reader hears for a find ("date, Friday 7 November, has actions"). */
  speak(value: string, text: string): string;
  /** A mention kind whose chips are this recogniser's finds. */
  chipKind?: string;
}

/** A find, in document positions. */
export interface RichEntity { id: string; kind: string; value: string; text: string; from: number; to: number; chip: boolean }

interface Ignored { from: number; to: number; kind: string; text: string }
interface RState { entities: RichEntity[]; ignored: Ignored[]; deco: DecorationSet; seq: number }

export const recognizeKey = new PluginKey<RState>('strata-recognize');
/** Meta: `{ ignore: id }` or `{ rescan: true }` (the recognisers changed). */
const META = 'strata-recognize';

const BLANK = '\u0000';

/** A text block's plain words and where each character is; code and link words blanked (links read apart). */
function blockText(block: PMNode, start: number) {
  let text = '';
  const at: number[] = [];
  const links: { text: string; at: number[] }[] = [];
  const mentions: { pos: number; node: PMNode }[] = [];
  let run: { text: string; at: number[] } | null = null;
  block.forEach((c, off) => {
    const pos = start + off;
    const link = c.marks.find((m) => m.type.name === 'link');
    const code = c.marks.some((m) => m.type.name === 'code');
    if (c.isText && link && !code) {
      if (!run) { run = { text: '', at: [] }; links.push(run); }
      for (let i = 0; i < c.text!.length; i++) run.at.push(pos + i);
      run.text += c.text;
    } else run = null;
    if (c.isText) {
      for (let i = 0; i < c.text!.length; i++) at.push(pos + i);
      text += code || link ? BLANK.repeat(c.text!.length) : c.text;
    } else {
      if (c.type.name === 'mention') mentions.push({ pos, node: c });
      at.push(pos);
      text += BLANK;
    }
  });
  return { text, at, links, mentions };
}

function scanBlock(block: PMNode, start: number, recs: EngineRecognizer[]): Omit<RichEntity, 'id'>[] {
  if (block.type.spec.code) return [];
  const { text, at, links, mentions } = blockText(block, start);
  const out: Omit<RichEntity, 'id'>[] = [];
  const taken: [number, number][] = [];
  const free = (a: number, b: number) => taken.every(([x, y]) => b <= x || a >= y);
  for (const r of recs) {
    for (const m of r.scan(text)) {
      if (text.slice(m.from, m.to).includes(BLANK) || !free(m.from, m.to)) continue;
      taken.push([m.from, m.to]);
      out.push({ kind: r.id, value: m.value, text: text.slice(m.from, m.to), from: at[m.from], to: at[m.to - 1] + 1, chip: false });
    }
    for (const l of links) {
      for (const m of r.scan(l.text)) out.push({ kind: r.id, value: m.value, text: l.text.slice(m.from, m.to), from: l.at[m.from], to: l.at[m.to - 1] + 1, chip: true });
    }
    if (r.chipKind) {
      for (const { pos, node } of mentions) {
        if (node.attrs.kind === r.chipKind) out.push({ kind: r.id, value: String(node.attrs.id), text: String(node.attrs.label || node.attrs.id), from: pos, to: pos + 1, chip: true });
      }
    }
  }
  return out.sort((a, b) => a.from - b.from);
}

/** The ranges of the new document a transaction changed. */
function changedRanges(tr: Transaction): [number, number][] {
  const out: [number, number][] = [];
  tr.mapping.maps.forEach((map, i) => {
    map.forEach((_os, _oe, ns, ne) => {
      let a = ns;
      let b = ne;
      for (let j = i + 1; j < tr.mapping.maps.length; j++) { a = tr.mapping.maps[j].map(a, -1); b = tr.mapping.maps[j].map(b, 1); }
      out.push([a, b]);
    });
  });
  return out;
}

export function recognizePlugin(get: () => { recognizers: EngineRecognizer[]; on: boolean }) {
  let seq = 0;
  const nextId = (kind: string) => `${kind}-${(++seq).toString(36)}`;
  const speakOf = (e: RichEntity) => get().recognizers.find((r) => r.id === e.kind)?.speak(e.value, e.text) ?? e.text;

  function draw(doc: PMNode, entities: RichEntity[]) {
    return DecorationSet.create(doc, entities.filter((e) => !e.chip).map((e) => Decoration.inline(e.from, e.to, {
      class: 'strata-md-entity',
      'data-entity': e.id,
      'data-kind': e.kind,
      'aria-description': speakOf(e),
    }, { entity: e.id })));
  }

  /** Reads `blocks` (start, node) again, reusing the ids of the finds still there. */
  function rescan(old: RichEntity[], ignored: Ignored[], blocks: { start: number; node: PMNode }[]) {
    const recs = get().recognizers;
    const inBlock = (e: RichEntity) => blocks.some((b) => e.from >= b.start && e.to <= b.start + b.node.content.size);
    const kept = old.filter((e) => !inBlock(e));
    const prior = old.filter(inBlock);
    const used = new Set<string>();
    const fresh: RichEntity[] = [];
    for (const b of blocks) {
      for (const f of scanBlock(b.node, b.start, recs)) {
        if (!f.chip && ignored.some((g) => g.kind === f.kind && g.from === f.from && g.to === f.to && g.text === f.text)) continue;
        const same = prior.find((p) => !used.has(p.id) && p.kind === f.kind && p.chip === f.chip && p.from < f.to && f.from < p.to);
        const id = same ? same.id : nextId(f.kind);
        used.add(id);
        fresh.push({ ...f, id });
      }
    }
    return [...kept, ...fresh].sort((a, b) => a.from - b.from);
  }

  const allBlocks = (doc: PMNode) => {
    const out: { start: number; node: PMNode }[] = [];
    doc.descendants((n, p) => { if (n.isTextblock) { out.push({ start: p + 1, node: n }); return false; } return true; });
    return out;
  };

  return new Plugin<RState>({
    key: recognizeKey,
    state: {
      init: (_c, st: EditorState) => {
        if (!get().on) return { entities: [], ignored: [], deco: DecorationSet.empty, seq };
        const entities = rescan([], [], allBlocks(st.doc));
        return { entities, ignored: [], deco: draw(st.doc, entities), seq };
      },
      apply(tr, prev, _old, st) {
        const meta = tr.getMeta(META) as { ignore?: string; rescan?: boolean } | undefined;
        if (!get().on) return prev.entities.length ? { entities: [], ignored: prev.ignored, deco: DecorationSet.empty, seq } : prev;
        if (meta?.rescan) {
          const entities = rescan([], prev.ignored, allBlocks(st.doc));
          return { entities, ignored: prev.ignored, deco: draw(st.doc, entities), seq };
        }
        let { entities, ignored } = prev;
        if (meta?.ignore) {
          const e = entities.find((x) => x.id === meta.ignore);
          if (!e) return prev;
          ignored = [...ignored, { from: e.from, to: e.to, kind: e.kind, text: e.text }];
          entities = entities.filter((x) => x.id !== e.id);
          return { entities, ignored, deco: draw(st.doc, entities), seq };
        }
        if (!tr.docChanged) return prev;
        const map = (a: number, b: number) => [tr.mapping.map(a, 1), tr.mapping.map(b, -1)] as const;
        entities = entities.flatMap((e) => { const [f, t] = map(e.from, e.to); return t > f ? [{ ...e, from: f, to: t }] : []; });
        // An ignored span is forgotten when its words change.
        ignored = ignored.flatMap((g) => { const [f, t] = map(g.from, g.to); return t > f && st.doc.textBetween(f, t) === g.text ? [{ ...g, from: f, to: t }] : []; });
        const blocks: { start: number; node: PMNode }[] = [];
        for (const [a, b] of changedRanges(tr)) {
          st.doc.nodesBetween(Math.max(0, a), Math.min(st.doc.content.size, b), (n, p) => {
            if (n.isTextblock) { if (!blocks.some((x) => x.start === p + 1)) blocks.push({ start: p + 1, node: n }); return false; }
            return true;
          });
        }
        if (blocks.length) entities = rescan(entities, ignored, blocks);
        return { entities, ignored, deco: draw(st.doc, entities), seq };
      },
    },
    props: {
      decorations: (st) => recognizeKey.getState(st)?.deco ?? null,
    },
  });
}

/** The finds in a state (document positions). */
export const entitiesOf = (st: EditorState): RichEntity[] => recognizeKey.getState(st)?.entities ?? [];
/** The find the caret (or a position) is in, if any (not a chip). */
export function entityAt(st: EditorState, pos: number): RichEntity | null {
  return entitiesOf(st).find((e) => !e.chip && pos >= e.from && pos <= e.to) ?? null;
}
/** A transaction that ignores a find. */
export const ignoreMeta = (tr: Transaction, id: string) => tr.setMeta(META, { ignore: id });
/** A transaction that reads everything again (the recognisers changed). */
export const rescanMeta = (tr: Transaction) => tr.setMeta(META, { rescan: true });
