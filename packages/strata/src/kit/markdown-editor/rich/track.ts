/**
 * Places held in the text while something outside the editor works: a
 * dictation's anchor (where it started, kept while the person goes on typing
 * and the others edit), the span it inserted (for As said, Clean up and
 * Undo), and a placeholder drawn at a place ("Listening…").
 *
 * Every place maps through every change, the person's own and, editing with
 * others, the others' (the binding's change is narrowed to the smallest
 * replace first, `EngineCollab.narrow`), as comment highlights do. A caret
 * place keeps to the left of what is typed at it, so typing on after starting
 * a dictation leaves the dictated words where it started. A range keeps its
 * edges inside: typing at either edge stays outside. A range whose words are
 * all deleted folds to the point where they were; a place in a deleted block
 * maps to the nearest point that is left. Nothing is ever dropped.
 *
 * A placeholder is a widget decoration: it is never document text, so it is
 * never saved, never in the value and never sent to the others.
 */
import { Plugin, PluginKey, type EditorState, type Transaction } from 'prosemirror-state';
import { Decoration, DecorationSet } from 'prosemirror-view';

export interface TrackedRange { from: number; to: number }
/**
 * A placeholder that is words being dictated (streaming): `text` settled
 * (ink), `provisional` still being heard (quiet, dotted), and `hint` when
 * there are no words yet ("Listening…"). Never document text.
 */
export interface LiveLabel { text?: string; provisional?: string; hint?: string }
export type TrackLabel = string | LiveLabel;
interface Tracked extends TrackedRange { kind: 'point' | 'range' }
interface TrackState { places: Map<string, Tracked>; labels: Map<string, TrackLabel>; deco: DecorationSet }

export const trackKey = new PluginKey<TrackState>('strata-track');
const SET = 'strata-track-set';

type Change =
  | { op: 'add'; id: string; from: number; to: number; kind: 'point' | 'range' }
  | { op: 'drop'; id: string }
  | { op: 'label'; id: string; label: TrackLabel | null };

function draw(doc: EditorState['doc'], places: Map<string, Tracked>, labels: Map<string, TrackLabel>): DecorationSet {
  const out: Decoration[] = [];
  // A held range (words just dictated, while their chip is up) is tinted, so it is plain what As said, Clean up
  // and Undo will change.
  for (const [id, p] of places) {
    if (p.kind !== 'range' || p.to <= p.from) continue;
    // The joining space before the words is not theirs to show: the tint starts at the first word.
    const to = Math.min(p.to, doc.content.size);
    let from = p.from;
    while (from < to && /^\s$/.test(doc.textBetween(from, from + 1, '\n', '\n'))) from += 1;
    if (from >= to) continue;
    out.push(Decoration.inline(from, to, { class: 'strata-md-rich-inserted', 'data-track': id }));
  }
  for (const [id, label] of labels) {
    const p = places.get(id);
    if (!p) continue;
    const at = Math.max(0, Math.min(p.from, doc.content.size));
    out.push(Decoration.widget(at, () => {
      const el = document.createElement('span');
      el.className = 'strata-md-rich-placeholder';
      el.setAttribute('data-track', id);
      el.setAttribute('aria-hidden', 'true');
      el.contentEditable = 'false';
      if (typeof label === 'string') el.textContent = label;
      else {
        // Live words: settled in ink, the rest quiet; the hint only while there are none.
        el.classList.add('strata-md-rich-live');
        const part = (cls: string, t: string) => { const s = document.createElement('span'); s.className = cls; s.textContent = t; el.appendChild(s); };
        const text = (label.text ?? '').trim();
        const prov = (label.provisional ?? '').trim();
        if (text) part('strata-md-rich-live__text', text);
        if (prov) part('strata-md-rich-live__provisional', text ? ` ${prov}` : prov);
        if (label.hint) part('strata-md-rich-live__hint', text || prov ? ` ${label.hint}` : label.hint);
      }
      return el;
    }, { side: -1, key: `${id}:${typeof label === 'string' ? label : JSON.stringify(label)}`, ignoreSelection: true }));
  }
  return DecorationSet.create(doc, out);
}

function mapPlace(p: Tracked, tr: Transaction): Tracked {
  if (p.kind === 'point') {
    const at = tr.mapping.map(p.from, -1);
    return { kind: 'point', from: at, to: at };
  }
  const from = tr.mapping.map(p.from, 1);
  const to = tr.mapping.map(p.to, -1);
  // Every word deleted: the point where they were.
  return to > from ? { kind: 'range', from, to } : { kind: 'range', from: Math.min(from, to), to: Math.min(from, to) };
}

export function trackPlugin(): Plugin<TrackState> {
  return new Plugin<TrackState>({
    key: trackKey,
    state: {
      init: (_c, state) => ({ places: new Map(), labels: new Map(), deco: DecorationSet.create(state.doc, []) }),
      apply(tr, prev, _old, state) {
        const changes = tr.getMeta(SET) as Change[] | undefined;
        if (!tr.docChanged && !changes) return prev;
        let places = prev.places;
        let labels = prev.labels;
        if (tr.docChanged && places.size) {
          places = new Map();
          for (const [id, p] of prev.places) places.set(id, mapPlace(p, tr));
        }
        if (changes) {
          if (places === prev.places) places = new Map(places);
          labels = new Map(labels);
          for (const c of changes) {
            if (c.op === 'add') places.set(c.id, { kind: c.kind, from: c.from, to: c.to });
            else if (c.op === 'drop') { places.delete(c.id); labels.delete(c.id); }
            else if (c.label == null) labels.delete(c.id);
            else labels.set(c.id, c.label);
          }
        }
        const deco = labels.size || places.size ? draw(state.doc, places, labels) : prev.labels.size || prev.places.size ? DecorationSet.empty : prev.deco;
        return { places, labels, deco };
      },
    },
    props: { decorations: (state) => trackKey.getState(state)?.deco ?? null },
  });
}

/** Where a tracked place is now, or null when it is unknown (never added, or dropped). */
export function trackedRange(state: EditorState, id: string): TrackedRange | null {
  const p = trackKey.getState(state)?.places.get(id);
  return p ? { from: p.from, to: p.to } : null;
}

/** The ids held now (tests, and the shell's clean-up). */
export const trackedIds = (state: EditorState): string[] => [...(trackKey.getState(state)?.places.keys() ?? [])];

const changesOf = (tr: Transaction): Change[] => {
  const prev = tr.getMeta(SET) as Change[] | undefined;
  if (prev) return prev;
  const list: Change[] = [];
  tr.setMeta(SET, list);
  return list;
};

/** Holds a place (`point`: a caret; `range`: a selection or an inserted span). A transaction that only tracks is kept out of the history by the caller. */
export function addTracked(tr: Transaction, id: string, from: number, to: number, kind: 'point' | 'range'): Transaction {
  changesOf(tr).push({ op: 'add', id, from, to, kind });
  return tr;
}
export function dropTracked(tr: Transaction, id: string): Transaction {
  changesOf(tr).push({ op: 'drop', id });
  return tr;
}
/** Draws (or with null, takes away) the placeholder at a held place. */
export function labelTracked(tr: Transaction, id: string, label: TrackLabel | null): Transaction {
  changesOf(tr).push({ op: 'label', id, label });
  return tr;
}
