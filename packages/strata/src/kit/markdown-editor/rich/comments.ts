/**
 * Comment highlights in the text, mapped through every edit: typing inside a
 * commented run stays inside it, typing at its edges stays outside it (Google
 * Docs), and a run whose words are all deleted is gone (the thread is then
 * "Unanchored"). A draft (a comment being written) is drawn the same way.
 */
import { Plugin, PluginKey, type EditorState, type Transaction } from 'prosemirror-state';
import { Decoration, DecorationSet } from 'prosemirror-view';

export interface CommentRange { id: string; from: number; to: number }
interface CommentsState { ranges: CommentRange[]; active: string | null; hover: string | null; deco: DecorationSet }

export const commentsKey = new PluginKey<CommentsState>('strata-comments');
const SET = 'strata-comments-set';

function draw(state: { doc: EditorState['doc'] }, ranges: CommentRange[], active: string | null, hover: string | null): DecorationSet {
  return DecorationSet.create(state.doc, ranges.map((r) => Decoration.inline(r.from, r.to, {
    class: 'strata-md-rich-comment',
    'data-thread': r.id,
    ...(r.id === active ? { 'data-active': '' } : {}),
    // Its card is pointed at (hovered or focused in the rail).
    ...(r.id === hover ? { 'data-hover': '' } : {}),
  })));
}

export function commentsPlugin(): Plugin<CommentsState> {
  return new Plugin<CommentsState>({
    key: commentsKey,
    state: {
      init: (_c, state) => ({ ranges: [], active: null, hover: null, deco: DecorationSet.create(state.doc, []) }),
      apply(tr, prev, _old, state) {
        const set = tr.getMeta(SET) as Partial<Pick<CommentsState, 'ranges' | 'active' | 'hover'>> | undefined;
        let ranges = prev.ranges;
        if (tr.docChanged) {
          ranges = ranges
            .map((r) => ({ id: r.id, from: tr.mapping.map(r.from, 1), to: tr.mapping.map(r.to, -1) }))
            .filter((r) => r.to > r.from);
        }
        if (set?.ranges) ranges = set.ranges;
        const active = set && 'active' in set ? set.active ?? null : prev.active;
        const hover = set && 'hover' in set ? set.hover ?? null : prev.hover;
        if (ranges === prev.ranges && active === prev.active && hover === prev.hover) return prev;
        return { ranges, active, hover, deco: draw(state, ranges, active, hover) };
      },
    },
    props: { decorations: (state) => commentsKey.getState(state)?.deco ?? null },
  });
}

export const commentRanges = (state: EditorState): CommentRange[] => commentsKey.getState(state)?.ranges ?? [];
export const setCommentRanges = (tr: Transaction, ranges: CommentRange[]) => tr.setMeta(SET, { ranges }).setMeta('addToHistory', false);
export const setActiveComment = (tr: Transaction, active: string | null) => tr.setMeta(SET, { active });
export const setHoverComment = (tr: Transaction, hover: string | null) => tr.setMeta(SET, { hover }).setMeta('addToHistory', false);
