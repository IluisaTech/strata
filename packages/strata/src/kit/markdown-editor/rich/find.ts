/**
 * Find and replace: every match of the query drawn in the text, the current
 * one marked, matched against the words as read (`textModel`).
 */
import { Plugin, PluginKey, type EditorState, type Transaction } from 'prosemirror-state';
import { Decoration, DecorationSet } from 'prosemirror-view';
import { textModel } from './anchor';

export interface FindMatch { from: number; to: number }
interface FindState { query: string; matchCase: boolean; matches: FindMatch[]; current: number; deco: DecorationSet }

export const findKey = new PluginKey<FindState>('strata-find');
const SET = 'strata-find-set';

export function matchesIn(doc: EditorState['doc'], query: string, matchCase: boolean): FindMatch[] {
  if (!query) return [];
  const m = textModel(doc);
  const hay = matchCase ? m.text : m.text.toLowerCase();
  const needle = matchCase ? query : query.toLowerCase();
  const out: FindMatch[] = [];
  for (let i = hay.indexOf(needle); i >= 0 && out.length < 10000; i = hay.indexOf(needle, i + needle.length)) {
    out.push({ from: m.posAt(i), to: m.endAt(i + needle.length) });
  }
  return out;
}

function draw(doc: EditorState['doc'], matches: FindMatch[], current: number) {
  return DecorationSet.create(doc, matches.map((r, i) => Decoration.inline(r.from, r.to, { class: 'strata-md-rich-match', ...(i === current ? { 'data-current': '' } : {}) })));
}

export function findPlugin(): Plugin<FindState> {
  return new Plugin<FindState>({
    key: findKey,
    state: {
      init: (_c, s) => ({ query: '', matchCase: false, matches: [], current: -1, deco: DecorationSet.create(s.doc, []) }),
      apply(tr, prev, _old, state) {
        const set = tr.getMeta(SET) as Partial<Pick<FindState, 'query' | 'matchCase' | 'current'>> | undefined;
        if (!set && !tr.docChanged) return prev;
        const query = set?.query ?? prev.query;
        const matchCase = set?.matchCase ?? prev.matchCase;
        const matches = query ? matchesIn(state.doc, query, matchCase) : [];
        let current = set?.current ?? prev.current;
        if (!matches.length) current = -1;
        else if (current < 0 || current >= matches.length) current = 0;
        return { query, matchCase, matches, current, deco: draw(state.doc, matches, current) };
      },
    },
    props: { decorations: (s) => findKey.getState(s)?.deco ?? null },
  });
}

export const setFind = (tr: Transaction, v: Partial<{ query: string; matchCase: boolean; current: number }>) => tr.setMeta(SET, v).setMeta('addToHistory', false);
