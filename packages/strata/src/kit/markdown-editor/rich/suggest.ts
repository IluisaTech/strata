/**
 * The "@" and "/" pickers' trigger: which one is open, over which range, with
 * what typed after it. It opens only as the trigger is typed (never when the
 * caret walks into an old "@word"), at the start of a line or after a space
 * (`@` also after "("), never inside a word or in code, and closes when the
 * caret leaves the range, the query stops matching, or Escape dismisses it.
 */
import { Plugin, PluginKey, type EditorState, type Transaction } from 'prosemirror-state';

export type SuggestTrigger = '@' | '/';
export interface SuggestState { trigger: SuggestTrigger; from: number; to: number; query: string }

export const suggestKey = new PluginKey<SuggestState | null>('strata-suggest');
const DISMISS = 'strata-suggest-dismiss';

/** What may follow the trigger: a name (with one space, "Ada K"), or a command ("heading 2"). */
const QUERY: Record<SuggestTrigger, RegExp> = {
  '@': /^@([\p{L}\p{N}._'-]{0,40}(?: [\p{L}\p{N}._'-]{0,40})?)$/u,
  '/': /^\/([\p{L}\p{N}]{0,20}(?: [\p{L}\p{N}]{0,20})?)$/u,
};
const BEFORE: Record<SuggestTrigger, RegExp> = { '@': /[\s(]/, '/': /\s/ };

/** Text of the caret's block from `from` to the caret (a leaf counts one character). */
function typed(state: EditorState, from: number): string | null {
  const { $from } = state.selection;
  if (from < $from.start() || from > $from.pos) return null;
  return state.doc.textBetween(from, $from.pos, '\n', '￼');
}

/** Whether the transaction typed `trigger` at the caret, where a picker may open. */
function opened(tr: Transaction, old: EditorState, state: EditorState, triggers: readonly SuggestTrigger[]): SuggestState | null {
  if (!tr.docChanged || !state.selection.empty || tr.steps.length !== 1) return null;
  const { $from } = state.selection;
  if ($from.parent.type.spec.code || !$from.parent.isTextblock) return null;
  if ($from.pos !== tr.mapping.map(old.selection.to)) return null;
  const at = $from.pos - 1;
  if (at < $from.start()) return null;
  const ch = state.doc.textBetween(at, $from.pos, '\n', '￼') as SuggestTrigger;
  if (!triggers.includes(ch)) return null;
  const before = at > $from.start() ? state.doc.textBetween(at - 1, at, '\n', '￼') : '';
  if (before && !BEFORE[ch].test(before)) return null;
  return { trigger: ch, from: at, to: $from.pos, query: '' };
}

/** The plugin. `triggers` says which pickers this editor has (no "@" without a directory). */
export function suggestPlugin(triggers: () => readonly SuggestTrigger[], onKey: (key: string, s: SuggestState) => boolean): Plugin<SuggestState | null> {
  return new Plugin<SuggestState | null>({
    key: suggestKey,
    state: {
      init: () => null,
      apply(tr, prev, old, state) {
        if (tr.getMeta(DISMISS)) return null;
        if (prev) {
          const from = tr.mapping.map(prev.from, -1);
          const text = state.selection.empty ? typed(state, from) : null;
          const m = text != null ? QUERY[prev.trigger].exec(text) : null;
          if (!m || text![0] !== prev.trigger) return null;
          return { trigger: prev.trigger, from, to: state.selection.from, query: m[1] };
        }
        return opened(tr, old, state, triggers());
      },
    },
    props: {
      handleKeyDown(view, e) {
        const s = suggestKey.getState(view.state);
        if (!s || e.isComposing) return false;
        if (!['ArrowDown', 'ArrowUp', 'Enter', 'Tab', 'Escape', 'PageDown', 'PageUp'].includes(e.key) || e.altKey || e.metaKey || e.ctrlKey) return false;
        if (e.key === 'Escape') { view.dispatch(view.state.tr.setMeta(DISMISS, true)); onKey('Escape', s); return true; }
        return onKey(e.key, s);
      },
    },
  });
}

/** Closes the picker (a pick, a click away). */
export const dismissSuggest = (tr: Transaction) => tr.setMeta(DISMISS, true);
