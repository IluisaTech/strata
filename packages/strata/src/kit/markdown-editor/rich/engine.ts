/**
 * The rich editor's engine: ProseMirror over the Markdown document, loaded
 * on first use as a chunk of its own (only `MarkdownEditor` reaches it,
 * through `import()`).
 *
 * The value is Markdown. An unedited document is never rewritten: until the
 * first change `value()` is the exact string it was given, mounting never
 * calls `onChange`, and an edit rewrites only the blocks it touched
 * (`writeMarkdown`). Line breaks go back out as the document had them (CRLF
 * stays CRLF).
 */
import { markEscapeFree } from './escape';
import { baseKeymap, chainCommands, exitCode, lift, setBlockType, splitBlock, toggleMark, wrapIn } from 'prosemirror-commands';
import { dropCursor } from 'prosemirror-dropcursor';
import { GapCursor, gapCursor } from 'prosemirror-gapcursor';
import { history, redo, redoDepth, undo, undoDepth } from 'prosemirror-history';
import { InputRule, inputRules, textblockTypeInputRule, undoInputRule, wrappingInputRule } from 'prosemirror-inputrules';
import { keymap } from 'prosemirror-keymap';
import { DOMSerializer, Fragment, Slice, type Mark, type MarkType, type Node as PMNode, type NodeType } from 'prosemirror-model';
import { liftListItem, sinkListItem, splitListItem, wrapInList } from 'prosemirror-schema-list';
import { EditorState, NodeSelection, Plugin, Selection, TextSelection, type Command, type Transaction } from 'prosemirror-state';
import {
  addColumnAfter, addColumnBefore, addRowAfter, addRowBefore, deleteColumn, deleteRow, deleteTable, goToNextCell, isInTable, TableMap, tableEditing,
} from 'prosemirror-tables';
import { Decoration, DecorationSet, EditorView, type NodeView } from 'prosemirror-view';
import { ariaShortcut, isApple, lineBreaks } from '../format';
import { mentionOf, pictureSizeOf, safeHref } from '../../markdownSafe';
import { looksLikeMarkdown, parseFragment, parseMarkdown, writeMarkdown, type Parsed } from './markdown';
import { OBJECT, makeAnchor, resolveAnchor, textModel, type CommentAnchor } from './anchor';
import { entitiesOf, entityAt, ignoreMeta, recognizePlugin, rescanMeta, type EngineRecognizer, type RichEntity } from './recognize';

import { RICH_ENGINE } from '../richHandle';
export type { EngineRecognizer, RichEntity } from './recognize';
import { commentRanges, commentsKey, commentsPlugin, setActiveComment, setCommentRanges, setHoverComment, type CommentRange } from './comments';
import { findKey, findPlugin, setFind } from './find';
import { addTracked, dropTracked, labelTracked, trackPlugin, trackedRange, type TrackLabel } from './track';
import { cleanPastedHtml, pastedUrl } from './paste';
import { schema } from './schema';
import { assignBlockIds, blockIdsPlugin, carryBlockIds } from '../../markdown-core/blockIds';
import { dismissSuggest, suggestKey, suggestPlugin, type SuggestState, type SuggestTrigger } from './suggest';

export type { CommentAnchor } from './anchor';
export type { SuggestState, SuggestTrigger } from './suggest';

const N = schema.nodes;
const M = schema.marks;

/** The paragraph styles of the toolbar's first menu. */
export type RichStyle = 'paragraph' | 'heading1' | 'heading2' | 'heading3' | 'heading4' | 'heading5' | 'heading6' | 'quote' | 'code';
export type RichList = 'bullet' | 'ordered' | 'task';
export type RichCommand =
  | 'bold' | 'italic' | 'strike' | 'code'
  | RichStyle | 'codeblock'
  | RichList | 'indent' | 'outdent' | 'toggle-check'
  | 'table' | 'divider' | 'undo' | 'redo'
  | 'row-above' | 'row-below' | 'column-left' | 'column-right' | 'delete-row' | 'delete-column' | 'delete-table';

export interface RichLink { from: number; to: number; href: string; text: string }
export interface RichPicture { pos: number; src: string; alt: string; title: string | null; status: 'uploading' | 'failed' | 'describe' | null }

/** What the toolbar and the cards draw from. */
export interface RichState {
  focused: boolean;
  marks: { bold: boolean; italic: boolean; strike: boolean; code: boolean };
  style: RichStyle;
  list: RichList | null;
  can: Record<'indent' | 'outdent' | 'undo' | 'redo' | 'marks' | 'link' | 'table' | 'picture' | 'divider' | 'list' | 'style', boolean>;
  inTable: boolean;
  /** The link the caret is in (or the selection lies inside). */
  link: RichLink | null;
  /** A selected picture. */
  picture: RichPicture | null;
  /** A selected source block. */
  source: { pos: number; source: string } | null;
  /** Pictures on screen that are not in the value yet: uploading, or waiting for a description (a failed one says so on itself). */
  unsaved: number;
  /** The comment threads the caret is in (innermost last). */
  threads: string[];
  /** Selected words (a text selection that isn't empty), for the selection's Comment action. */
  selected: { from: number; to: number } | null;
  /** Words and characters (with `count`). */
  count: { words: number; characters: number } | null;
  /** The document's headings of level 1 to 3 (`#` to `###`), in reading order: the outline. */
  headings: RichHeading[];
  /** The recognised words the caret is in (a date, an incident number), not yet a chip. */
  entity: RichEntity | null;
}

/** A heading in the outline: its Markdown level, its words, and where it starts. */
export interface RichHeading { level: 1 | 2 | 3; text: string; pos: number }

/** What a right-click (or Shift+F10) is on: the shell's context menu is built from it. */
export type RichTarget =
  | { kind: 'text'; selection: boolean }
  | { kind: 'link'; selection: boolean; link: RichLink }
  | { kind: 'table'; selection: boolean }
  | { kind: 'picture'; selection: boolean; picture: RichPicture }
  /** `only`: opened from the words themselves (a click, Alt+Enter, the menu key), so the menu is theirs alone. */
  | { kind: 'entity'; selection: boolean; entity: RichEntity; only?: boolean }
  | { kind: 'mention'; selection: boolean; pos: number; mention: { kind: string; id: string; label: string } };

/** A mention as inserted: `iluisa:<kind>/<id>`, with the name as picked. */
export interface RichMention { kind: string; id: string; label: string }

/** The shell's own commands, from their keys. */
export type RichShellCommand = 'comment' | 'next-comment' | 'prev-comment' | 'find' | 'find-page' | 'help';

/** A picture's box, drawn by the shell (the kit `Image`). */
export interface RichImageRef { src: string; alt: string; title: string | null; status: RichPicture['status']; preview: string | null; selected: boolean; pos: number; progress: number | null }

/**
 * The app's upload: resolves to the picture's address (`url`, or the older `src`) and, when the app has one, a
 * suggested description. `onProgress` (0 to 1) draws how far it has gone.
 */
export type RichImageUpload = (file: File, ctx: { onProgress: (fraction: number) => void }) => Promise<{ url: string; alt?: string } | { src: string; alt?: string }>;
/** A picture's address, words and caption, as they are written. */
export interface RichPictureAttrs { src: string; alt: string; title: string | null }
export interface RichImageMount { update(ref: RichImageRef): void; destroy(): void }
/** A mention's chip as the shell draws it: what it names and whether it is selected. */
export interface RichMentionRef { kind: string; id: string; label: string; anchor: string; selected: boolean }
export interface RichMentionMount { update(ref: RichMentionRef): void; destroy(): void }

export interface RichEngineOptions {
  parent: HTMLElement;
  value: string;
  onChange: (next: string) => void;
  onState?: (s: RichState) => void;
  onSubmit?: () => void;
  /** Enter submits (with `onSubmit`); Shift+Enter starts a new line. Never while an input method is composing. */
  submitOnEnter?: boolean;
  /** Mod-K: the shell opens the link popover. */
  onLinkRequest?: () => void;
  /** Mod-U: the shell says why there is no underline. */
  onUnderlineRequest?: () => void;
  /** Alt-Enter in a link, or a pick of Open: the shell opens it (through `safeHref`). */
  onOpenLink?: (href: string) => void;
  /** Tab with the caret in a link: the shell moves focus to the link card. Returns whether it did. */
  onTabFromLink?: () => boolean;
  /** Alt-F10: focus the toolbar. */
  onFocusToolbar?: () => void;
  /** "Edit as Markdown" on a source block (button or Enter). */
  onEditSource?: (pos: number, source: string) => void;
  /** An upload finished: the shell asks for the picture's description. */
  onPictureUploaded?: (pos: number) => void;
  /** Absent: pictures cannot be added (insert, paste and drop of files do nothing). */
  onUploadImage?: RichImageUpload;
  /** Whether a picture's address may be requested at all (the shell's `imageOrigins` rule). */
  pictureAllowed: (src: string) => boolean;
  /** A picture was pasted or dropped by its address: the shell asks for its description. */
  onPictureAdded?: (pos: number) => void;
  /** The recognisers to run, and whether they run now (the shell's, read on every change). */
  recognize?: () => { recognizers: EngineRecognizer[]; on: boolean };
  /** What the recognisers found changed (ids, places or values). */
  onEntitiesChange?: () => void;
  /** Recognised words were clicked, or Alt+Enter / the menu key pressed in them: their menu, at `x`, `y`. */
  onEntityMenu?: (e: { x: number; y: number; entity: RichEntity }) => void;
  mountImage: (host: HTMLElement, ref: RichImageRef) => RichImageMount;
  /**
   * Present: each mention is a box the shell draws into (the app's chip: an icon, the current title, a status),
   * as pictures are. Absent: the schema's own chip.
   */
  mountMention?: (host: HTMLElement, ref: RichMentionRef) => RichMentionMount;
  /**
   * Pasted text, before the editor reads it (never with Mod+Shift+V, never in code): Markdown to insert in its
   * place, or null to paste as usual. How a pasted address becomes a chip with no listener on the page.
   */
  onPasteText?: (text: string) => string | null | undefined;
  /** The classes of a source chip's "Edit as Markdown" button: the kit link button's, from the shell (the engine imports no React module). */
  sourceButtonClass?: string;
  attributes: Record<string, string>;
  editable: boolean;
  readOnly: boolean;
  placeholder?: string;
  /** The pickers this editor has: `/` (insert) and `@` (mentions and dates). */
  triggers?: readonly SuggestTrigger[];
  /** A picker opened, its query changed, or it closed (`null`). */
  onSuggest?: (s: (SuggestState & { at: { left: number; top: number; bottom: number } | null }) | null) => void;
  /** A key while a picker is open (↑ ↓ Enter Tab Page Up/Down Escape): whether the shell took it. */
  onSuggestKey?: (key: string) => boolean;
  /** A right-click (not with Shift) or Shift+F10 / the context-menu key. Absent: the browser's own menu. */
  onContextMenu?: (e: { x: number; y: number; target: RichTarget }) => void;
  /** The shell's commands, from their keys: whether it took one. */
  onCommand?: (c: RichShellCommand) => boolean;
  /** Comment highlights moved with an edit (the shell saves their anchors when the writing pauses). */
  onCommentsMoved?: () => void;
  /** Count words and characters into the state. */
  count?: boolean;
  /** Whether a leading "# Title" line counts (default true; a document's title is its name, not its words). */
  countTitle?: boolean;
  /**
   * Editing with others (`./collab`, loaded only when the shell has a `collab`): its plugins bind the text to a
   * shared document and replace the history (undo is each person's own). Fixed for the engine's life.
   */
  collab?: EngineCollab;
}

/**
 * What the collaboration chunk hands the engine (the engine imports no Yjs): the plugins that bind the text to the
 * shared document, draw the others' carets and keep each person's own undo; and `narrow`, which turns a change
 * that came from the others (the binding redraws the whole text) into the smallest replace, so comment highlights,
 * recognised words, find matches and the caret map through it as they do through a local edit.
 */
export interface EngineCollab {
  plugins: Plugin[];
  undo: Command;
  redo: Command;
  undoDepth: (s: EditorState) => number;
  redoDepth: (s: EditorState) => number;
  narrow: (tr: Transaction, before: EditorState) => Transaction;
  /** Whether a transaction brings the others' change (block ids are given only for this person's own). */
  isRemote?: (tr: Transaction) => boolean;
  /** How long the Markdown mirror waits after the last change before `onChange` (ms). */
  mirrorDelay: number;
}

export interface RichEngine {
  readonly dom: HTMLElement;
  readonly view: EditorView;
  value(): string;
  setValue(value: string): void;
  /** Focuses the text; `'end'` also puts the caret after its last word (a box opened to edit what it holds). */
  focus(at?: 'end'): void;
  destroy(): void;
  update(o: RichEngineOptions): void;
  setAttributes(a: Record<string, string>): void;
  setEditable(editable: boolean, locked: boolean): void;
  setPlaceholder(p: string | undefined): void;
  run(cmd: RichCommand): boolean;
  can(cmd: RichCommand): boolean;
  state(): RichState;
  selection(): { from: number; to: number; text: string };
  /** Sets (or replaces) a link over `from`..`to`, writing `text` there if it differs. */
  setLink(from: number, to: number, text: string, href: string): void;
  removeLink(from: number, to: number): void;
  insertPictures(files: readonly File[], at?: number): void;
  describePicture(pos: number, alt: string, title: string | null): void;
  /** Inserts a picture by its address at the caret (or `at`), selected. */
  insertPicture(attrs: RichPictureAttrs, at?: number): void;
  /** Changes a picture's address (its size), words or caption. */
  updatePicture(pos: number, attrs: Partial<RichPictureAttrs>): void;
  // ---- recognisers ----
  /** What the recognisers found, with places in the text as read (the comment anchors' offsets). */
  entities(): (RichEntity & { start: number; end: number })[];
  /** Stops marking one find (until its words change). */
  ignoreEntity(id: string): void;
  /** Turns a find into a chip: a mention for an `iluisa:` mention address, otherwise linked words. */
  chipEntity(id: string, chip: { label: string; href: string }): boolean;
  /** Reads the whole document again (the recognisers, or whether they run, changed). */
  rescanEntities(): void;
  removeAt(pos: number): void;
  /** Puts the caret just after the node at `pos` (a picture left undescribed: typing then never replaces it). */
  caretAfter(pos: number): void;
  /** Ends a selection at its end (a comment written on it: the next keys type after the words, never over them). */
  collapse(): void;
  /** Puts the caret at the start of the block at `pos` and scrolls it to the top of the view (an outline's heading). */
  goTo(pos: number): void;
  /** The top-level blocks' boxes on screen (px), in reading order; null where one is not drawn. The view's place in the text. */
  blockBoxes(): ({ top: number; bottom: number } | null)[];
  /** Scrolls the top-level block `index` to the top of the view, leaving the caret and the focus where they are (a follower's view); false when there is no such block. */
  revealBlock(index: number, smooth: boolean): boolean;
  /** Replaces the source block at `pos` with `markdown`, drawn if it now can be. */
  replaceSource(pos: number, markdown: string): void;
  /** Inserts Markdown at the caret (or the end). */
  insertMarkdown(markdown: string, at?: 'cursor' | 'end'): void;
  /**
   * Holds the selection (or `range`) as a place that maps through every change, the others' too (`./track`): its
   * id. A caret keeps to the left of what is typed at it; a selection is replaced by what is inserted there.
   */
  track(range?: { from: number; to: number }): string;
  /** Where a held place is now, or null when it is not held. */
  tracked(id: string): { from: number; to: number } | null;
  /** Lets a held place go, with its placeholder. */
  untrack(id: string): void;
  /** Draws a placeholder at a held place (a widget, never document text); null takes it away. */
  labelTracked(id: string, label: TrackLabel | null): void;
  /**
   * Replaces a held place with Markdown as one change of this person's (undoable; the others see their edit), and
   * holds what was inserted as a range: its id. The place itself is let go. Empty Markdown deletes the range. Null
   * when the place is not held or the text cannot be edited.
   */
  insertTracked(id: string, markdown: string): string | null;
  /** The words of a held range as read; with `before`, up to that many characters ending at its start. */
  trackedText(id: string, before?: number): string;
  /** Viewport box of a position, or null when it cannot be measured. */
  /** The viewport box at a position, with the text column's edges (`colLeft`, `colRight`). */
  coords(pos: number): { left: number; top: number; bottom: number; colLeft: number; colRight: number } | null;
  /** Replaces `from`..`to` (the typed "@query") with a mention and a space. */
  insertMention(from: number, to: number, m: RichMention): void;
  /** Removes `from`..`to` (the typed "/query") and runs a command there (`mention` types "@", which opens the people picker). */
  slash(from: number, to: number, cmd: RichCommand | 'picture' | 'mention' | null): void;
  /** Closes an open picker. */
  closeSuggest(): void;
  /** What the caret or the selection is on (for a menu opened from elsewhere). */
  target(): RichTarget;
  /** Pastes text (and HTML) as a paste would; `plain` keeps the words only. */
  paste(text: string, html: string | null, plain: boolean): void;
  // ---- comments ----
  /** The anchor for the selection, or the word at the caret; null where there are no words. */
  selectionAnchor(): { anchor: CommentAnchor; from: number; to: number } | null;
  /** The threads to draw, by id: new ones are found from their anchors, known ones keep their mapped place. Returns the ids not found. */
  setComments(threads: { id: string; anchor: CommentAnchor | null }[]): string[];
  /** Each drawn thread's anchor now. */
  commentAnchors(): { id: string; anchor: CommentAnchor }[];
  /** Marks a thread as the current one; `reveal` puts the caret at its start and scrolls to it. */
  activateComment(id: string | null, reveal?: boolean): void;
  /** Drawn threads in reading order. */
  commentOrder(): string[];
  /** Each drawn thread's span in the document, in reading order (where its marker and popover go). */
  commentSpans(): { id: string; from: number; to: number }[];
  /** Where threads that are not drawn (resolved ones) would sit, found from their anchors; ids not found are left out. */
  locateComments(threads: { id: string; anchor: CommentAnchor | null }[]): { id: string; from: number; to: number }[];
  /** Marks a thread's words as pointed at (its card is hovered or focused), or none. */
  hoverComment(id: string | null): void;
  // ---- find and replace ----
  find(query: string, matchCase: boolean): { index: number; count: number };
  findStep(dir: 1 | -1): { index: number; count: number };
  replaceCurrent(text: string): { index: number; count: number };
  replaceAll(text: string): number;
}

// ------------------------------------------------------------- commands --

function markActive(state: EditorState, type: MarkType) {
  const { from, $from, to, empty } = state.selection;
  if (empty) return !!type.isInSet(state.storedMarks || $from.marks());
  return state.doc.rangeHasMark(from, to, type);
}

function listAround(state: EditorState): { node: PMNode; pos: number } | null {
  const { $from } = state.selection;
  for (let d = $from.depth; d > 0; d--) {
    const n = $from.node(d);
    if (n.type === N.bullet_list || n.type === N.ordered_list) return { node: n, pos: $from.before(d) };
  }
  return null;
}
function itemAround(state: EditorState): { node: PMNode; pos: number } | null {
  const { $from } = state.selection;
  for (let d = $from.depth; d > 0; d--) if ($from.node(d).type === N.list_item) return { node: $from.node(d), pos: $from.before(d) };
  return null;
}
const isTaskList = (list: PMNode) => { let all = list.childCount > 0; list.forEach((i) => { if (i.attrs.checked == null) all = false; }); return all; };
function listKind(list: PMNode | null): RichList | null {
  if (!list) return null;
  if (list.type === N.ordered_list) return 'ordered';
  return isTaskList(list) ? 'task' : 'bullet';
}

const setList = (kind: RichList): Command => (state, dispatch) => {
  const want = kind === 'ordered' ? N.ordered_list : N.bullet_list;
  const found = listAround(state);
  if (found) {
    if (listKind(found.node) === kind) return liftListItem(N.list_item)(state, dispatch);
    if (dispatch) {
      const tr = state.tr.setNodeMarkup(found.pos, want, want === N.ordered_list ? { order: 1, tight: found.node.attrs.tight } : { tight: found.node.attrs.tight });
      found.node.forEach((item, off) => {
        tr.setNodeMarkup(found.pos + 1 + off, undefined, { ...item.attrs, checked: kind === 'task' ? (item.attrs.checked ?? false) : null });
      });
      dispatch(tr.scrollIntoView());
    }
    return true;
  }
  return wrapInList(want)(state, dispatch && ((tr: Transaction) => {
    if (kind === 'task') {
      const $p = tr.selection.$from;
      for (let d = $p.depth; d > 0; d--) {
        const n = $p.node(d);
        if (n.type === want) {
          const at = $p.before(d);
          n.forEach((item, off) => { tr.setNodeMarkup(at + 1 + off, undefined, { ...item.attrs, checked: false }); });
          break;
        }
      }
    }
    dispatch(tr);
  }));
};

/**
 * Backspace or Delete beside a source chip selects it first (a second press
 * removes it), so Markdown the editor cannot show is never lost to one key,
 * as Word selects a field before deleting it.
 */
function selectSourceBeside(dir: 1 | -1): Command {
  return (state, dispatch) => {
    const sel = state.selection;
    if (!(sel instanceof TextSelection) || !sel.$cursor) return false;
    const $c = sel.$cursor;
    if (dir > 0 ? $c.parentOffset < $c.parent.content.size : $c.parentOffset > 0) return false;
    for (let d = $c.depth - 1; d >= 0; d--) {
      const parent = $c.node(d);
      const i = $c.index(d);
      if (dir > 0 ? i + 1 < parent.childCount : i > 0) {
        const pos = dir > 0 ? $c.after(d + 1) : $c.before(d + 1);
        const node = dir > 0 ? state.doc.resolve(pos).nodeAfter : state.doc.resolve(pos).nodeBefore;
        if (!node || node.type !== N.source_block) return false;
        if (dispatch) dispatch(state.tr.setSelection(NodeSelection.create(state.doc, dir > 0 ? pos : pos - node.nodeSize)).scrollIntoView());
        return true;
      }
      if (parent.type.spec.isolating) return false;
    }
    return false;
  };
}

/**
 * Up and Down at a cell's top or bottom line move to the cell above or below,
 * and off the first or last row out of the table (the block there, or a gap
 * cursor where there is none), as in Google Docs and Word. prosemirror-tables'
 * own arrows expect cells of blocks; these cells hold one line of text.
 */
function cellArrow(dir: 1 | -1): Command {
  return (state, dispatch, view) => {
    const sel = state.selection;
    if (!(sel instanceof TextSelection) || !sel.empty || !view) return false;
    const $h = sel.$head;
    const role = $h.parent.type.spec.tableRole;
    if ((role !== 'cell' && role !== 'header_cell') || $h.depth < 3) return false;
    if (!view.endOfTextblock(dir > 0 ? 'down' : 'up', state)) return false;
    const td = $h.depth - 2;
    const table = $h.node(td);
    const start = $h.start(td);
    const map = TableMap.get(table);
    const rect = map.findCell($h.before() - start);
    const row = dir > 0 ? rect.bottom : rect.top - 1;
    let target: Selection | null;
    if (row >= 0 && row < map.height) {
      const at = start + map.map[row * map.width + rect.left];
      const cell = state.doc.nodeAt(at)!;
      target = TextSelection.create(state.doc, dir > 0 ? at + 1 : at + cell.nodeSize - 1);
    } else {
      const edge = dir > 0 ? $h.after(td) : $h.before(td);
      const $edge = state.doc.resolve(edge);
      target = Selection.findFrom($edge, dir) ?? ($edge.parent.type.contentMatch.defaultType?.isTextblock ? new GapCursor($edge) : null);
    }
    if (!target) return false;
    if (dispatch) dispatch(state.tr.setSelection(target).scrollIntoView());
    return true;
  };
}

const toggleCheck: Command = (state, dispatch) => {
  const item = itemAround(state);
  if (!item || item.node.attrs.checked == null) return false;
  if (dispatch) dispatch(state.tr.setNodeMarkup(item.pos, undefined, { ...item.node.attrs, checked: !item.node.attrs.checked }));
  return true;
};

function inQuote(state: EditorState) {
  const { $from } = state.selection;
  for (let d = $from.depth; d > 0; d--) if ($from.node(d).type === N.blockquote) return true;
  return false;
}
function styleOf(state: EditorState): RichStyle {
  const p = state.selection.$from.parent;
  if (p.type === N.heading) return `heading${Math.min(6, Math.max(1, p.attrs.level))}` as RichStyle;
  if (p.type === N.code_block) return 'code';
  if (inQuote(state)) return 'quote';
  return 'paragraph';
}

const setStyle = (style: RichStyle): Command => (state, dispatch) => {
  if (style === 'quote') return inQuote(state) ? lift(state, dispatch) : wrapIn(N.blockquote)(state, dispatch);
  const type = style === 'code' ? N.code_block : style === 'paragraph' ? N.paragraph : N.heading;
  const attrs = type === N.heading ? { level: Number(style.slice(-1)) } : type === N.code_block ? { params: '' } : null;
  const cur = state.selection.$from.parent;
  // Choosing the style it has: back to normal text (Word's toggle on a heading shortcut).
  if (cur.type === type && (type !== N.heading || cur.attrs.level === attrs!.level) && type !== N.paragraph) return setBlockType(N.paragraph)(state, dispatch);
  if (style === 'paragraph' && inQuote(state) && cur.type === N.paragraph) return lift(state, dispatch);
  return setBlockType(type, attrs)(state, dispatch);
};

const backspaceInItem: Command = (state, dispatch) => {
  const { $from, empty } = state.selection;
  if (!empty || $from.parentOffset > 0 || $from.depth < 2) return false;
  const item = $from.node($from.depth - 1);
  if (item.type !== N.list_item || $from.index($from.depth - 1) !== 0) return false;
  return liftListItem(N.list_item)(state, dispatch);
};

const splitItem: Command = (state, dispatch) => {
  const item = itemAround(state);
  if (!item) return false;
  return splitListItem(N.list_item, item.node.attrs.checked != null ? { checked: false } : undefined)(state, dispatch);
};

const hardBreak: Command = (state, dispatch) => {
  if (dispatch) dispatch(state.tr.replaceSelectionWith(N.hard_break.create()).scrollIntoView());
  return true;
};

function insertBlock(state: EditorState, node: PMNode, caretOffset: number | null, dispatch?: (tr: Transaction) => void): boolean {
  const { $from } = state.selection;
  if (!dispatch) return true;
  const tr = state.tr;
  const top = $from.depth >= 1 ? 1 : 0;
  let at: number;
  const block = top ? $from.node(1) : null;
  if (block && block.isTextblock && block.content.size === 0) {
    at = $from.before(1);
    tr.replaceWith(at, $from.after(1), node);
  } else {
    at = top ? $from.after(1) : state.doc.content.size;
    tr.insert(at, node);
  }
  const after = at + node.nodeSize;
  const next = tr.doc.resolve(after).nodeAfter;
  if (!next || !next.isTextblock) tr.insert(after, N.paragraph.create());
  const caret = caretOffset == null ? after + 1 : at + caretOffset;
  tr.setSelection(TextSelection.near(tr.doc.resolve(caret)));
  dispatch(tr.scrollIntoView());
  return true;
}

const insertTable: Command = (state, dispatch) => {
  if (isInTable(state) || state.selection.$from.parent.type.spec.code) return false;
  const cells = (type: NodeType) => [0, 1, 2].map(() => type.create());
  const table = N.table.create(null, [
    N.table_row.create(null, cells(N.table_header)),
    N.table_row.create(null, cells(N.table_cell)),
    N.table_row.create(null, cells(N.table_cell)),
  ]);
  // Caret in the first header cell: table, row, cell.
  return insertBlock(state, table, 3, dispatch);
};

const insertDivider: Command = (state, dispatch) => {
  if (state.selection.$from.parent.type.spec.code || isInTable(state)) return false;
  return insertBlock(state, N.horizontal_rule.create(), null, dispatch);
};

const tableCommand: Record<string, Command> = {
  'row-above': addRowBefore, 'row-below': addRowAfter, 'column-left': addColumnBefore, 'column-right': addColumnAfter,
  'delete-row': deleteRow, 'delete-column': deleteColumn, 'delete-table': deleteTable,
};

function commandFor(cmd: RichCommand): Command {
  switch (cmd) {
    case 'bold': return toggleMark(M.strong);
    case 'italic': return toggleMark(M.em);
    case 'strike': return toggleMark(M.strike);
    case 'code': return toggleMark(M.code);
    case 'codeblock': return setStyle('code');
    case 'bullet': case 'ordered': case 'task': return setList(cmd);
    case 'indent': return sinkListItem(N.list_item);
    case 'outdent': return liftListItem(N.list_item);
    case 'toggle-check': return toggleCheck;
    case 'table': return insertTable;
    case 'divider': return insertDivider;
    case 'undo': return undo;
    case 'redo': return redo;
    default:
      if (cmd in tableCommand) return (s, d) => isInTable(s) && tableCommand[cmd](s, d);
      return setStyle(cmd as RichStyle);
  }
}

// ---------------------------------------------------------- autoformat --

/** A closing `**`, `_`, `*`, `~~` or `` ` `` formats the run before it. */
function closingMark(open: string, close: string, type: MarkType): InputRule {
  const o = open.replace(/[*~`]/g, '\\$&');
  const c = close.replace(/[*~`]/g, '\\$&');
  const ch = close.charAt(0).replace(/[*~`]/g, '\\$&');
  const re = new RegExp(`(^|[\\s(\\[{"'])${o}([^${ch}\\s](?:[^${ch}]*[^${ch}\\s])?)${c}$`);
  return new InputRule(re, (state, match, start, end) => {
    const [whole, lead, inner] = match;
    const $start = state.doc.resolve(start);
    if ($start.parent.type.spec.code || !$start.parent.type.allowsMarkType(type)) return null;
    const textStart = start + lead.length;
    // `match` ends with the character being typed, which is not in the document: the run is
    // [textStart, end) holding `open + inner + close minus its last char`.
    const tr = state.tr;
    const innerFrom = textStart + open.length;
    const innerTo = innerFrom + inner.length;
    tr.delete(innerTo, end); // the closing mark typed so far
    tr.delete(textStart, innerFrom); // the opening mark
    tr.addMark(textStart, textStart + inner.length, type.create());
    tr.removeStoredMark(type);
    return whole ? tr : null;
  });
}

const dividerRule = new InputRule(/^(?:---|\*\*\*|___)$/, (state, _m, start, end) => {
  const $s = state.doc.resolve(start);
  // Only a paragraph of its own at the top level, holding just the two marks typed so far.
  if ($s.parent.type !== N.paragraph || $s.depth !== 1 || $s.parentOffset !== 0 || $s.parent.textContent.length !== 2 || end - start !== 2) return null;
  const tr = state.tr;
  const before = $s.before();
  tr.replaceWith(before, $s.after(), [N.horizontal_rule.create(), N.paragraph.create()]);
  tr.setSelection(TextSelection.near(tr.doc.resolve(before + 2)));
  return tr;
});

const taskRule = new InputRule(/^\s*\[([ xX]?)\]\s$/, (state, match, start, end) => {
  const $s = state.doc.resolve(start);
  if ($s.parent.type !== N.paragraph) return null;
  const checked = /x/i.test(match[1]);
  const item = itemAround(state);
  const tr = state.tr.delete(start, end);
  if (item && $s.index($s.depth - 1) === 0 && $s.node($s.depth - 1).type === N.list_item) {
    tr.setNodeMarkup(item.pos, undefined, { ...item.node.attrs, checked });
    return tr;
  }
  const $p = tr.doc.resolve(start);
  const range = $p.blockRange();
  if (!range) return null;
  const wrapped = N.bullet_list.create({ tight: true }, N.list_item.create({ checked }, $p.parent.type === N.paragraph ? $p.parent : N.paragraph.create()));
  tr.replaceWith(range.start, range.end, wrapped);
  tr.setSelection(TextSelection.near(tr.doc.resolve(range.start + 3)));
  return tr;
});

/**
 * A list rule that does nothing inside a list item: "2. " typed in a numbered
 * item (a person numbering by hand) stays text, as in Word and Google Docs,
 * instead of opening a list inside the item ("1. First\n2. 2. Second").
 */
function outsideItems(match: RegExp, rule: InputRule): InputRule {
  const inner = (rule as unknown as { handler: (s: EditorState, m: RegExpMatchArray, a: number, b: number) => Transaction | null }).handler;
  return new InputRule(match, (state, m, start, end) => {
    const $s = state.doc.resolve(start);
    for (let d = $s.depth; d > 0; d--) if ($s.node(d).type === N.list_item) return null;
    return inner(state, m, start, end);
  });
}

function autoformat() {
  return inputRules({
    rules: [
      textblockTypeInputRule(/^(#{1,6})\s$/, N.heading, (m) => ({ level: m[1].length })),
      taskRule,
      outsideItems(/^\s*([-*+])\s$/, wrappingInputRule(/^\s*([-*+])\s$/, N.bullet_list)),
      // One or two digits: "2026. " at the start of a line is a year, not a list.
      outsideItems(/^(\d{1,2})[.)]\s$/, wrappingInputRule(/^(\d{1,2})[.)]\s$/, N.ordered_list, (m) => ({ order: +m[1] }), (m, node) => node.childCount + node.attrs.order === +m[1])),
      wrappingInputRule(/^\s*>\s$/, N.blockquote),
      textblockTypeInputRule(/^```$/, N.code_block, { params: '' }),
      dividerRule,
      closingMark('**', '**', M.strong),
      closingMark('__', '__', M.strong),
      closingMark('~~', '~~', M.strike),
      closingMark('*', '*', M.em),
      closingMark('_', '_', M.em),
      closingMark('`', '`', M.code),
      // An address typed then a space becomes a link.
      new InputRule(/(^|\s)((?:https:\/\/|mailto:)[^\s]+[^\s.,;:!?)\]])\s$/, (state, m, start, end) => {
        const from = start + m[1].length;
        const to = from + m[2].length;
        const $f = state.doc.resolve(from);
        if ($f.parent.type.spec.code || !safeHref(m[2]) || state.doc.rangeHasMark(from, to, M.link)) return null;
        return state.tr.addMark(from, to, M.link.create({ href: m[2] })).insertText(' ', to, end);
      }),
    ],
  });
}

// ------------------------------------------------------------ node views --

/** A drawn block's id on the page, as the schema's own drawing puts it (`data-block-id`). */
function markBlockId(el: HTMLElement, node: PMNode) {
  if (node.attrs.blockId) el.setAttribute('data-block-id', String(node.attrs.blockId)); else el.removeAttribute('data-block-id');
}

class ItemView implements NodeView {
  dom: HTMLElement;
  contentDOM: HTMLElement;
  box: HTMLElement | null = null;
  constructor(private node: PMNode, private view: EditorView, private getPos: () => number | undefined) {
    this.dom = document.createElement('li');
    if (node.attrs.checked != null) {
      this.dom.className = 'strata-md-rich-task';
      const box = document.createElement('span');
      // The renderer's checklist box (the kit Checkbox's look), so the two draw it the same.
      box.className = 'strata-markdown__task strata-md-rich-check';
      box.contentEditable = 'false';
      box.setAttribute('role', 'checkbox');
      // The keyboard way to tick it (the box itself is not a Tab stop: the caret is in its item).
      box.setAttribute('aria-keyshortcuts', ariaShortcut('Mod-Alt-Enter', isApple()));
      box.addEventListener('mousedown', (e) => {
        e.preventDefault();
        if (!this.view.editable) return;
        const pos = this.getPos();
        if (pos == null) return;
        const n = this.view.state.doc.nodeAt(pos);
        if (n) this.view.dispatch(this.view.state.tr.setNodeMarkup(pos, undefined, { ...n.attrs, checked: !n.attrs.checked }));
      });
      this.box = box;
      this.dom.appendChild(box);
      this.paint();
    }
    this.contentDOM = document.createElement('div');
    this.contentDOM.className = 'strata-md-rich-item';
    this.dom.appendChild(this.contentDOM);
    markBlockId(this.dom, node);
  }
  private paint() {
    if (!this.box) return;
    const on = !!this.node.attrs.checked;
    this.dom.setAttribute('data-checked', String(on));
    this.box.setAttribute('aria-checked', String(on));
    if (this.view.editable) this.box.removeAttribute('aria-readonly'); else this.box.setAttribute('aria-readonly', 'true');
    this.box.setAttribute('aria-label', this.node.textContent.trim().slice(0, 80) || 'Checklist item');
  }
  update(node: PMNode) {
    if (node.type !== this.node.type || (node.attrs.checked == null) !== (this.node.attrs.checked == null)) return false;
    this.node = node;
    markBlockId(this.dom, node);
    this.paint();
    return true;
  }
  stopEvent(e: Event) { return !!this.box && this.box.contains(e.target as Node); }
  ignoreMutation(m: { target: Node; type: string }) { return !!this.box && (this.box === m.target || this.box.contains(m.target)) || (m.type === 'attributes' && m.target === this.dom); }
}

class PictureView implements NodeView {
  dom: HTMLElement;
  private mount: RichImageMount;
  private selected = false;
  constructor(
    private node: PMNode, private getPos: () => number | undefined, mountImage: RichEngineOptions['mountImage'],
    private previewOf: (upload: string | null) => string | null,
  ) {
    this.dom = document.createElement('span');
    this.dom.className = 'strata-md-rich-picture';
    this.dom.contentEditable = 'false';
    this.size();
    this.mount = mountImage(this.dom, this.ref());
  }
  private ref(): RichImageRef {
    const a = this.node.attrs;
    return { src: a.src, alt: a.alt, title: a.title, status: a.status, preview: this.previewOf(a.upload) ?? a.preview, selected: this.selected, pos: this.getPos() ?? -1, progress: a.progress };
  }
  private size() { this.dom.dataset.size = pictureSizeOf(String(this.node.attrs.src ?? '')).size; }
  update(node: PMNode) {
    if (node.type !== this.node.type) return false;
    this.node = node;
    this.size();
    this.mount.update(this.ref());
    return true;
  }
  selectNode() { this.selected = true; this.dom.classList.add('is-selected'); this.mount.update(this.ref()); }
  deselectNode() { this.selected = false; this.dom.classList.remove('is-selected'); this.mount.update(this.ref()); }
  ignoreMutation() { return true; }
  stopEvent(e: Event) { return !!(e.target as HTMLElement)?.closest?.('button'); }
  destroy() { this.mount.destroy(); }
}

/** A mention whose insides the shell draws (the app's chip); the box keeps the schema chip's class and data. */
class MentionView implements NodeView {
  dom: HTMLElement;
  private mount: RichMentionMount;
  private selected = false;
  constructor(private node: PMNode, mount: (host: HTMLElement, ref: RichMentionRef) => RichMentionMount) {
    // A date stays a `<time>`, as the schema's chip draws it.
    this.dom = document.createElement(node.attrs.kind === 'date' ? 'time' : 'span');
    this.dom.setAttribute('contenteditable', 'false');
    this.dom.className = 'strata-md-rich-mention';
    this.paint();
    this.mount = mount(this.dom, this.ref());
  }
  private ref(): RichMentionRef {
    const a = this.node.attrs;
    return { kind: String(a.kind), id: String(a.id), label: String(a.label ?? ''), anchor: String(a.anchor ?? ''), selected: this.selected };
  }
  private paint() {
    const a = this.node.attrs;
    this.dom.setAttribute('data-mention', `${a.kind}/${a.id}${a.anchor ? `#${a.anchor}` : ''}`);
    this.dom.setAttribute('data-kind', String(a.kind));
    this.dom.setAttribute('data-label', String(a.label ?? ''));
    if (a.kind === 'date') this.dom.setAttribute('datetime', String(a.id));
  }
  update(node: PMNode) {
    if (node.type !== this.node.type || (node.attrs.kind === 'date') !== (this.node.attrs.kind === 'date')) return false;
    this.node = node;
    this.paint();
    this.mount.update(this.ref());
    return true;
  }
  selectNode() { this.selected = true; this.dom.classList.add('ProseMirror-selectednode'); this.mount.update(this.ref()); }
  deselectNode() { this.selected = false; this.dom.classList.remove('ProseMirror-selectednode'); this.mount.update(this.ref()); }
  // The shell's portal writes inside the box: never a change to the document.
  ignoreMutation() { return true; }
  stopEvent() { return false; }
  destroy() { this.mount.destroy(); }
}

class SourceView implements NodeView {
  dom: HTMLElement;
  private pre: HTMLElement;
  constructor(private node: PMNode, private getPos: () => number | undefined, private edit: () => RichEngineOptions['onEditSource'], buttonClass = '') {
    this.dom = document.createElement('div');
    this.dom.className = 'strata-md-rich-source';
    this.dom.contentEditable = 'false';
    const head = document.createElement('span');
    head.className = 'strata-md-rich-source__head';
    const name = document.createElement('span');
    name.textContent = 'Markdown the editor can’t show';
    const button = document.createElement('button');
    button.type = 'button';
    button.tabIndex = -1;
    button.className = `${buttonClass} strata-md-rich-source__edit`.trim();
    button.textContent = 'Edit as Markdown';
    // Its own name: the toolbar's "Edit as Markdown" toggle switches the whole text (label in name kept).
    button.setAttribute('aria-label', 'Edit as Markdown (this block)');
    button.addEventListener('mousedown', (e) => e.preventDefault());
    button.addEventListener('click', () => {
      const pos = this.getPos();
      if (pos != null) this.edit()?.(pos, this.node.attrs.source);
    });
    head.append(name, button);
    this.pre = document.createElement('pre');
    this.pre.className = 'strata-md-rich-source__text';
    this.dom.append(head, this.pre);
    this.paint();
  }
  private paint() {
    markBlockId(this.dom, this.node);
    const lines = String(this.node.attrs.source).split('\n');
    this.pre.textContent = lines.slice(0, 4).join('\n') + (lines.length > 4 ? '\n…' : '');
  }
  update(node: PMNode) {
    if (node.type !== this.node.type) return false;
    this.node = node;
    this.paint();
    return true;
  }
  selectNode() { this.dom.classList.add('is-selected'); }
  deselectNode() { this.dom.classList.remove('is-selected'); }
  stopEvent(e: Event) { return !!(e.target as HTMLElement)?.closest?.('button'); }
  ignoreMutation() { return true; }
}

// ---------------------------------------------------------------- engine --

const SILENT = 'strata-md-silent';
/** The property on the editable element that holds its view (`richViewOf`). */
const RICH_VIEW = '__strataRichView';
/** The rich editor's view from its editable element, or null. */
export function richViewOf(el: Element | null): EditorView | null {
  return (el as unknown as Record<string, EditorView | undefined> | null)?.[RICH_VIEW] ?? null;
}
/** Selects document positions in a view (tests and the shell's helpers; `to` defaults to a caret). */
export function richSelect(view: EditorView, from: number, to = from): void {
  view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, from, to)));
}
/** Puts the caret at the end of the document. */
export function richSelectEnd(view: EditorView): void {
  view.dispatch(view.state.tr.setSelection(TextSelection.atEnd(view.state.doc)));
}

/** An address that names a picture file (what a pasted or dropped address is drawn as). */
export function looksLikePicture(url: string): boolean {
  return /\.(png|jpe?g|gif|webp|avif)([?#][^\s]*)?$/i.test(url.trim());
}

function linkAt(state: EditorState): RichLink | null {
  const { $from, $to, empty } = state.selection;
  if (!(state.selection instanceof TextSelection) || $from.parent !== $to.parent || !$from.parent.inlineContent) return null;
  const parent = $from.parent;
  let idx = $from.index();
  let mark: Mark | undefined;
  const at = (i: number) => (i >= 0 && i < parent.childCount ? M.link.isInSet(parent.child(i).marks) : undefined);
  mark = at(idx);
  if (!mark && $from.textOffset === 0) { idx -= 1; mark = at(idx); }
  if (!mark) return null;
  let first = idx;
  while (first > 0 && mark.eq(at(first - 1) ?? M.link.create({ href: '\u0000' }))) first--;
  let last = idx;
  while (last + 1 < parent.childCount && mark.eq(at(last + 1) ?? M.link.create({ href: '\u0000' }))) last++;
  let from = $from.start();
  for (let i = 0; i < first; i++) from += parent.child(i).nodeSize;
  let to = from;
  for (let i = first; i <= last; i++) to += parent.child(i).nodeSize;
  if (!empty && ($from.pos < from || $to.pos > to)) return null;
  return { from, to, href: mark.attrs.href, text: state.doc.textBetween(from, to) };
}

function pictureAt(state: EditorState): RichPicture | null {
  const s = state.selection;
  if (!(s instanceof NodeSelection) || s.node.type !== N.image) return null;
  const a = s.node.attrs;
  return { pos: s.from, src: a.src, alt: a.alt, title: a.title, status: a.status };
}

export function createRichEngine(initial: RichEngineOptions): RichEngine {
  let o = initial;
  let { lf, out } = lineBreaks(o.value);
  let parsed: Parsed = parseMarkdown(lf);
  /** The value as last given or emitted: the string an unedited document is. */
  let last = o.value;
  let dirty = false;
  let editable = o.editable && !o.readOnly;
  let placeholder = o.placeholder ?? '';
  let focused = false;
  /** Escape then Tab leaves the editor, even in a list or a table. */
  let escaped = false;
  /** Mod-Shift-V: the next paste is plain text. */
  let plainPaste = false;
  /** Held places' ids (`track`). */
  let trackSeq = 0;
  let seq = 0;
  /** Uploads' local previews, by upload id. */
  const previews = new Map<string, string>();
  const collab = initial.collab;
  /** The Markdown mirror's pending `onChange` while editing with others. */
  let mirrorTimer: ReturnType<typeof setTimeout> | null = null;
  const undoCmd: Command = collab?.undo ?? undo;
  const redoCmd: Command = collab?.redo ?? redo;

  function targetOf(st: EditorState): RichTarget {
    const sel = st.selection;
    const selection = !sel.empty;
    if (sel instanceof NodeSelection && sel.node.type === N.mention) {
      const a = sel.node.attrs;
      return { kind: 'mention', selection: false, pos: sel.from, mention: { kind: a.kind, id: a.id, label: a.label } };
    }
    const picture = pictureAt(st);
    if (picture) return { kind: 'picture', selection: false, picture };
    const entity = sel.empty ? entityAt(st, sel.from) : null;
    if (entity) return { kind: 'entity', selection, entity };
    const link = linkAt(st);
    if (link) return { kind: 'link', selection, link };
    if (isInTable(st)) return { kind: 'table', selection };
    return { kind: 'text', selection };
  }
  function openMenuAtCaret(v?: EditorView): boolean {
    if (!o.onContextMenu || !v) return false;
    const c = engineCoords(v, v.state.selection.head);
    const box = v.dom.getBoundingClientRect();
    o.onContextMenu({ x: Math.round(c?.left ?? box.left + 8), y: Math.round(c?.bottom ?? box.top + 8), target: targetOf(v.state) });
    return true;
  }
  function engineCoords(v: EditorView, pos: number) {
    try {
      const c = v.coordsAtPos(Math.max(0, Math.min(pos, v.state.doc.content.size)));
      const col = v.dom.getBoundingClientRect();
      return { left: c.left, top: c.top, bottom: c.bottom, colLeft: col.left, colRight: col.right };
    } catch { return null; }
  }

  const current = () => (dirty ? out(writeMarkdown(view.state.doc, parsed)) : last);

  const tab: Command = (state, dispatch, v) => {
    if (escaped) { escaped = false; return false; }
    if (isInTable(state)) {
      if (goToNextCell(1)(state, dispatch)) return true;
      if (dispatch && v) {
        addRowAfter(v.state, v.dispatch);
        goToNextCell(1)(v.state, v.dispatch);
      }
      return true;
    }
    if (linkAt(state) && o.onTabFromLink?.()) return true;
    if (itemAround(state)) { sinkListItem(N.list_item)(state, dispatch); return true; }
    return false;
  };
  const shiftTab: Command = (state, dispatch) => {
    if (escaped) { escaped = false; return false; }
    if (isInTable(state)) { goToNextCell(-1)(state, dispatch); return true; }
    if (itemAround(state)) { liftListItem(N.list_item)(state, dispatch); return true; }
    return false;
  };
  const editSource: Command = (state) => {
    const s = state.selection;
    if (!(s instanceof NodeSelection) || s.node.type !== N.source_block) return false;
    o.onEditSource?.(s.from, s.node.attrs.source);
    return true;
  };
  const describe: Command = (state) => {
    const p = pictureAt(state);
    if (!p || !p.src) return false;
    o.onPictureUploaded?.(p.pos);
    return true;
  };

  // A chat box (`submitOnEnter`): Enter sends. An input method's Enter (composing) is the IME's, never a send.
  // Inside a code block Enter is the block's next line (Slack, Discord): read from this state, never from a
  // selection event that lands a task late, so a fast burst ("```npm ci⏎npm run build") keeps its line break;
  // ⌘/Ctrl+Enter or a closing ``` line sends.
  const submitOnEnter: Command = (state, _d, v) => {
    if (!o.submitOnEnter || !o.onSubmit || v?.composing) return false;
    if (state.selection.$from.parent.type.spec.code) return false;
    o.onSubmit();
    return true;
  };
  // In a chat box, ``` already made the block and put the caret on its first line: the Enter a Markdown fence
  // would need adds no blank line above the code (Slack, Discord). The empty block keeps the key.
  const openedFence: Command = (state, _d, v) => {
    if (!o.submitOnEnter || !o.onSubmit || v?.composing || !editable) return false;
    const { $from, empty } = state.selection;
    return empty && !!$from.parent.type.spec.code && $from.parent.content.size === 0;
  };
  // A new line in the code block, where the caret is (Shift+Enter in a chat box: always a new line, never a send).
  const codeNewline: Command = (state, dispatch) => {
    const { $from } = state.selection;
    if (!$from.parent.type.spec.code || !editable) return false;
    if (dispatch) dispatch(state.tr.insertText('\n').scrollIntoView());
    return true;
  };
  // Out of a code block (Notion, GitHub): Enter on its empty last line leaves it for a new paragraph below (the
  // empty line goes); ArrowDown at the end of a code block the document ends with makes that paragraph too.
  const atCodeEnd = (state: EditorState) => {
    const { $from, empty } = state.selection;
    return empty && !!$from.parent.type.spec.code && $from.parentOffset === $from.parent.content.size ? $from : null;
  };
  const leaveCode: Command = (state, dispatch) => {
    const $from = atCodeEnd(state);
    if (!$from || !editable || !$from.parent.textContent.endsWith('\n')) return false;
    if (dispatch) {
      const tr = state.tr.delete($from.pos - 1, $from.pos);
      const after = tr.mapping.map($from.after());
      tr.insert(after, N.paragraph.create());
      dispatch(tr.setSelection(TextSelection.create(tr.doc, after + 1)).scrollIntoView());
    }
    return true;
  };
  const leaveCodeDown: Command = (state, dispatch, v) => {
    const $from = atCodeEnd(state);
    if (!$from || !editable || $from.after() !== state.doc.content.size) return false;
    return exitCode(state, dispatch, v);
  };
  // A closing fence typed as the code block's last line ("```" or "~~~" alone): Enter takes the line away and ends
  // the block, as the Markdown it stands for would. In a chat box that Enter sends (Slack, Discord); in a
  // document the caret goes to a new paragraph below.
  const closeFence: Command = (state, dispatch, v) => {
    const $from = atCodeEnd(state);
    if (!$from || !editable || v?.composing) return false;
    const text = $from.parent.textContent;
    const m = /\n(`{3,}|~{3,})[ \t]*$/.exec(text);
    if (!m) return false;
    if (!dispatch) return true;
    const tr = state.tr.delete($from.pos - (text.length - m.index), $from.pos);
    if (o.submitOnEnter && o.onSubmit) {
      dispatch(tr);
      if (collab) flushMirror();
      o.onSubmit();
      return true;
    }
    const after = tr.mapping.map($from.after());
    tr.insert(after, N.paragraph.create());
    dispatch(tr.setSelection(TextSelection.create(tr.doc, after + 1)).scrollIntoView());
    return true;
  };
  const keys: Record<string, Command> = {
    'Mod-z': chainCommands(undoInputRule, undoCmd),
    'Mod-y': redoCmd,
    'Mod-Shift-z': redoCmd,
    'Mod-b': toggleMark(M.strong),
    'Mod-i': toggleMark(M.em),
    'Mod-Shift-x': toggleMark(M.strike),
    'Mod-e': toggleMark(M.code),
    // No underline in Markdown: the browser's own would make a <u> the document cannot keep.
    'Mod-u': () => { if (editable) o.onUnderlineRequest?.(); return true; },
    'Mod-k': () => { if (!editable) return false; o.onLinkRequest?.(); return true; },
    'Mod-Alt-0': setStyle('paragraph'),
    'Mod-Alt-1': setStyle('heading1'),
    'Mod-Alt-2': setStyle('heading2'),
    'Mod-Alt-3': setStyle('heading3'),
    'Mod-Shift-7': setList('ordered'),
    'Mod-Shift-8': setList('bullet'),
    'Mod-Shift-9': setList('task'),
    'Mod-Alt-Enter': toggleCheck,
    'Mod-]': sinkListItem(N.list_item),
    'Mod-[': liftListItem(N.list_item),
    // Submits where there is a submit; otherwise, in a checklist item, ticks it (as Quip and Notion do).
    // In a code block (no submit): leaves it, as Shift+Enter does.
    'Mod-Enter': (st, d, v) => { if (o.onSubmit) { o.onSubmit(); return true; } return exitCode(st, d, v) || toggleCheck(st, d); },
    'Alt-Enter': (state, _d, v) => {
      // In recognised words: their menu (as the menu key). In a link: open it.
      const e = state.selection.empty ? entityAt(state, state.selection.from) : null;
      if (e && v && o.onEntityMenu) { const c = engineCoords(v, e.from); o.onEntityMenu({ x: Math.round(c?.left ?? 0), y: Math.round(c?.bottom ?? 0), entity: e }); return true; }
      const l = linkAt(state); if (!l) return false; o.onOpenLink?.(l.href); return true;
    },
    'Alt-F10': () => { o.onFocusToolbar?.(); return !!o.onFocusToolbar; },
    'Mod-Alt-m': () => !!o.onCommand?.('comment'),
    'Mod-Alt-.': () => !!o.onCommand?.('next-comment'),
    'Mod-Alt-,': () => !!o.onCommand?.('prev-comment'),
    'Mod-Shift-h': () => !!o.onCommand?.('find'),
    // A document's own find (Google Docs, Word); in a field the browser's stays (the shell says no).
    'Mod-f': () => !!o.onCommand?.('find-page'),
    'Mod-/': () => !!o.onCommand?.('help'),
    'Shift-F10': (_s, _d, v) => openMenuAtCaret(v),
    ContextMenu: (_s, _d, v) => openMenuAtCaret(v),
    Enter: chainCommands(closeFence, openedFence, submitOnEnter, leaveCode, editSource, describe, splitItem),
    // With Enter submitting, Shift+Enter is the new line Enter would have made (a list's next item, a new paragraph),
    // and in a code block the block's next line: in a chat box Shift+Enter is always a new line (Slack, Teams).
    'Shift-Enter': (st, d, v) => (o.submitOnEnter && o.onSubmit ? chainCommands(codeNewline, editSource, splitItem, splitBlock)(st, d, v) : chainCommands(exitCode, hardBreak)(st, d, v)),
    Backspace: chainCommands(undoInputRule, backspaceInItem, selectSourceBeside(-1)),
    Delete: selectSourceBeside(1),
    ArrowDown: chainCommands(cellArrow(1), leaveCodeDown),
    ArrowUp: cellArrow(-1),
    Tab: tab,
    'Shift-Tab': shiftTab,
  };

  // While focus is in the link popover (or anywhere else), the selected words
  // stay shaded, as in Google Docs: people see what the link will cover.
  const heldPlugin = new Plugin({
    props: {
      decorations(state) {
        const sel = state.selection;
        if (focused || sel.empty || !(sel instanceof TextSelection)) return null;
        return DecorationSet.create(state.doc, [Decoration.inline(sel.from, sel.to, { class: 'strata-md-rich-held' })]);
      },
    },
  });

  const placeholderPlugin = new Plugin({
    props: {
      decorations(state) {
        // An empty doc, or a title over one empty line (a new document): the hint sits on the empty line. A title
        // alone (a new document as seeded) shows the hint as the line under it, a ghost that is not in the text, to
        // someone who can write (a reader of an empty doc is not told to start writing).
        const d = state.doc;
        if (!placeholder || d.childCount > 2) return null;
        if (editable && d.childCount === 1 && d.firstChild!.type.name === 'heading' && d.firstChild!.attrs.level === 1 && d.firstChild!.content.size > 0) {
          return DecorationSet.create(d, [Decoration.widget(d.content.size, () => {
            const el = document.createElement('p');
            el.className = 'strata-md-rich-ghost';
            el.setAttribute('aria-hidden', 'true');
            el.setAttribute('contenteditable', 'false');
            el.textContent = placeholder;
            return el;
          }, { side: 1, key: `ghost:${placeholder}`, ignoreSelection: true })]);
        }
        if (d.childCount === 2 && d.firstChild!.type.name !== 'heading') return null;
        const last = d.lastChild!;
        if (!last.isTextblock || last.type.name === 'heading' && d.childCount === 2 || last.content.size > 0) return null;
        const from = d.content.size - last.nodeSize;
        return DecorationSet.create(d, [Decoration.node(from, d.content.size, { class: 'strata-md-rich-empty', 'data-placeholder': placeholder })]);
      },
    },
  });

  /** Where the space after a just-picked mention ends (-1: none). */
  let spaceAfterMention = -1;
  const behaviour = new Plugin({
    props: {
      // A mention is picked with a space after it: the space typed next is that one, not a second.
      handleTextInput(v, from, to, text) {
        const at = spaceAfterMention;
        spaceAfterMention = -1;
        if (text !== ' ' || from !== to || from !== at) return false;
        const $at = v.state.doc.resolve(from);
        const before = $at.nodeBefore;
        if (!before?.isText || !before.text!.endsWith(' ') || v.state.doc.resolve(from - 1).nodeBefore?.type !== N.mention) return false;
        return true;
      },
      handleKeyDown(_v, e) {
        if (e.key === 'Escape') { escaped = true; return false; }
        if (e.key !== 'Tab' && e.key !== 'Shift') escaped = false;
        plainPaste = (e.key === 'v' || e.key === 'V') && e.shiftKey && (e.metaKey || e.ctrlKey);
        return false;
      },
      transformPastedHTML: (html) => cleanPastedHtml(html, (src) => o.pictureAllowed(src)),
      handlePaste(v, e, slice) {
        const plain = plainPaste;
        plainPaste = false;
        const data = (e as ClipboardEvent | undefined)?.clipboardData ?? null;
        const text = data?.getData('text/plain') ?? '';
        const html = data?.getData('text/html') ?? '';
        const files = Array.from(data?.files ?? []).filter((f) => /^image\//.test(f.type));
        const { state } = v;
        if (files.length && !html) {
          if (o.onUploadImage && editable) insertPictures(files);
          return true;
        }
        if (state.selection.$from.parent.type.spec.code) return false;
        // The app's own reading of the text (an app address to a chip): Markdown in its place.
        const given = !plain && text && editable ? o.onPasteText?.(text) : null;
        if (typeof given === 'string') {
          const doc = parseFragment(given);
          v.dispatch(state.tr.replaceSelection(fitted(state, Slice.maxOpen(doc.content))).scrollIntoView());
          return true;
        }
        const url = pastedUrl(text);
        // A picture's address on its own, from a place pictures may come from: the picture, asking for its words.
        if (url && !plain && !html && state.selection.empty && editable && looksLikePicture(url) && o.pictureAllowed(url)) {
          addPictureByAddress(v, url, state.selection.from);
          return true;
        }
        if (url && safeHref(url)) {
          if (!state.selection.empty) {
            v.dispatch(state.tr.addMark(state.selection.from, state.selection.to, M.link.create({ href: url })));
            return true;
          }
          if (!html || plain) {
            v.dispatch(state.tr.replaceSelectionWith(schema.text(url, [M.link.create({ href: url })]), false).removeStoredMark(M.link));
            return true;
          }
        }
        // Mod+Shift+V ("paste without formatting"): the words only, a paragraph per line.
        if (plain && text) {
          const lines = text.replace(/\r\n?/g, '\n').replace(/\n+$/, '').split('\n');
          const content = lines.length === 1
            ? Fragment.from(lines[0] ? schema.text(lines[0]) : [])
            : Fragment.from(lines.map((l) => N.paragraph.create(null, l ? schema.text(l) : null)));
          v.dispatch(state.tr.replaceSelection(fitted(state, new Slice(content, lines.length === 1 ? 0 : 1, lines.length === 1 ? 0 : 1))).scrollIntoView());
          return true;
        }
        // Markdown copied as text (an editor, a chat, a terminal): read as Markdown. A code editor's HTML is only colours.
        const structural = /<(h[1-6]|ul|ol|li|table|strong|b|em|i|a|blockquote|img)\b/i.test(html);
        const fromCode = !!data && Array.from(data.types ?? []).includes('vscode-editor-data');
        if (!plain && text && (!html || fromCode || !structural) && looksLikeMarkdown(text)) {
          const doc = parseFragment(text);
          v.dispatch(state.tr.replaceSelection(fitted(state, Slice.maxOpen(doc.content))).scrollIntoView());
          return true;
        }
        if (isInTable(state) && slice.content.childCount > 0) {
          v.dispatch(state.tr.replaceSelection(fitted(state, slice)).scrollIntoView());
          return true;
        }
        return false;
      },
      handleDrop(v, e) {
        const files = Array.from((e as DragEvent).dataTransfer?.files ?? []).filter((f) => /^image\//.test(f.type));
        if (!files.length) {
          // A picture dragged from another page by its address: drawn only from a place pictures may come from.
          const list = (e as DragEvent).dataTransfer?.getData('text/uri-list') ?? '';
          const url = list.split(/\r?\n/).find((l) => l && !l.startsWith('#'))?.trim() ?? '';
          if (!url || !looksLikePicture(url) || !editable) return false;
          e.preventDefault();
          if (!o.pictureAllowed(url)) return true;
          const at = v.posAtCoords({ left: (e as DragEvent).clientX, top: (e as DragEvent).clientY });
          addPictureByAddress(v, url, at?.pos ?? v.state.selection.from);
          return true;
        }
        e.preventDefault();
        if (!o.onUploadImage || !editable) return true;
        const at = v.posAtCoords({ left: (e as DragEvent).clientX, top: (e as DragEvent).clientY });
        insertPictures(files, at?.pos);
        return true;
      },
      // A click on recognised words opens their menu (the caret lands there too, so Escape leaves it in them).
      handleClick(v, pos, e) {
        if (!o.onEntityMenu || e.button !== 0 || e.shiftKey || e.metaKey || e.ctrlKey || e.altKey) return false;
        if (!(e.target as Element | null)?.closest?.('.strata-md-entity')) return false;
        const hit = entityAt(v.state, pos);
        if (!hit) return false;
        o.onEntityMenu({ x: e.clientX, y: e.clientY, entity: hit });
        return false;
      },
      handleDOMEvents: {
        // Read-only, the keymaps are off (ProseMirror runs them only when editable): recognised words still open
        // their menu from the keyboard.
        keydown: (v, e) => {
          if (editable || !o.onEntityMenu) return false;
          const menuKey = (e.key === 'Enter' && e.altKey) || e.key === 'ContextMenu' || (e.key === 'F10' && e.shiftKey);
          const hit = menuKey && v.state.selection.empty ? entityAt(v.state, v.state.selection.from) : null;
          if (!hit) return false;
          e.preventDefault();
          const c = engineCoords(v, hit.from);
          o.onEntityMenu({ x: Math.round(c?.left ?? 0), y: Math.round(c?.bottom ?? 0), entity: hit });
          return true;
        },
        focus: (v) => { focused = true; v.dispatch(v.state.tr.setMeta(SILENT, true)); emit(); return false; },
        blur: (v) => { focused = false; v.dispatch(v.state.tr.setMeta(SILENT, true)); emit(); return false; },
        // The kit's menu on a right-click; with Shift held, the browser's own (spelling suggestions live there).
        contextmenu: (v, e) => {
          const me = e as MouseEvent;
          if (!o.onContextMenu || me.shiftKey) return false;
          let hit: ReturnType<typeof v.posAtCoords> = null;
          // A page without layout (or a point off the text) keeps the selection as it is.
          try { hit = v.posAtCoords({ left: me.clientX, top: me.clientY }); } catch { hit = null; }
          const st = v.state;
          if (hit) {
            const inside = !st.selection.empty && hit.pos >= st.selection.from && hit.pos <= st.selection.to;
            const node = hit.inside >= 0 ? st.doc.nodeAt(hit.inside) : null;
            if (node && (node.type === N.image || node.type === N.mention)) v.dispatch(st.tr.setSelection(NodeSelection.create(st.doc, hit.inside)));
            else if (!inside) v.dispatch(st.tr.setSelection(TextSelection.near(st.doc.resolve(hit.pos))));
          }
          me.preventDefault();
          o.onContextMenu({ x: me.clientX, y: me.clientY, target: targetOf(v.state) });
          return true;
        },
      },
    },
  });

  /** In a table cell, block content flattens to one line (a space between blocks). */
  function fitted(state: EditorState, slice: Slice): Slice {
    if (!isInTable(state)) return slice;
    let hasBlock = false;
    slice.content.forEach((n) => { if (n.isBlock) hasBlock = true; });
    if (!hasBlock) return slice;
    const inline: PMNode[] = [];
    slice.content.descendants((n) => {
      if (n.isTextblock) {
        if (inline.length && n.content.size) inline.push(schema.text(' '));
        n.content.forEach((c) => { if (c.type !== N.hard_break) inline.push(c); else inline.push(schema.text(' ')); });
        return false;
      }
      if (n.type === N.image) { inline.push(n); return false; }
      return true;
    });
    return new Slice(Fragment.fromArray(inline), 0, 0);
  }

  /** A picture by its address, waiting for its description (the shell asks for it). */
  function addPictureByAddress(v: EditorView, url: string, at: number) {
    const tr = v.state.tr.setSelection(TextSelection.near(v.state.doc.resolve(Math.max(0, Math.min(at, v.state.doc.content.size)))));
    const pos = tr.selection.from;
    tr.replaceSelectionWith(N.image.create({ src: url, alt: '', status: 'describe' }), false);
    const placed = tr.doc.nodeAt(pos)?.type === N.image ? pos : tr.mapping.map(pos, -1);
    if (tr.doc.nodeAt(placed)?.type === N.image) tr.setSelection(NodeSelection.create(tr.doc, placed));
    v.dispatch(tr.scrollIntoView());
    o.onPictureAdded?.(placed);
  }

  let state = EditorState.create({
    // Each block's id from the start (editing with others, the shared document brings its own).
    doc: collab ? parsed.doc : assignBlockIds(parsed.doc),
    plugins: [
      // First: an open picker takes ↑ ↓ Enter Tab and Escape before the lists, the tables and the history do.
      suggestPlugin(() => o.triggers ?? [], (key) => !!o.onSuggestKey?.(key)),
      autoformat(),
      keymap(keys),
      keymap(baseKeymap),
      behaviour,
      placeholderPlugin,
      heldPlugin,
      // Editing with others: the binding, the others' carets and each person's own undo, in the history's place.
      ...(collab ? collab.plugins : [history()]),
      // Stable block ids: given as this person splits, pastes or copies blocks, never to the others' changes.
      blockIdsPlugin({ isRemote: collab?.isRemote }),
      dropCursor(),
      gapCursor(),
      tableEditing(),
      commentsPlugin(),
      trackPlugin(),
      findPlugin(),
      recognizePlugin(() => o.recognize?.() ?? { recognizers: [], on: false }),
      // Last: an Escape nothing above took is free for the box holding the editor (escape.ts).
      new Plugin({ props: { handleKeyDown: (_v, e) => { if (e.key === 'Escape') markEscapeFree(e); return false; } } }),
    ],
  });

  let lastState = '';
  function emit() {
    if (!o.onState) return;
    const s = snapshot();
    const key = JSON.stringify(s);
    if (key === lastState) return;
    lastState = key;
    o.onState(s);
  }
  function snapshot(): RichState {
    const st = view.state;
    const list = listAround(st);
    const source = st.selection instanceof NodeSelection && st.selection.node.type === N.source_block
      ? { pos: st.selection.from, source: st.selection.node.attrs.source as string } : null;
    const ok = (c: Command) => editable && !!c(st);
    return {
      focused,
      marks: { bold: markActive(st, M.strong), italic: markActive(st, M.em), strike: markActive(st, M.strike), code: markActive(st, M.code) },
      style: styleOf(st),
      list: listKind(list?.node ?? null),
      can: {
        indent: ok(sinkListItem(N.list_item)),
        outdent: ok(liftListItem(N.list_item)),
        undo: editable && (collab ? collab.undoDepth(st) : undoDepth(st)) > 0,
        redo: editable && (collab ? collab.redoDepth(st) : redoDepth(st)) > 0,
        marks: editable && !st.selection.$from.parent.type.spec.code,
        link: editable && !st.selection.$from.parent.type.spec.code,
        table: ok(insertTable),
        picture: editable && !st.selection.$from.parent.type.spec.code,
        divider: ok(insertDivider),
        list: editable && !isInTable(st) && !st.selection.$from.parent.type.spec.code,
        style: editable && !isInTable(st),
      },
      inTable: isInTable(st),
      link: linkAt(st),
      picture: pictureAt(st),
      source,
      unsaved: unsavedIn(st.doc),
      threads: commentRanges(st).filter((r) => st.selection.from >= r.from && st.selection.from <= r.to).map((r) => r.id),
      selected: st.selection instanceof TextSelection && !st.selection.empty && st.doc.textBetween(st.selection.from, st.selection.to, ' ', ' ').trim()
        ? { from: st.selection.from, to: st.selection.to } : null,
      count: o.count ? countOf(st.doc, o.countTitle !== false) : null,
      headings: headingsOf(st.doc),
      entity: st.selection.empty ? entityAt(st, st.selection.from) : null,
    };
  }
  let headDoc: PMNode | null = null;
  let headMemo: RichHeading[] = [];
  function headingsOf(doc: PMNode) {
    if (doc === headDoc) return headMemo;
    const out: RichHeading[] = [];
    // Top-level headings only: a heading in a quote or a list is not a section.
    doc.forEach((n, pos) => {
      const level = n.type === N.heading ? n.attrs.level as number : 0;
      const text = level ? n.textContent.trim() : '';
      if (level >= 1 && level <= 3 && text) out.push({ level: level as 1 | 2 | 3, text, pos });
    });
    headDoc = doc;
    headMemo = out;
    return out;
  }
  let countDoc: PMNode | null = null;
  let countMemo = { words: 0, characters: 0 };
  let countWithTitle = true;
  function countOf(doc: PMNode, withTitle: boolean) {
    if (doc === countDoc && withTitle === countWithTitle) return countMemo;
    const first = doc.firstChild;
    const titled = !withTitle && first?.type.name === 'heading' && first.attrs.level === 1;
    const t = textModel(titled ? doc.copy(doc.content.cut(first!.nodeSize)) : doc).text;
    countDoc = doc;
    countWithTitle = withTitle;
    // Pictures are neither words nor characters.
    countMemo = { words: (t.split(OBJECT).join(' ').match(/\S+/g) ?? []).length, characters: [...t.replace(/[\n\ufffc]/g, '')].length };
    return countMemo;
  }
  let lastSuggest: SuggestState | null = null;
  function emitSuggest() {
    const s = suggestKey.getState(view.state) ?? null;
    if (s === lastSuggest || (s && lastSuggest && s.from === lastSuggest.from && s.to === lastSuggest.to && s.query === lastSuggest.query)) return;
    lastSuggest = s;
    o.onSuggest?.(s ? { ...s, at: engineCoords(view, s.from) } : null);
  }
  let unsavedDoc: PMNode | null = null;
  let unsavedCount = 0;
  function unsavedIn(doc: PMNode) {
    if (doc === unsavedDoc) return unsavedCount;
    let n = 0;
    doc.descendants((node) => { if (node.type === N.image && (node.attrs.status === 'describe' || node.attrs.status === 'uploading')) n++; return node.isTextblock ? node.childCount > 0 : true; });
    unsavedDoc = doc;
    unsavedCount = n;
    return n;
  }

  /** Threads the last `setComments` found no words for. */
  let lostComments = 0;
  let built = false;
  const view: EditorView = new EditorView(o.parent, {
    state,
    attributes: o.attributes,
    editable: () => editable,
    // A copy or a drag writes a picture only where it may be requested: an `<img>` made in this document loads,
    // even off the page, so a picture from elsewhere goes out as its words.
    clipboardSerializer: (() => {
      const base = DOMSerializer.fromSchema(schema);
      return new DOMSerializer({
        ...base.nodes,
        image: (n: PMNode) => (n.attrs.src && o.pictureAllowed(String(n.attrs.src))
          ? base.nodes.image(n)
          : (() => { const t = document.createElement('span'); t.textContent = String(n.attrs.alt ?? ''); return t; })()),
      }, base.marks);
    })(),
    nodeViews: {
      list_item: (node, v, getPos) => new ItemView(node, v, getPos),
      image: (node, _v, getPos) => new PictureView(node, getPos, (h, r) => o.mountImage(h, r), (u) => (u ? previews.get(u) ?? null : null)),
      source_block: (node, _v, getPos) => new SourceView(node, getPos, () => o.onEditSource, o.sourceButtonClass),
      ...(o.mountMention ? { mention: (node: PMNode) => new MentionView(node, (h, r) => o.mountMention!(h, r)) } : {}),
    },
    dispatchTransaction(this: EditorView, given) {
      if (!built) {
        // The binding draws the shared text while the view is being made (`view` is not yet assigned): taken as
        // is, and mirrored if it is not the value this editor was given.
        state = this.state.apply(given);
        this.updateState(state);
        if (given.docChanged && collab) { dirty = true; mirrorTimer = setTimeout(flushMirror, collab.mirrorDelay); }
        return;
      }
      // The binding's delayed bookkeeping can arrive after the editor is gone.
      if (view.isDestroyed) return;
      // A change from the others redraws the whole text; as the smallest replace, everything placed in it maps through.
      const tr = collab ? collab.narrow(given, view.state) : given;
      const hadComments = commentRanges(view.state).length > 0;
      const hadEntities = entitiesOf(view.state);
      state = view.state.apply(tr);
      view.updateState(state);
      if (tr.docChanged && !tr.getMeta(SILENT)) {
        dirty = true;
        if (collab) {
          // The shared document is the truth; the value is its mirror, sent once the writing pauses (any side's).
          if (mirrorTimer) clearTimeout(mirrorTimer);
          mirrorTimer = setTimeout(flushMirror, collab.mirrorDelay);
        } else {
          const v = current();
          if (v !== last) { last = v; o.onChange(v); }
        }
      }
      // The last highlight deleted is a move too: its thread becomes "Unanchored".
      // A thread with no words in the text yet (deleted, unanchored) may get them back (Undo, a paste).
      if (tr.docChanged && (hadComments || lostComments > 0 || commentRanges(state).length)) o.onCommentsMoved?.();
      if (entitiesOf(state) !== hadEntities) o.onEntitiesChange?.();
      emitSuggest();
      emit();
    },
  });

  built = true;

  function flushMirror() {
    if (mirrorTimer) { clearTimeout(mirrorTimer); mirrorTimer = null; }
    if (view.isDestroyed) return;
    const v = current();
    if (v !== last) { last = v; o.onChange(v); }
  }

  // The view from its element (as CodeMirror's `EditorView.findFromDOM`): for the shell's tests and devtools.
  Object.defineProperty(view.dom, RICH_VIEW, { value: view, configurable: true });

  function findUpload(id: string): { pos: number; node: PMNode } | null {
    let found: { pos: number; node: PMNode } | null = null;
    view.state.doc.descendants((n, pos) => {
      if (found) return false;
      if (n.type === N.image && n.attrs.upload === id) { found = { pos, node: n }; return false; }
      return true;
    });
    return found;
  }

  function insertPictures(files: readonly File[], at?: number) {
    const upload = o.onUploadImage;
    const pics = files.filter((f) => /^image\//.test(f.type));
    if (!upload || !pics.length || !editable) return;
    const tr = view.state.tr;
    if (at != null) tr.setSelection(TextSelection.near(tr.doc.resolve(Math.max(0, Math.min(at, tr.doc.content.size)))));
    const made = pics.map((file) => {
      const id = `upload-${++seq}`;
      let preview: string | null = null;
      try { preview = typeof URL !== 'undefined' && URL.createObjectURL ? URL.createObjectURL(file) : null; } catch { preview = null; }
      // The preview stays in this browser (kept by the upload's id): the text, shared or stored, never holds a `blob:`.
      if (preview) previews.set(id, preview);
      tr.replaceSelectionWith(N.image.create({ upload: id, status: 'uploading', alt: '' }), false);
      return { id, file };
    });
    view.dispatch(tr.scrollIntoView());
    for (const m of made) {
      const onProgress = (fraction: number) => progress(m.id, fraction);
      upload(m.file, { onProgress }).then(
        (r) => {
          const at = r && typeof (r as { url?: unknown }).url === 'string' ? (r as { url: string }).url : r && typeof (r as { src?: unknown }).src === 'string' ? (r as { src: string }).src : null;
          settle(m.id, at, r && typeof r.alt === 'string' ? r.alt : '');
        },
        () => settle(m.id, null, ''),
      );
    }
  }
  /** An upload's progress, drawn on its picture (not a step in the history, not a change to the value). */
  function progress(id: string, fraction: number) {
    const f = findUpload(id);
    if (!f || f.node.attrs.status !== 'uploading' || !Number.isFinite(fraction)) return;
    const next = Math.round(Math.max(0, Math.min(1, fraction)) * 100) / 100;
    if (next === f.node.attrs.progress) return;
    view.dispatch(view.state.tr.setNodeMarkup(f.pos, undefined, { ...f.node.attrs, progress: next }).setMeta('addToHistory', false).setMeta(SILENT, true));
  }
  function settle(id: string, src: string | null, alt: string) {
    const f = findUpload(id);
    if (!f) return;
    const ok = !!src && o.pictureAllowed(src);
    const tr = view.state.tr.setNodeMarkup(f.pos, undefined, {
      ...f.node.attrs, src: ok ? src : '', alt: ok ? alt.trim() : '', status: ok ? 'describe' : 'failed', upload: ok ? null : id, progress: null,
    });
    tr.setMeta('addToHistory', false);
    view.dispatch(tr);
    if (ok) {
      view.dispatch(view.state.tr.setSelection(NodeSelection.create(view.state.doc, f.pos)));
      o.onPictureUploaded?.(f.pos);
    }
  }

  const engine: RichEngine = {
    dom: view.dom as HTMLElement,
    view,
    value: current,
    setValue(value) {
      if (value === current()) { last = value; return; }
      // Editing with others, the shared document is the truth: a value from outside seeds it once (the shell) and is
      // otherwise the mirror coming back, never a replacement (that would undo everyone's edits since).
      if (collab) return;
      ({ lf, out } = lineBreaks(value));
      parsed = parseMarkdown(lf);
      last = value;
      dirty = false;
      const sel = view.state.selection;
      // A new value keeps the ids of the blocks it did not change (and of a changed block where it stood).
      state = EditorState.create({ doc: assignBlockIds(carryBlockIds(view.state.doc, parsed.doc)), plugins: view.state.plugins });
      const size = state.doc.content.size;
      try {
        state = state.apply(state.tr.setSelection(TextSelection.near(state.doc.resolve(Math.min(sel.from, size)))).setMeta(SILENT, true));
      } catch { /* the start is fine */ }
      view.updateState(state);
      emit();
    },
    focus(at) {
      if (at === 'end' && !view.isDestroyed) view.dispatch(view.state.tr.setSelection(Selection.atEnd(view.state.doc)));
      view.focus();
    },
    destroy() {
      if (mirrorTimer) flushMirror();
      view.destroy();
      for (const b of previews.values()) { try { URL.revokeObjectURL(b); } catch { /* not a blob */ } }
    },
    update(next) { o = next; },
    setAttributes(a) { view.setProps({ attributes: a }); },
    setEditable(e, locked) {
      editable = e && !locked;
      view.setProps({ editable: () => editable });
      view.dom.querySelectorAll('.strata-md-rich-check').forEach((b) => { if (editable) b.removeAttribute('aria-readonly'); else b.setAttribute('aria-readonly', 'true'); });
      emit();
    },
    setPlaceholder(p) {
      // Unchanged: no transaction (one landing mid-typing would be a step the history and the pickers see).
      if ((p ?? '') === placeholder) return;
      placeholder = p ?? '';
      view.dispatch(view.state.tr.setMeta(SILENT, true));
    },
    run(cmd) {
      if (!editable && cmd !== 'undo') return false;
      const c = cmd === 'undo' ? undoCmd : cmd === 'redo' ? redoCmd : commandFor(cmd);
      const done = c(view.state, view.dispatch, view);
      view.focus();
      return done;
    },
    can(cmd) { return editable && !!(cmd === 'undo' ? undoCmd : cmd === 'redo' ? redoCmd : commandFor(cmd))(view.state); },
    state: snapshot,
    selection() {
      const { from, to } = view.state.selection;
      return { from, to, text: view.state.doc.textBetween(from, to, ' ') };
    },
    setLink(from, to, text, href) {
      const st = view.state;
      const mark = M.link.create({ href });
      const tr = st.tr;
      const words = text || href;
      if (from === to || st.doc.textBetween(from, to) !== words) {
        const marks = st.doc.resolve(from).marks().filter((m) => m.type !== M.link);
        tr.replaceWith(from, to, schema.text(words, [...marks, mark]));
        to = from + words.length;
      } else {
        tr.removeMark(from, to, M.link).addMark(from, to, mark);
      }
      tr.setSelection(TextSelection.create(tr.doc, to)).removeStoredMark(M.link);
      view.dispatch(tr.scrollIntoView());
      view.focus();
    },
    removeLink(from, to) {
      view.dispatch(view.state.tr.removeMark(from, to, M.link));
      view.focus();
    },
    insertPictures,
    insertPicture(attrs, at) {
      if (!editable || !o.pictureAllowed(attrs.src)) return;
      const tr = view.state.tr;
      if (at != null) tr.setSelection(TextSelection.near(tr.doc.resolve(Math.max(0, Math.min(at, tr.doc.content.size)))));
      const pos = tr.selection.from;
      tr.replaceSelectionWith(N.image.create({ src: attrs.src, alt: attrs.alt, title: attrs.title }), false);
      const placed = tr.doc.nodeAt(pos)?.type === N.image ? pos : tr.mapping.map(pos, -1);
      if (tr.doc.nodeAt(placed)?.type === N.image) tr.setSelection(NodeSelection.create(tr.doc, placed));
      view.dispatch(tr.scrollIntoView());
      view.focus();
    },
    entities() {
      const m = textModel(view.state.doc);
      return entitiesOf(view.state).map((e) => ({ ...e, start: m.offsetAt(e.from), end: m.offsetAt(e.to) }));
    },
    ignoreEntity(id) {
      view.dispatch(ignoreMeta(view.state.tr, id).setMeta(SILENT, true));
    },
    chipEntity(id, chip) {
      const e = entitiesOf(view.state).find((x) => x.id === id && !x.chip);
      if (!e || !editable) return false;
      const ref = mentionOf(chip.href, { anchors: true });
      const safe = safeHref(chip.href);
      if (!ref && !safe) return false;
      const marks = view.state.doc.resolve(e.from).marks().filter((k) => k.type !== M.link && k.type !== M.code);
      const node = ref
        ? N.mention.create({ kind: ref.kind, id: ref.id, anchor: ref.anchor ?? '', label: chip.label })
        : schema.text(chip.label, [...marks, M.link.create({ href: chip.href })]);
      const tr = view.state.tr.replaceWith(e.from, e.to, node);
      tr.setSelection(TextSelection.near(tr.doc.resolve(e.from + node.nodeSize)));
      view.dispatch(tr);
      view.focus();
      return true;
    },
    rescanEntities() {
      view.dispatch(rescanMeta(view.state.tr).setMeta(SILENT, true));
    },
    updatePicture(pos, attrs) {
      const n = view.state.doc.nodeAt(pos);
      if (!n || n.type !== N.image || !editable) return;
      if (attrs.src != null && !o.pictureAllowed(attrs.src)) return;
      const tr = view.state.tr.setNodeMarkup(pos, undefined, { ...n.attrs, ...attrs });
      tr.setSelection(NodeSelection.create(tr.doc, pos));
      view.dispatch(tr);
    },
    describePicture(pos, alt, title) {
      const n = view.state.doc.nodeAt(pos);
      if (!n || n.type !== N.image) return;
      const blob = (n.attrs.upload && previews.get(n.attrs.upload)) || n.attrs.preview;
      if (blob) { try { URL.revokeObjectURL(blob); } catch { /* not a blob */ } }
      if (n.attrs.upload) previews.delete(n.attrs.upload);
      const tr = view.state.tr.setNodeMarkup(pos, undefined, { ...n.attrs, alt, title, status: null, preview: null, upload: null });
      tr.setSelection(TextSelection.near(tr.doc.resolve(pos + 1)));
      view.dispatch(tr);
      view.focus();
    },
    collapse() {
      const { selection } = view.state;
      if (!selection.empty) view.dispatch(view.state.tr.setSelection(TextSelection.near(view.state.doc.resolve(selection.to))));
    },
    goTo(pos) {
      const n = view.state.doc.nodeAt(pos);
      if (!n) return;
      view.dispatch(view.state.tr.setSelection(TextSelection.near(view.state.doc.resolve(pos + 1))).setMeta(SILENT, true));
      // The heading at the top of the view (as an outline does), not just into it.
      const dom = view.nodeDOM(pos);
      if (dom instanceof HTMLElement) {
        const box = view.dom;
        if (box.scrollHeight > box.clientHeight) box.scrollTop += dom.getBoundingClientRect().top - box.getBoundingClientRect().top - 8;
        else if (typeof dom.scrollIntoView === 'function') dom.scrollIntoView({ block: 'start' });
      }
      view.focus();
    },
    blockBoxes() {
      const out: ({ top: number; bottom: number } | null)[] = [];
      view.state.doc.forEach((_n, offset) => {
        const dom = view.nodeDOM(offset);
        if (dom instanceof HTMLElement) { const r = dom.getBoundingClientRect(); out.push({ top: r.top, bottom: r.bottom }); } else out.push(null);
      });
      return out;
    },
    revealBlock(index, smooth) {
      const doc = view.state.doc;
      if (!Number.isInteger(index) || index < 0 || index >= doc.childCount) return false;
      let offset = 0;
      for (let i = 0; i < index; i += 1) offset += doc.child(i).nodeSize;
      const dom = view.nodeDOM(offset);
      if (!(dom instanceof HTMLElement)) return false;
      const box = view.dom;
      const behavior: ScrollBehavior = smooth ? 'smooth' : 'auto';
      if (box.scrollHeight > box.clientHeight) {
        const top = box.scrollTop + dom.getBoundingClientRect().top - box.getBoundingClientRect().top - 8;
        if (smooth && typeof box.scrollTo === 'function') box.scrollTo({ top, behavior }); else box.scrollTop = top;
      } else if (typeof dom.scrollIntoView === 'function') dom.scrollIntoView({ block: 'start', behavior });
      return true;
    },
    caretAfter(pos) {
      const n = view.state.doc.nodeAt(pos);
      if (!n) return;
      view.dispatch(view.state.tr.setSelection(TextSelection.near(view.state.doc.resolve(pos + n.nodeSize))).setMeta(SILENT, true));
      view.focus();
    },
    removeAt(pos) {
      const n = view.state.doc.nodeAt(pos);
      if (!n) return;
      view.dispatch(view.state.tr.delete(pos, pos + n.nodeSize));
      view.focus();
    },
    replaceSource(pos, markdown) {
      const n = view.state.doc.nodeAt(pos);
      if (!n || n.type !== N.source_block) return;
      const doc = parseFragment(markdown);
      const content: PMNode[] = [];
      doc.forEach((c) => { if (!(c.type === N.paragraph && c.content.size === 0 && doc.childCount === 1 && !markdown.trim())) content.push(c); });
      const tr = view.state.tr.replaceWith(pos, pos + n.nodeSize, content.length ? content : [N.paragraph.create()]);
      view.dispatch(tr.scrollIntoView());
      view.focus();
    },
    track(range) {
      const st = view.state;
      const from = range ? range.from : st.selection.from;
      const to = range ? range.to : st.selection.to;
      const size = st.doc.content.size;
      const a = Math.max(0, Math.min(from, size));
      const b = Math.max(a, Math.min(to, size));
      const id = `t${++trackSeq}`;
      view.dispatch(addTracked(st.tr, id, a, b, a === b ? 'point' : 'range').setMeta('addToHistory', false));
      return id;
    },
    tracked: (id) => trackedRange(view.state, id),
    untrack(id) {
      if (!trackedRange(view.state, id)) return;
      view.dispatch(dropTracked(view.state.tr, id).setMeta('addToHistory', false));
    },
    labelTracked(id, label) {
      if (!trackedRange(view.state, id)) return;
      view.dispatch(labelTracked(view.state.tr, id, label).setMeta('addToHistory', false));
    },
    insertTracked(id, markdown) {
      const st = view.state;
      const r = trackedRange(st, id);
      if (!r || !editable) return null;
      const mine = st.selection;
      const tr = st.tr;
      const size = tr.doc.content.size;
      const $a = tr.doc.resolve(Math.max(0, Math.min(r.from, size)));
      const $b = tr.doc.resolve(Math.max(0, Math.min(r.to, size)));
      // A place in a block that is gone maps between blocks: the nearest point that takes text.
      tr.setSelection(r.from === r.to ? TextSelection.near($a, -1) : TextSelection.between($a, $b));
      const a = tr.selection.from;
      const b = tr.selection.to;
      // The person's caret sat at the place (they did not move on): it goes after the inserted words.
      const follows = mine.from >= Math.min(r.from, a) && mine.to <= Math.max(r.to, b);
      const steps = tr.steps.length;
      if (!markdown) tr.deleteSelection();
      else if (!/\n/.test(markdown) && !looksLikeMarkdown(markdown)) tr.insertText(markdown);
      else tr.replaceSelection(Slice.maxOpen(parseFragment(markdown).content));
      const map = tr.mapping.slice(steps);
      const start = map.map(a, -1);
      const end = Math.max(start, map.map(b, 1));
      if (follows) tr.setSelection(TextSelection.near(tr.doc.resolve(end), -1));
      else tr.setSelection(mine.map(tr.doc, tr.mapping));
      const span = `t${++trackSeq}`;
      dropTracked(tr, id);
      addTracked(tr, span, start, end, 'range');
      view.dispatch(follows ? tr.scrollIntoView() : tr);
      return span;
    },
    trackedText(id, before) {
      const st = view.state;
      const r = trackedRange(st, id);
      if (!r) return '';
      if (before == null) return st.doc.textBetween(r.from, r.to, '\n', OBJECT);
      const text = st.doc.textBetween(0, r.from, '\n', OBJECT);
      return before > 0 ? text.slice(-before) : '';
    },
    insertMarkdown(markdown, at = 'cursor') {
      const st = view.state;
      const tr = st.tr;
      if (at === 'end') tr.setSelection(TextSelection.atEnd(tr.doc));
      if (!/\n/.test(markdown) && !looksLikeMarkdown(markdown)) tr.insertText(markdown);
      else tr.replaceSelection(Slice.maxOpen(parseFragment(markdown).content));
      view.dispatch(tr.scrollIntoView());
    },
    coords(pos) { return engineCoords(view, pos); },
    insertMention(from, to, m) {
      if (!editable) return;
      const st = view.state;
      const node = N.mention.create({ kind: m.kind, id: m.id, label: m.label });
      const marks = st.doc.resolve(from).marks().filter((k) => k.type !== M.link && k.type !== M.code);
      const tr = dismissSuggest(st.tr.replaceWith(from, to, [node, schema.text(' ', marks.length ? marks : null)]));
      tr.setSelection(TextSelection.create(tr.doc, from + 2));
      view.dispatch(tr.scrollIntoView());
      spaceAfterMention = from + 2;
      view.focus();
    },
    slash(from, to, cmd) {
      if (!editable) return;
      view.dispatch(dismissSuggest(view.state.tr.delete(from, to)));
      // "@" typed as its own step, so the picker opens as if it had been typed.
      if (cmd === 'mention') view.dispatch(view.state.tr.insertText('@'));
      else if (cmd && cmd !== 'picture') commandFor(cmd)(view.state, view.dispatch, view);
      view.focus();
    },
    closeSuggest() { if (suggestKey.getState(view.state)) view.dispatch(dismissSuggest(view.state.tr)); },
    target: () => targetOf(view.state),
    paste(text, html, plain) {
      if (!editable) return;
      plainPaste = plain;
      if (html && !plain) view.pasteHTML(html);
      else view.pasteText(text);
      plainPaste = false;
      view.focus();
    },
    selectionAnchor() {
      const st = view.state;
      let { from, to } = st.selection;
      if (from === to) {
        // The word at the caret (Google Docs comments on the word when nothing is selected).
        const $p = st.selection.$from;
        if (!$p.parent.isTextblock) return null;
        const text = $p.parent.textBetween(0, $p.parent.content.size, '\n', '\ufffc');
        let a = $p.parentOffset;
        let b = a;
        while (a > 0 && /[\p{L}\p{N}_'-]/u.test(text[a - 1])) a--;
        while (b < text.length && /[\p{L}\p{N}_'-]/u.test(text[b])) b++;
        if (a === b) return null;
        from = $p.start() + a;
        to = $p.start() + b;
      }
      const m = textModel(st.doc);
      const start = m.offsetAt(from);
      const end = m.offsetAt(to);
      if (end <= start || !m.text.slice(start, end).trim()) return null;
      return { anchor: makeAnchor(m.text, start, end), from, to };
    },
    setComments(threads) {
      const st = view.state;
      const known = new Map(commentRanges(st).map((r) => [r.id, r]));
      const m = textModel(st.doc);
      const ranges: CommentRange[] = [];
      const missing: string[] = [];
      for (const t of threads) {
        const k = known.get(t.id);
        if (k) { ranges.push(k); continue; }
        const r = t.anchor ? resolveAnchor(m.text, t.anchor) : null;
        if (!r) { missing.push(t.id); continue; }
        ranges.push({ id: t.id, from: m.posAt(r.start), to: m.endAt(r.end) });
      }
      ranges.sort((a, b) => a.from - b.from || a.to - b.to);
      lostComments = missing.length;
      view.dispatch(setCommentRanges(st.tr, ranges).setMeta(SILENT, true));
      return missing;
    },
    commentAnchors() {
      const st = view.state;
      const m = textModel(st.doc);
      return commentRanges(st).map((r) => ({ id: r.id, anchor: makeAnchor(m.text, m.offsetAt(r.from), m.offsetAt(r.to)) }));
    },
    activateComment(id, reveal) {
      // Nothing to change: no transaction (one would end "undo the autoformat" and the history's grouping).
      if (!reveal && (commentsKey.getState(view.state)?.active ?? null) === id) return;
      const tr = setActiveComment(view.state.tr, id).setMeta(SILENT, true);
      const r = id ? commentRanges(view.state).find((x) => x.id === id) : null;
      if (r && reveal) tr.setSelection(TextSelection.create(tr.doc, r.from)).scrollIntoView();
      view.dispatch(tr);
    },
    commentOrder: () => commentRanges(view.state).map((r) => r.id),
    commentSpans: () => commentRanges(view.state).map((r) => ({ id: r.id, from: r.from, to: r.to })),
    locateComments(threads) {
      const m = textModel(view.state.doc);
      const out: { id: string; from: number; to: number }[] = [];
      for (const t of threads) {
        const r = t.anchor ? resolveAnchor(m.text, t.anchor) : null;
        if (r) out.push({ id: t.id, from: m.posAt(r.start), to: m.endAt(r.end) });
      }
      return out.sort((a, b) => a.from - b.from || a.to - b.to);
    },
    hoverComment(id) {
      if ((commentsKey.getState(view.state)?.hover ?? null) === id) return;
      view.dispatch(setHoverComment(view.state.tr, id).setMeta(SILENT, true));
    },
    find(query, matchCase) {
      // A find bar closing after the editor went (its cleanup runs last) has nothing to clear.
      if (view.isDestroyed) return { index: -1, count: 0 };
      view.dispatch(setFind(view.state.tr, { query, matchCase, current: 0 }));
      const f = findKey.getState(view.state)!;
      if (f.matches[f.current]) revealMatch(f.matches[f.current]);
      return { index: f.current, count: f.matches.length };
    },
    findStep(dir) {
      const f = findKey.getState(view.state)!;
      if (!f.matches.length) return { index: -1, count: 0 };
      const next = (f.current + dir + f.matches.length) % f.matches.length;
      view.dispatch(setFind(view.state.tr, { current: next }));
      revealMatch(f.matches[next]);
      return { index: next, count: f.matches.length };
    },
    replaceCurrent(text) {
      const f = findKey.getState(view.state)!;
      const hit = f.matches[f.current];
      if (!hit || !editable) return { index: f.current, count: f.matches.length };
      view.dispatch(view.state.tr.insertText(text, hit.from, hit.to));
      const g = findKey.getState(view.state)!;
      // The next match after the one replaced.
      const after = g.matches.findIndex((x) => x.from >= hit.from + text.length);
      const index = g.matches.length ? (after < 0 ? 0 : after) : -1;
      view.dispatch(setFind(view.state.tr, { current: index }));
      if (g.matches[index]) revealMatch(g.matches[index]);
      return { index, count: g.matches.length };
    },
    replaceAll(text) {
      const f = findKey.getState(view.state)!;
      if (!f.matches.length || !editable) return 0;
      const tr = view.state.tr;
      for (let i = f.matches.length - 1; i >= 0; i--) tr.insertText(text, f.matches[i].from, f.matches[i].to);
      view.dispatch(tr);
      return f.matches.length;
    },
  };
  function revealMatch(r: { from: number; to: number }) {
    view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, r.from, r.to)).scrollIntoView().setMeta(SILENT, true));
  }
  Object.defineProperty(view.dom, RICH_ENGINE, { value: engine, configurable: true });
  return engine;
}
