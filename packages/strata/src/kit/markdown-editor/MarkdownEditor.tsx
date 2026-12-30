/**
 * `MarkdownEditor`: a word processor whose document is Markdown.
 *
 *   <MarkdownEditor label="Notes" value={draft} onChange={setDraft} onSubmit={post}
 *     onUploadImage={upload} footer={<Button variant="primary" onClick={post}>Save</Button>} />
 *
 * For people who know Word, Google Docs or Quip, not Markdown: what they type
 * is drawn as it reads and no Markdown syntax is ever shown. The stored value
 * is GitHub-flavoured Markdown, always; an unedited document is handed back
 * byte for byte and an edit rewrites only the blocks it touched.
 *
 * Writing: Word's autoformat ("# " a heading, "- " or "* " bullets, "1. "
 * numbers, "[] " a checklist, "> " a quote, "```" code, "---" a divider, a
 * closing `**` or `_` formats the run; Ctrl+Z right after undoes only the
 * autoformat). The toolbar has a text style menu, bold, italic,
 * strikethrough, code, link, the three lists, indent and outdent, a table, a
 * picture (by address; also from this computer with `onUploadImage`), a divider, undo and redo; Underline is
 * shown disabled, because Markdown has no underline. Mod+K opens the link
 * popover (Text, Link); a link under the caret shows a card (Open, Edit,
 * Remove) that Tab reaches. Pasting from Word, Outlook, Google Docs, Quip or
 * a web page keeps the structure and drops the look; Mod+Shift+V pastes plain
 * text. Markdown it cannot draw (raw HTML, footnotes) is kept as written in a
 * chip with "Edit as Markdown".
 *
 * `sourceView` adds an "Edit as Markdown" toggle: the source, in the
 * CodeMirror editor, loaded only when first asked for.
 *
 * Keyboard: Tab indents in a list and moves between table cells; Escape then
 * Tab leaves the editor. Alt+F10 moves to the toolbar (one Tab stop; arrows,
 * Home, End). Mod+Enter submits when `onSubmit` is given.
 *
 * Notes: "@" mentions people and AI agents from `mentions` (and dates, from
 * Today, Tomorrow or a calendar); "/" at a line's start inserts a heading, a
 * list, a table, a picture, a divider or a date; a right-click opens the kit's
 * menu for what is under the pointer (Shift+right-click, the browser's, with
 * its spelling suggestions); `comments` adds threads anchored to words: a
 * selection offers Comment (or Mod+Alt+M), and each thread is a highlight and
 * a card in the comment rail on the right, under the toolbar, level with its
 * words (Word, Google Docs); "Show resolved" brings back resolved ones. Where
 * the editor is narrower than the pane rule (`collapse.ts`, 720px) the rail
 * folds to a count in the margin that opens the thread by its words
 * (`commentsView="markers"` always; `"panel"`: a plain list beside the text).
 * `outline` lists the headings on the left (Word's Navigation pane), folding
 * the same way into a drawer. F6 moves toolbar → outline → text → comments.
 * Mod+Shift+H finds and replaces; `showCount` counts words; Mod+/ lists the keys.
 *
 * The engine is ProseMirror, loaded on first use as a chunk of its own; until
 * it arrives (after the kit's first second) a labelled `<textarea>` with the
 * same value stands in, and stays if the engine cannot load.
 */
import {
  AlertTriangle, Bold, Code, ExternalLink, ImagePlus, Indent, Italic, Link, List, ListChecks, ListOrdered, ListTree, MessageSquare, MessageSquarePlus, Minus, Outdent,
  Pencil, Redo2, SquareCode, Strikethrough, Table, TableProperties, Underline, Undo2, Unlink,
} from 'lucide-react';
import { createPortal } from 'react-dom';
import {
  forwardRef, lazy, Suspense, useEffect, useId, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState,
  type KeyboardEvent, type ReactNode,
} from 'react';
import { Button, buttonClasses } from '../Button';
import { PANE_COLLAPSE_BELOW, useContainerBelow, usePersistedOpen } from '../collapse';
import { documentColumns } from './documentColumns';
import { Drawer } from '../Drawer';
import { Dialog } from '../Dialog';
import { Checkbox, Field, Input, Textarea } from '../Field';
import { Image } from '../Image';
import type { MarkdownImageResolver, MarkdownMentionResolver } from '../markdown';
import {
  DECORATIVE_TITLE, imageVerdict, mentionDateLabel, pictureSizeOf, safeHref, withPictureSize, type ImageOrigins, type ImageVerdict, type PictureSize,
} from '../markdownSafe';
import { Progress } from '../Progress';
import { SegmentedControl } from '../SegmentedControl';
import { ContextMenu, Menu, type MenuEntry } from '../Menu';
import { Toolbar } from '../Toolbar';
import { Tooltip } from '../Tooltip';
import { useHeldState, useReducedMotion } from '../state';
import { motionReduced } from '../motion';
import { tabStops } from '../useDialogFocus';
import type { Engine } from './engine';
import { applyEdits, ariaShortcut, format, isApple, lineBreaks, shortcutLabel, type FormatId } from './format';
import type { CommentComposer, CommentThread, MarkdownComments } from './Comments';
import { FindBar } from './FindBar';
import { Outline } from './Outline';
import { CollabStatusChip } from './Presence';
import type { CollabPeer, MarkdownCollab } from './collabTypes';
import { tintOf } from '../Avatar';
import { BlockedPicture, Captioned, pictureAddressProblem, pictureSource } from '../markdownPicture';
import { recognizerContext, runRecognizer, type RecognizedEntity, type Recognizer, type RecognizerContext } from './recognizers';
import type { CommentAnchor, RichCommand, RichEngine, RichImageMount, RichImageRef, RichMentionMount, RichMentionRef, RichEntity, RichImageUpload, RichShellCommand, RichState, RichStyle, RichTarget, SuggestState } from './rich/engine';
import { dateRows, mentionRows, slashRows, SuggestList, type MarkdownMentions, type MarkdownSlashItem, type MentionKind, type SuggestRow } from './Suggest';
import { tableStyleAttrs, type TableStyle } from '../tableStyle';

export type { Comment, CommentAnchor, CommentAuthor, CommentThread, MarkdownComments } from './Comments';
export type { MarkdownMentions, MarkdownSlashItem, MentionItem, MentionKind } from './Suggest';
export type { CollabPeer, CollabStatus, CollabUser, MarkdownCollab } from './collabTypes';

/** `rich`: the word processor (default). `source`: the Markdown, with `sourceView`. `live` reads as `rich`. */
export type MarkdownEditorMode = 'rich' | 'source' | 'live';

/** A mention as `renderMention` gets it: what it names, the name as written, and whether it is selected. */
export interface MarkdownMentionChip {
  kind: 'person' | 'group' | 'agent' | 'resource' | 'date';
  id: string;
  /** The name as written in the text (a reader shows the current one). */
  label: string;
  /** Where inside a resource it points (`pr=42`, `card=<id>`); absent for everything else. */
  anchor?: string;
  selected: boolean;
}

/** A toolbar item. `heading` and `quote` (the source editor's names) mean the style menu. */
export type MarkdownToolbarItem =
  | 'style' | 'bold' | 'italic' | 'strike' | 'code' | 'codeblock' | 'underline' | 'link'
  | 'bullet' | 'numbered' | 'task' | 'indent' | 'outdent' | 'table' | 'picture' | 'divider' | 'undo' | 'redo'
  | 'comment' | 'heading' | 'quote';

/** The default toolbar, in order (Word's and Google Docs' grouping). */
export const MARKDOWN_TOOLBAR: readonly MarkdownToolbarItem[] = [
  'undo', 'redo', 'style', 'bold', 'italic', 'underline', 'strike', 'code', 'link',
  'bullet', 'numbered', 'task', 'outdent', 'indent', 'table', 'picture', 'divider',
];

export interface MarkdownEditorProps {
  /** Required. Names the editor and its toolbar ("<label> formatting"). */
  label: string;
  hideLabel?: boolean;
  description?: ReactNode;
  /** The Markdown. Controlled. */
  value: string;
  onChange: (next: string) => void;
  /** Adds the "Edit as Markdown" toggle (the source, in a code editor). Default false. */
  sourceView?: boolean;
  /** Controlled mode; without it the editor keeps its own (default `rich`). */
  mode?: MarkdownEditorMode;
  onModeChange?: (mode: 'rich' | 'source') => void;
  /** The toolbar items, or `false` for none. Default `MARKDOWN_TOOLBAR`. */
  toolbar?: readonly MarkdownToolbarItem[] | false;
  /**
   * The app's own controls at the toolbar's end (a `DictationButton`). Drawn while the toolbar is, and on a
   * read-only document too, where the app passes them disabled with `VIEW_ONLY_REASON`.
   */
  toolbarEnd?: ReactNode;
  /** Lists `Mod+Shift+Space` (dictate) in the shortcuts. The app's `useDictationShortcut` takes the key. */
  dictation?: boolean;
  placeholder?: string;
  /**
   * Uploads a picture: resolves to its address (`{ url, alt? }`; the older `{ src }` still works), which must be
   * a place `imageOrigins` allows; `alt` is offered as its description. `onProgress` (0 to 1) draws how far it
   * has gone. Without it, pictures are added by their address only (Picture, a pasted or dropped address), and
   * pasted or dropped files are ignored.
   */
  onUploadImage?: RichImageUpload;
  /**
   * Where pictures may come from, besides this site (always allowed): origins (`https://media.example.com`) or
   * patterns tested against a picture's origin. Default: this site only. A picture from anywhere else, written,
   * pasted, dropped or already in the value, is never requested: it shows as a blocked picture naming its host.
   * `javascript:`, `data:`, `//host` and addresses with a user name or password are refused always.
   */
  imageOrigins?: ImageOrigins;
  /** Pictures already in the text → the kit `Image` (as the `Markdown` renderer). Without it, an uploaded picture on this site is drawn as is; others show their description. */
  resolveImage?: MarkdownImageResolver;
  maxLength?: number;
  readOnly?: boolean;
  disabled?: boolean;
  disabledReason?: string;
  error?: string;
  /** Lines it shows when empty. Default 4. */
  rows?: number;
  /** Lines it grows to before it scrolls. Default 16. */
  maxRows?: number;
  state?: 'ready' | 'loading';
  onSubmit?: () => void;
  /**
   * Enter submits (`onSubmit`) and Shift+Enter starts a new line, as a chat box does (Slack, Google Chat); an input
   * method's Enter while composing stays the input method's. Off by default (Mod+Enter submits).
   */
  submitOnEnter?: boolean;
  footer?: ReactNode;
  className?: string;
  /** How the text's tables draw: the `DataTable` choices (`rules`, `striped`, `density`, `header`), as the `Markdown` renderer's `tableStyle`. */
  tableStyle?: TableStyle;
  /** "@" finds people, groups, AI agents and resources here (and offers dates). Without it, "@" is plain text. */
  mentions?: MarkdownMentions;
  /** Mentions in the text → their current names (the `Markdown` renderer's resolver; the comment bodies use it too). */
  resolveMention?: MarkdownMentionResolver;
  /**
   * A mention's chip as the app draws it elsewhere (an icon, the current title, a status dot), drawn in place of
   * the kit's chip in the text; `null` or `undefined` keeps the kit's for that one. The chip stays one atom the
   * caret steps over. `ref.anchor` is where inside a resource it points (`pr=42`); `selected` is a selected chip.
   */
  renderMention?: (ref: MarkdownMentionChip) => ReactNode;
  /**
   * Pasted text, before the editor reads it: Markdown to insert in its place, or `null` to paste as usual. How a
   * pasted app address becomes a chip (`[Plan](iluisa:resource/<id>)`) with no listener on the page. Not
   * called for Mod+Shift+V (paste without formatting), inside code, or while read-only.
   */
  onPasteText?: (text: string) => string | null | undefined;
  /** The "/" insert menu at a line's start. Default: on where there is a toolbar. */
  slashMenu?: boolean;
  /** The app's own rows in the "/" menu (link a resource, insert a template…), after the kit's. */
  slashItems?: readonly MarkdownSlashItem[];
  /** Comment threads on the words: highlighted, each with a card beside its words (Word, Google Docs). */
  comments?: MarkdownComments;
  /**
   * Patterns noticed in the words (`recognizers.date`, `.time`, `.url`, or an app's own), marked with a dotted
   * underline and never changed: a click, Alt+Enter or the menu key opens their actions, "Turn into chip" and
   * "Ignore". Never in code. Off while read-only unless `recognizeReadOnly`. Overlaps go to the first listed.
   */
  recognizers?: readonly Recognizer[];
  /** Recognise in a read-only document too (the menu then has only the actions). */
  recognizeReadOnly?: boolean;
  /** What dates are counted from: `now`, the time zone and the locale (default: this moment, the viewer's). */
  recognizeContext?: Partial<RecognizerContext>;
  /** Everything recognised (chips included), after edits settle: ids stay while the words do. Local only. */
  onEntities?: (entities: RecognizedEntity[]) => void;
  /** An action chosen from a recognised span's menu. */
  onRecognizerAction?: (actionId: string, entity: RecognizedEntity) => void;
  /**
   * How comments are shown. `rail` (default): a column on the right under the toolbar, whenever there are
   * comments; each card level with its words, the current one drawn out toward them, resolved ones behind
   * "Show resolved". Narrower than the pane rule (720px of editor) it folds to `markers`. `markers`: the text
   * takes the full width; each thread is a count in the margin that opens it in a popover, and a toolbar
   * "Comments" button opens the list. `panel`: the list is always open beside the text.
   */
  commentsView?: 'rail' | 'markers' | 'panel';
  /**
   * The headings outline on the left (level 1 to 3; a press scrolls to one, the section being read is marked).
   * `auto` (default): shown when the text has two headings or more. It can be hidden (remembered with
   * `persistKey`) and folds into a drawer where there is no room.
   */
  outline?: boolean | 'auto';
  /** Remembers, for the person, whether the outline is shown (the kit's persisted state, under `<persistKey>.outline`). */
  persistKey?: string;
  /** The right-click menu: the kit's (default), or the browser's. Shift+right-click always opens the browser's (spelling is there). */
  contextMenu?: 'kit' | 'native';
  /** "N words · M characters" under the text (a document's leading "# Title" line is its name, not counted). */
  showCount?: boolean;
  /** Focus the text when the editor first mounts (a reply box opened by a button). */
  autoFocus?: boolean;
  /**
   * `field` (default): the kit Textarea's box, for a description, a reply, a ticket's body. `document`: a page
   * of its own (Quip, Paper, Google Docs): no box, the text a centred reading measure (`--strata-md-measure`,
   * 44rem), the outline in the start margin and the comments in the end margin, the page scrolling (no
   * `maxRows`), and the toolbar flush and sticky at the top (`--strata-md-sticky-top` under an app’s own bar; `--strata-md-page`, the page’s colour behind it, default `--bg-canvas`),
   * present in every state (disabled with the reason when the page is read-only).
   */
  variant?: 'field' | 'document';
  /**
   * Editing with others (Yjs; `yjs`, `y-prosemirror` and `y-protocols` are optional peers, loaded only when this
   * is set). The text binds to `collab.doc`, which is then the truth: `value` seeds it once if it is empty after
   * the first sync (`whenSynced`), and `onChange` becomes its Markdown mirror, sent once the writing pauses (for
   * search, indexing and stored snapshots); a later `value` is not written over it. Undo is each person's own.
   * Others' carets show with their names, the outline says who is in which section, and the toolbar shows
   * "Reconnecting…" or "Offline" from `status`. "Edit as Markdown" is off while collaborating. Fixed per `doc`.
   */
  collab?: MarkdownCollab;
  /**
   * A place in the text from `onViewportChange` on another copy of this document (a viewer following the presenter):
   * each time it changes, that block comes to the top of the view, leaving the caret and the focus alone (smoothly,
   * or a jump under reduced motion). A block not there yet (a shared document still loading) is gone to once it is.
   * Rich text only.
   */
  scrollAnchor?: string;
  /**
   * The block at the top of the view changed, at most once an animation frame. `anchor` is opaque and the same on
   * every copy of the document (pass it to `scrollAnchor`); `source` is `'user'` for the person's own scrolling and
   * `'program'` for a scroll to `scrollAnchor`. Rich text only.
   */
  onViewportChange?: (anchor: string, source: 'user' | 'program') => void;
}

/**
 * A place held in the text (`anchor()`): the caret or selection when it was taken, mapped through every change since,
 * this person's and the others'. Where a dictation started.
 */
/** Words being dictated, drawn at an anchor (`decorate`). */
export interface MarkdownLiveLabel { text?: string; provisional?: string; hint?: string }

export interface MarkdownAnchor {
  /** Up to `chars` characters of the text just before the place (context for a cleanup). */
  textBefore(chars: number): string;
  /** Whether it is still held (not inserted at, not released, the editor still there). */
  alive(): boolean;
  /** Lets it go, with its placeholder. */
  release(): void;
}

/** Words inserted at an anchor (`insertAt`), held as a range: As said, Clean up and Undo work on it. */
export interface MarkdownSpan {
  /** Its words as read. */
  text(): string;
  /** Replaces its words, as one change; it then holds the new ones. False when it is gone. */
  replace(markdown: string): boolean;
  /** Deletes its words, as one change. */
  remove(): void;
  /** The viewport box of its end, for a chip beside it, with the text column's edges; null when it cannot be measured. */
  rect(): { left: number; top: number; bottom: number; colLeft?: number; colRight?: number } | null;
  alive(): boolean;
  /** Stops holding it; the words stay. */
  dispose(): void;
}

export interface MarkdownEditorHandle {
  focus(): void;
  /** Inserts Markdown at the caret, or at the end. */
  insert(text: string, at?: 'cursor' | 'end'): void;
  /** Replaces a range of the Markdown source (a line break counts one, CRLF too). */
  replaceRange(from: number, to: number, text: string): void;
  /**
   * Holds the caret or selection as a place that survives the person typing on and the others' edits (rich text;
   * in the Markdown view and the plain fallback, the offset as it is now).
   */
  anchor(): MarkdownAnchor;
  /**
   * Inserts Markdown at an anchor (replacing what was selected when it was taken) as one change of this person's,
   * and lets the anchor go. A deleted block maps to the nearest point; a released anchor inserts at the caret, so
   * text is never dropped. Null when the text cannot be edited (read-only or disabled).
   */
  insertAt(anchor: MarkdownAnchor, markdown: string): MarkdownSpan | null;
  /**
   * Draws `label` at an anchor ("Listening…"), or live words being dictated (`{text, provisional, hint}`: settled
   * words in ink, the rest quiet): never document text, never saved or sent. Calling it again redraws. Returns the
   * remover.
   */
  decorate(anchor: MarkdownAnchor, label: string | MarkdownLiveLabel): () => void;
}

const I = 'h-4 w-4';
/** The kit popover's panel (`Popover`): the raised plane, one edge, one shadow, one radius, above a modal. */
const PANEL = 'z-[110] s-corner-surface border border-edge bg-raised shadow-raised';
const STYLE_NAMES: Partial<Record<RichStyle, string>> = {
  paragraph: 'Normal text', heading1: 'Heading 1', heading2: 'Heading 2', heading3: 'Heading 3',
  heading4: 'Heading 4', heading5: 'Heading 5', heading6: 'Heading 6', quote: 'Quote', code: 'Code block',
};
const STYLE_KEYS: Partial<Record<RichStyle, string>> = { paragraph: 'Mod-Alt-0', heading1: 'Mod-Alt-1', heading2: 'Mod-Alt-2', heading3: 'Mod-Alt-3' };

interface ButtonSpec { name: string; icon: ReactNode; key?: string; cmd?: RichCommand }
const BUTTONS: Partial<Record<MarkdownToolbarItem, ButtonSpec>> = {
  undo: { name: 'Undo', icon: <Undo2 aria-hidden className={I} />, key: 'Mod-z', cmd: 'undo' },
  redo: { name: 'Redo', icon: <Redo2 aria-hidden className={I} />, key: 'Mod-Shift-z', cmd: 'redo' },
  bold: { name: 'Bold', icon: <Bold aria-hidden className={I} />, key: 'Mod-b', cmd: 'bold' },
  italic: { name: 'Italic', icon: <Italic aria-hidden className={I} />, key: 'Mod-i', cmd: 'italic' },
  strike: { name: 'Strikethrough', icon: <Strikethrough aria-hidden className={I} />, key: 'Mod-Shift-x', cmd: 'strike' },
  code: { name: 'Code', icon: <Code aria-hidden className={I} />, key: 'Mod-e', cmd: 'code' },
  // A whole block of code (a fenced block in the Markdown): the chat box's bar has no style menu to reach it from.
  codeblock: { name: 'Code block', icon: <SquareCode aria-hidden className={I} />, cmd: 'codeblock' },
  link: { name: 'Link', icon: <Link aria-hidden className={I} />, key: 'Mod-k' },
  bullet: { name: 'Bulleted list', icon: <List aria-hidden className={I} />, key: 'Mod-Shift-8', cmd: 'bullet' },
  numbered: { name: 'Numbered list', icon: <ListOrdered aria-hidden className={I} />, key: 'Mod-Shift-7', cmd: 'ordered' },
  task: { name: 'Checklist', icon: <ListChecks aria-hidden className={I} />, key: 'Mod-Shift-9', cmd: 'task' },
  outdent: { name: 'Decrease indent', icon: <Outdent aria-hidden className={I} />, key: 'Mod-[', cmd: 'outdent' },
  indent: { name: 'Increase indent', icon: <Indent aria-hidden className={I} />, key: 'Mod-]', cmd: 'indent' },
  table: { name: 'Table', icon: <Table aria-hidden className={I} />, cmd: 'table' },
  picture: { name: 'Picture', icon: <ImagePlus aria-hidden className={I} /> },
  divider: { name: 'Divider', icon: <Minus aria-hidden className={I} />, cmd: 'divider' },
  comment: { name: 'Comment', icon: <MessageSquarePlus aria-hidden className={I} />, key: 'Mod-Alt-m' },
};
/** Why Underline is off: the stored text is Markdown, which has none, and the kit's renderer draws no raw HTML. */
export const UNDERLINE_REASON = 'Underline isn’t available here. Use bold or italic.';

/** Why a toolbar control waits while the engine loads (it is drawn from the first paint). */
const LOADING_REASON = 'Loading the editor';
/** A read-only document keeps its toolbar (nothing structural comes and goes), every control off with this reason. */
export const VIEW_ONLY_REASON = 'View only';

/** The comments pane: a chunk of its own, loaded with the first editor that has comments (it brings the Markdown renderer). */
const CommentsPane = lazy(() => import('./Comments').then((m) => ({ default: m.CommentsPane })));
const CommentsLayer = lazy(() => import('./Comments').then((m) => ({ default: m.CommentsLayer })));
const CommentsRail = lazy(() => import('./Comments').then((m) => ({ default: m.CommentsRail })));
/** The docked panes' widths (px): the rail beside the text, the outline on the other side. */
const RAIL_WIDTH = 272;
const OUTLINE_WIDTH = 184;
/** The calendar of "Pick a date…", loaded when first opened. */
const Calendar = lazy(() => import('../datetime/Calendar').then((m) => ({ default: m.Calendar })));

/** `CSS.escape` where there is one (thread ids are the app's). */
const cssEscape = (s: string) => (typeof CSS !== 'undefined' && CSS.escape ? CSS.escape(s) : s.replace(/["\\]/g, '\\$&'));

/** The picture form: `pos` null while inserting one by its address. */
interface PictureForm {
  pos: number | null; address: string; alt: string; decorative: boolean; caption: string; size: PictureSize;
  /** Uploaded or pasted, not in the value until it has words. */
  waiting: boolean; error?: string; addressError?: string;
}

/** A held place: in the rich engine (mapped through every change), or an offset (the Markdown view, the fallback). */
type HeldPlace = { kind: 'rich'; engine: RichEngine; id: string } | { kind: 'offset'; from: number; to: number };

/** The draft comment's highlight, drawn as a thread is. */
const DRAFT = '__draft';

/** The help dialog's rows (Mod+/): every one is a key of the docs' keyboard table (the contract test checks). */
export const HELP_KEYS: readonly { keys: string; does: string }[] = [
  { keys: 'Mod-b', does: 'Bold' }, { keys: 'Mod-i', does: 'Italic' }, { keys: 'Mod-Shift-x', does: 'Strikethrough' }, { keys: 'Mod-e', does: 'Code' },
  { keys: 'Mod-k', does: 'Link' }, { keys: 'Mod-Alt-1', does: 'Heading 1 (2, 3 for the others; 0 for normal text)' },
  { keys: 'Mod-Shift-8', does: 'Bulleted list' }, { keys: 'Mod-Shift-7', does: 'Numbered list' }, { keys: 'Mod-Shift-9', does: 'Checklist' },
  { keys: 'Mod-Alt-Enter', does: 'Tick a checklist item' }, { keys: 'Mod-]', does: 'Indent' }, { keys: 'Mod-[', does: 'Outdent' },
  { keys: 'Mod-z', does: 'Undo' }, { keys: 'Mod-Shift-z', does: 'Redo' }, { keys: 'Mod-Shift-v', does: 'Paste without formatting' },
  { keys: '@', does: 'Mention a person, an AI agent or a date' }, { keys: '/', does: 'Insert (at the start of a line or after a space)' },
  { keys: 'Mod-Alt-m', does: 'Comment on the selection' }, { keys: 'Mod-Alt-.', does: 'Open the next comment' }, { keys: 'Mod-Alt-,', does: 'Open the previous comment' },
  { keys: 'F6', does: 'To the toolbar, the outline, the text and the comments in turn (Shift+F6 back)' }, { keys: 'Mod-Shift-h', does: 'Find and replace' }, { keys: 'Mod-f', does: 'Find (in a document)' },
  { keys: 'Shift-F10', does: 'The menu for the caret (Shift+right-click: the browser’s, with spelling)' },
  { keys: 'Alt-F10', does: 'To the toolbar' }, { keys: 'Mod-Shift-Space', does: 'Dictate (tap to start and stop, hold to talk; Esc cancels)' },
  { keys: 'Mod-/', does: 'These shortcuts' },
];

const EMPTY_STATE: RichState = {
  focused: false, marks: { bold: false, italic: false, strike: false, code: false }, style: 'paragraph', list: null,
  can: { indent: false, outdent: false, undo: false, redo: false, marks: true, link: true, table: true, picture: true, divider: true, list: true, style: true },
  inTable: false, link: null, picture: null, source: null, unsaved: 0, threads: [], selected: null, count: null, headings: [], entity: null,
};

/** The editor a comment is written in (set below, once the editor exists). */
let Composer: typeof MarkdownEditor;

let richPromise: Promise<typeof import('./rich/engine')> | null = null;
const loadRich = () => (richPromise ??= import('./rich/engine'));
let collabPromise: Promise<typeof import('./collab')> | null = null;
/** The collaboration chunk (Yjs and its ProseMirror binding), loaded only when an editor has a `collab`, or a page asks. */
export const loadCollab = () => (collabPromise ??= import('./collab'));
let sourcePromise: Promise<typeof import('./engine')> | null = null;
const loadSource = () => (sourcePromise ??= import('./engine'));

const useBrowserLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

/** An address as a person types it: `example.com` and `www.example.com` mean https. */
export function normaliseAddress(input: string): string {
  const t = input.trim();
  if (!t) return t;
  if (/^[a-z][a-z0-9+.-]*:/i.test(t) || t.startsWith('/') || t.startsWith('#') || t.startsWith('?') || t.startsWith('.')) return t;
  if (/^[^\s@/]+@[^\s@/]+\.[^\s@/]+$/.test(t)) return `mailto:${t}`;
  if (/^(www\.)?[a-z0-9-]+(\.[a-z0-9-]+)+(:\d+)?([/?#]\S*)?$/i.test(t)) return `https://${t}`;
  return t;
}

export const MarkdownEditor = forwardRef<MarkdownEditorHandle, MarkdownEditorProps>(function MarkdownEditor(props, ref) {
  const {
    label, hideLabel = false, description, value, onChange, sourceView = false, mode: modeProp, onModeChange,
    toolbar = MARKDOWN_TOOLBAR, toolbarEnd, dictation = false, placeholder, onUploadImage, resolveImage, maxLength, readOnly = false, disabled = false,
    disabledReason, error, rows = 4, maxRows = 16, state = 'ready', onSubmit, submitOnEnter = false, footer, className = '',
    mentions, resolveMention, renderMention, onPasteText, slashMenu, slashItems, comments, commentsView = 'rail', contextMenu = 'kit', showCount = false, autoFocus = false,
    outline = 'auto', persistKey, variant = 'field', imageOrigins, tableStyle,
    recognizers: recognizerList, recognizeReadOnly = false, recognizeContext, onEntities, onRecognizerAction, collab,
    scrollAnchor, onViewportChange,
  } = props;
  // "Edit as Markdown" would write the text past the shared document: off while collaborating.
  const sourceOn = sourceView && !collab;
  const documentView = variant === 'document';
  const uid = useId().replace(/:/g, '');
  const ids = {
    label: `mdr-${uid}-label`, control: `mdr-${uid}-control`, desc: `mdr-${uid}-desc`, reason: `mdr-${uid}-reason`,
    error: `mdr-${uid}-error`, count: `mdr-${uid}-count`, submit: `mdr-${uid}-submit`, toolbar: `mdr-${uid}-toolbar`,
    card: `mdr-${uid}-card`, unsaved: `mdr-${uid}-unsaved`, suggest: `mdr-${uid}-suggest`, words: `mdr-${uid}-words`,
  };

  const [ownMode, setOwnMode] = useState<'rich' | 'source'>('rich');
  const asked = modeProp === 'live' ? 'rich' : modeProp;
  // The source view is there only when the caller turned it on.
  const mode: 'rich' | 'source' = sourceOn ? (asked ?? ownMode) : 'rich';
  const setMode = (m: 'rich' | 'source') => { if (modeProp === undefined) setOwnMode(m); onModeChange?.(m); };

  const [engineState, setEngineState] = useState<'pending' | 'ready' | 'failed'>('pending');
  const held = useHeldState(engineState === 'pending' ? 'loading' : 'ready');
  const host = useRef<HTMLDivElement>(null);
  const rich = useRef<RichEngine | null>(null);
  /** Editing with others: the binding (from the collaboration chunk) and a tick when someone joins, moves or leaves. */
  const collabBinding = useRef<import('./collab').CollabBinding | null>(null);
  const [peerTick, setPeerTick] = useState(0);
  const source = useRef<Engine | null>(null);
  const pushed = useRef(value);
  // Changes the engine has sent up, and how many there were when this render began: React 19 can run a render's effects after later keys.
  const sentUp = useRef(0);
  const sentAtRender = sentUp.current;
  const area = useRef<HTMLTextAreaElement>(null);
  /** The places the handle holds (`anchor()`), each with where it lives. */
  const anchors = useRef(new Map<MarkdownAnchor, HeldPlace>()).current;
  // Every anchor this editor gave out, released or not: one from an editor that was replaced is not ours to place.
  const issued = useRef(new WeakSet<MarkdownAnchor>()).current;
  const toolbarRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const reduced = useReducedMotion();
  const [rs, setRs] = useState<RichState>(EMPTY_STATE);

  const busy = state === 'loading';
  const editable = !disabled && !busy;
  const locked = readOnly || !editable;
  const apple = isApple();

  // ---- pictures: the engine makes the box, React draws the kit Image into it --
  const [pictures, setPictures] = useState<ReadonlyMap<number, { host: HTMLElement; ref: RichImageRef }>>(new Map());
  const nextPicture = useRef(0);
  const mountImage = (box: HTMLElement, r: RichImageRef): RichImageMount => {
    const id = nextPicture.current++;
    setPictures((m) => new Map(m).set(id, { host: box, ref: r }));
    return {
      update: (next) => setPictures((m) => (m.has(id) ? new Map(m).set(id, { host: box, ref: next }) : m)),
      destroy: () => setPictures((m) => { const n = new Map(m); n.delete(id); return n; }),
    };
  };
  // ---- mentions: with `renderMention`, the engine makes each chip's box and React draws the app's chip into it --
  const [chips, setChips] = useState<ReadonlyMap<number, { host: HTMLElement; ref: RichMentionRef }>>(new Map());
  const nextChip = useRef(0);
  const mountMention = (box: HTMLElement, r: RichMentionRef): RichMentionMount => {
    const id = nextChip.current++;
    setChips((m) => new Map(m).set(id, { host: box, ref: r }));
    return {
      update: (next) => setChips((m) => (m.has(id) ? new Map(m).set(id, { host: box, ref: next }) : m)),
      destroy: () => setChips((m) => { const n = new Map(m); n.delete(id); return n; }),
    };
  };
  const pasteLive = useRef(onPasteText);
  pasteLive.current = onPasteText;
  const chipBody = (r: RichMentionRef): ReactNode => {
    const given = renderMention?.({ kind: r.kind as MarkdownMentionChip['kind'], id: r.id, label: r.label, ...(r.anchor ? { anchor: r.anchor } : {}), selected: r.selected });
    if (given != null) return <span className="strata-md-rich-mention__app">{given}</span>;
    if (r.kind === 'date') return mentionDateLabel(r.id);
    const name = r.label || r.id;
    return r.kind === 'agent'
      ? <>{name}<span className="strata-markdown__agent" aria-hidden="true">AI</span><span className="strata-md-editor__hidden"> (AI agent)</span></>
      : name;
  };
  // The picture form: "Insert a picture" (by address, or an upload), and a picture's details (its words, caption, size).
  const [describe, setDescribe] = useState<PictureForm | null>(null);
  const formOf = (pos: number): PictureForm | null => {
    const node = rich.current?.view.state.doc.nodeAt(pos);
    if (!node) return null;
    const title = node.attrs.title as string | null;
    const decorative = title === DECORATIVE_TITLE;
    return {
      pos, address: pictureSizeOf(String(node.attrs.src ?? '')).src, alt: node.attrs.alt ?? '', decorative,
      caption: decorative ? '' : title ?? '', size: pictureSizeOf(String(node.attrs.src ?? '')).size,
      // Waiting for its words: just added, or written without any (and not marked decorative).
      waiting: node.attrs.status === 'describe' || (!decorative && !String(node.attrs.alt ?? '').trim()),
    };
  };
  const openDescribe = (pos: number) => { const f = formOf(pos); if (f) setDescribe(f); };
  const openInsertPicture = () => {
    if (locked || !rich.current) return;
    setDescribe({ pos: null, address: '', alt: '', decorative: false, caption: '', size: 'full', waiting: false });
  };
  /** The policy on a written address: allowed when what would be requested for it is (see `pictureSource`). */
  const verdictOf = (src: string): ImageVerdict => {
    const picked = pictureSource(src, { alt: '', decorative: false }, resolveImage, imageOrigins);
    if (!picked) return { ok: false, reason: 'scheme', host: imageVerdict(src, imageOrigins).host };
    return picked.ok ? { ok: true, host: imageVerdict(src, imageOrigins).host } : picked.verdict;
  };
  const pictureBody = (r: RichImageRef): ReactNode => {
    const decorative = r.title === DECORATIVE_TITLE;
    const alt = decorative ? '' : r.alt.trim();
    const caption = !decorative && r.title ? r.title : undefined;
    const { src } = pictureSizeOf(r.src.trim());
    let drawn: ReactNode = null;
    // Nothing from a place pictures may not come from is requested: not the picture, not a broken one. The rule is
    // on what would be requested (the resolver's address, so an app's media proxy keeps working).
    const picked = src ? pictureSource(src, { alt, decorative: decorative || !alt }, resolveImage, imageOrigins) : null;
    const verdict = picked && !picked.ok ? picked.verdict : null;
    if ((r.status === 'uploading' || r.status === 'failed') && r.preview && imageVerdict(r.preview, [], { own: true }).ok) {
      drawn = <Image src={r.preview} alt="" decorative ratio="auto" frame={false} />;
    } else if (picked?.ok) {
      drawn = <Image {...picked.image} alt={alt} decorative={decorative || !alt} />;
    }
    const act = (fn: () => void) => ({ onMouseDown: (e: { preventDefault(): void }) => e.preventDefault(), onClick: fn, className: 'strata-md-rich-picture__action' });
    const blocked = verdict && r.status !== 'uploading' && r.status !== 'failed';
    return (
      <span className="strata-md-rich-picture__box" data-status={r.status ?? undefined}>
        {blocked
          ? <BlockedPicture alt={alt} host={verdict.host} reason={verdict.reason} editor={!locked} />
          : <Captioned caption={caption}>{drawn ?? <span className="strata-md-rich-picture__alt">{alt || 'Picture'}</span>}</Captioned>}
        {r.status === 'uploading' && (
          <span className="strata-md-rich-picture__note strata-md-rich-picture__progress">
            <Progress value={r.progress == null ? undefined : r.progress * 100} label="Uploading picture" hideLabel />
            <span aria-hidden>{r.progress == null ? 'Uploading…' : `Uploading… ${Math.round(r.progress * 100)}%`}</span>
          </span>
        )}
        {r.status === 'failed' && (
          <span className="strata-md-rich-picture__note">
            Couldn’t upload this picture.
            {!locked && <Button variant="link" size="sm" {...act(() => rich.current?.removeAt(r.pos))}>Remove</Button>}
          </span>
        )}
        {r.status === 'describe' && !locked && (
          <Button variant="link" size="sm" {...act(() => openDescribe(r.pos))}>Describe this picture</Button>
        )}
        {/* A picture with no words and not marked decorative: said to whoever can fix it. */}
        {r.status == null && !locked && !decorative && !alt && (
          <span className="strata-md-rich-picture__note strata-md-rich-picture__flag">
            <AlertTriangle aria-hidden className="h-3.5 w-3.5" />No description
            <Button variant="link" size="sm" {...act(() => openDescribe(r.pos))}>Describe</Button>
          </span>
        )}
        {r.status == null && r.selected && !locked && (alt || decorative) && (
          <Button variant="link" size="sm" {...act(() => openDescribe(r.pos))}>Edit picture</Button>
        )}
      </span>
    );
  };
  const commitDescribe = () => {
    if (!describe) return;
    const alt = describe.alt.trim();
    const inserting = describe.pos == null;
    let address = '';
    if (inserting) {
      address = normaliseAddress(describe.address);
      const v = verdictOf(address);
      if (!address || !v.ok) { setDescribe({ ...describe, addressError: pictureAddressProblem(v) }); return; }
    }
    if (!alt && !describe.decorative) { setDescribe({ ...describe, error: 'Describe the picture, or mark it decorative.' }); return; }
    const { pos, decorative, size } = describe;
    const title = decorative ? DECORATIVE_TITLE : describe.caption.trim() || null;
    setDescribe(null);
    setTimeout(() => {
      const e = rich.current;
      if (!e) return;
      if (pos == null) e.insertPicture({ src: withPictureSize(address, size), alt: decorative ? '' : alt, title });
      else {
        const node = e.view.state.doc.nodeAt(pos);
        const src = withPictureSize(String(node?.attrs.src ?? ''), size);
        if (node?.attrs.status) {
          e.describePicture(pos, decorative ? '' : alt, title);
          if (src !== node.attrs.src) e.updatePicture(pos, { src });
        } else e.updatePicture(pos, { src, alt: decorative ? '' : alt, title });
      }
      e.focus();
    }, 0);
  };
  const setPictureSize = (pos: number, size: PictureSize) => {
    const node = rich.current?.view.state.doc.nodeAt(pos);
    if (!node) return;
    rich.current?.updatePicture(pos, { src: withPictureSize(String(node.attrs.src ?? ''), size) });
    setSaid(size === 'small' ? 'Small picture' : size === 'medium' ? 'Medium picture' : 'Full-width picture');
  };

  // "Not now", Escape or the close button: the picture stays, and the caret goes after it, so typing never replaces it.
  const leaveDescribe = () => {
    const pos = describe?.pos;
    setDescribe(null);
    if (pos != null) rich.current?.caretAfter(pos);
    rich.current?.focus();
  };
  const openHref = (href: string) => {
    const safe = safeHref(href.trim());
    if (!safe || safe.platform || typeof window === 'undefined') return;
    window.open(safe.href, '_blank', 'noopener,noreferrer');
  };

  // ---- count -----------------------------------------------------------------
  const length = value.length;
  const over = maxLength != null && length > maxLength;
  const band = maxLength == null ? 0 : length > maxLength ? 2 : length >= maxLength * 0.9 ? 1 : 0;
  const [said, setSaid] = useState('');
  const lastBand = useRef(band);
  useEffect(() => {
    if (maxLength == null || band === lastBand.current) return;
    const rising = band > lastBand.current;
    lastBand.current = band;
    if (!rising) { setSaid(''); return; }
    setSaid(band === 2 ? `Over the limit by ${length - maxLength} characters.` : `${maxLength - length} characters left.`);
  }, [band, length, maxLength]);

  const describedBy = [
    description != null && ids.desc,
    disabled && disabledReason && ids.reason,
    error && ids.error,
    maxLength != null && ids.count,
    rs.unsaved > 0 && ids.unsaved,
    onSubmit && ids.submit,
  ].filter(Boolean).join(' ') || undefined;

  const contentAttributes = (): Record<string, string> => {
    const a: Record<string, string> = {
      // The text wears the renderer's prose (markdown.css): what is written looks like what is read.
      class: 'strata-prose', id: ids.control, role: 'textbox', 'aria-multiline': 'true', 'aria-labelledby': ids.label,
      spellcheck: 'true', autocapitalize: 'sentences',
    };
    if (describedBy) a['aria-describedby'] = describedBy;
    if (error || over) a['aria-invalid'] = 'true';
    if (readOnly) a['aria-readonly'] = 'true';
    if (!editable) a['aria-disabled'] = 'true';
    Object.assign(a, tableStyleAttrs(tableStyle));
    // A picker open: the text points at its list and at the current row (the combobox pattern; focus stays here).
    if (suggestShown) {
      a['aria-autocomplete'] = 'list';
      a['aria-controls'] = ids.suggest;
      if (suggestRows.length) a['aria-activedescendant'] = `${ids.suggest}-${Math.min(suggestActive, suggestRows.length - 1)}`;
    }
    return a;
  };

  // ---- links -----------------------------------------------------------------
  const [linkForm, setLinkForm] = useState<{ from: number; to: number; text: string; href: string; editing: boolean; error?: string } | null>(null);
  const openLinkForm = () => {
    const e = rich.current;
    if (!e || locked) return;
    const l = e.state().link;
    if (l) { setLinkForm({ from: l.from, to: l.to, text: l.text, href: l.href, editing: true }); return; }
    const s = e.selection();
    setLinkForm({ from: s.from, to: s.to, text: s.text, href: '', editing: false });
  };
  const closeLinkForm = () => { setLinkForm(null); rich.current?.focus(); };
  const commitLink = () => {
    if (!linkForm) return;
    const href = normaliseAddress(linkForm.href);
    const safe = safeHref(href);
    if (!safe || safe.platform) { setLinkForm({ ...linkForm, error: 'Use a web address (https://…), an email address, or a page on this site.' }); return; }
    const { from, to, text } = linkForm;
    setLinkForm(null);
    rich.current?.setLink(from, to, text.trim() ? text : href, safe.href);
    rich.current?.focus();
  };
  const focusCard = () => {
    const b = cardRef.current?.querySelector<HTMLElement>('a, button');
    if (!b) return false;
    b.focus();
    return true;
  };
  const [cardFocused, setCardFocused] = useState(false);
  // The text-style label names the caret's block once there is a caret: before the text is first focused the
  // selection is only the load's default (the title line, in a document), so the label rests on "Normal text".
  const [caretSeen, setCaretSeen] = useState(false);
  useEffect(() => { if (rs.focused && !caretSeen) setCaretSeen(true); }, [rs.focused, caretSeen]);

  // ---- source blocks -----------------------------------------------------------
  const [sourceEdit, setSourceEdit] = useState<{ pos: number; text: string } | null>(null);

  // ---- the "@" and "/" pickers ------------------------------------------------
  const [suggest, setSuggest] = useState<(SuggestState & { at: { left: number; top: number; bottom: number } | null }) | null>(null);
  const [suggestActive, setSuggestActive] = useState(0);
  const [found, setFound] = useState<{ items: import('./Suggest').MentionItem[]; status: 'loading' | 'empty' | 'error' | null; pending: boolean }>({ items: [], status: null, pending: false });
  const slashOn = (slashMenu ?? toolbar !== false) && !locked;
  const mentionKinds: readonly MentionKind[] = mentions?.kinds ?? ['person', 'agent'];
  const suggestRows: SuggestRow[] = !suggest ? []
    : suggest.trigger === '/' ? slashRows(suggest.query, { picture: rs.can.picture, mentions: !!mentions && mentionKinds.includes('person'), items: slashItems })
      // People first, as in Google Docs: dates are the lesser use of "@" (and off with `mentions.dates: false`).
      : [...mentionRows(found.items), ...(mentions?.dates === false ? [] : dateRows(suggest.query))];
  const suggestStatus = suggest?.trigger === '@'
    ? (found.status === 'loading' ? 'Searching…'
      : found.status === 'error' ? 'Couldn’t search. Keep typing to try again.'
        : found.status === 'empty' && !suggestRows.length ? `No one matches “${suggest.query}”` : null)
    : null;
  const suggestShown = !!suggest && (suggestRows.length > 0 || !!suggestStatus);
  useEffect(() => { setSuggestActive(0); }, [suggest?.trigger, suggest?.from, suggest?.query, found.items]);
  useEffect(() => {
    if (!suggest || suggest.trigger !== '@' || !mentions) {
      setFound((f) => (f.items.length || f.status || f.pending ? { items: [], status: null, pending: false } : f));
      return undefined;
    }
    const ctl = new AbortController();
    const q = suggest.query;
    setFound((f) => ({ ...f, pending: true }));
    // "Searching…" only for a slow directory; a fast one never flickers.
    const slow = setTimeout(() => setFound((f) => (f.pending ? { ...f, status: 'loading' } : f)), 300);
    const go = setTimeout(() => {
      mentions.search(q, mentionKinds, ctl.signal).then(
        (items) => { if (!ctl.signal.aborted) setFound({ items: items.slice(0, 20), status: items.length || !q ? null : 'empty', pending: false }); },
        () => { if (!ctl.signal.aborted) setFound({ items: [], status: 'error', pending: false }); },
      );
    }, 150);
    return () => { ctl.abort(); clearTimeout(slow); clearTimeout(go); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [suggest?.trigger, suggest?.query, !!mentions]);
  // The count is said once the rows settle ("4 results"), as a combobox's list does.
  const rowCount = suggestShown ? suggestRows.length : -1;
  useEffect(() => {
    if (rowCount < 0) return;
    setSaid(rowCount === 0 ? (suggestStatus ?? '') : `${rowCount} ${rowCount === 1 ? 'result' : 'results'}`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rowCount, suggestStatus]);
  const [calendar, setCalendar] = useState<{ from: number; to: number; at: { left: number; top: number } } | null>(null);
  // The menu is placed at the trigger when it opens; a page that scrolls after (the caret brought into view, an app's
  // own scroller) would leave it behind, so any scroll or resize while it is open places it at the trigger again.
  const suggestFrom = suggest?.from ?? null;
  useEffect(() => {
    if (suggestFrom == null || typeof window === 'undefined') return undefined;
    let frame = 0;
    const place = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const c = rich.current?.coords(suggestFrom);
        if (!c) return;
        setSuggest((s) => (s && s.from === suggestFrom && (s.at?.top !== c.top || s.at?.left !== c.left) ? { ...s, at: { left: c.left, top: c.top, bottom: c.bottom } } : s));
      });
    };
    window.addEventListener('scroll', place, true);
    window.addEventListener('resize', place);
    place();
    return () => { cancelAnimationFrame(frame); window.removeEventListener('scroll', place, true); window.removeEventListener('resize', place); };
  }, [suggestFrom]);
  const pickSuggest = (i: number) => {
    const e = rich.current;
    const row = suggestRows[i];
    if (!e || !suggest || !row) return;
    const { from, to } = suggest;
    setSuggest(null);
    const p = row.pick;
    if (p.type === 'slash') {
      e.slash(from, to, p.cmd);
      if (p.cmd === 'picture') openInsertPicture();
    } else if (p.type === 'app') {
      e.slash(from, to, null);
      p.item.onSelect();
    } else if (p.type === 'mention') {
      e.insertMention(from, to, { kind: p.item.kind, id: p.item.id, label: p.item.label });
    } else if (p.type === 'date') {
      e.insertMention(from, to, { kind: 'date', id: p.iso, label: mentionDateLabel(p.iso) });
    } else {
      e.closeSuggest();
      const c = e.coords(from);
      setCalendar({ from, to, at: { left: Math.round(c?.left ?? 0), top: Math.round((c?.bottom ?? 0) + 6) } });
    }
  };
  const onSuggestKey = (key: string): boolean => {
    if (key === 'Escape') { setSuggest(null); return true; }
    if (!suggestShown) return false;
    const n = suggestRows.length;
    if (!n) return false;
    if (key === 'ArrowDown') { setSuggestActive((a) => (a + 1) % n); return true; }
    if (key === 'ArrowUp') { setSuggestActive((a) => (a - 1 + n) % n); return true; }
    if (key === 'PageDown') { setSuggestActive(n - 1); return true; }
    if (key === 'PageUp') { setSuggestActive(0); return true; }
    if (key === 'Enter' || key === 'Tab') { pickSuggest(Math.min(suggestActive, n - 1)); return true; }
    return false;
  };

  // ---- the right-click menu ---------------------------------------------------------
  const [menu, setMenu] = useState<{ x: number; y: number; target: RichTarget } | null>(null);
  const [note, setNote] = useState('');
  useEffect(() => { setNote(''); }, [value]);
  const copyText = (text: string) => {
    const done = () => setSaid('Copied');
    try {
      if (navigator.clipboard?.writeText) { navigator.clipboard.writeText(text).then(done, () => setNote('Your browser blocks copying from a menu.')); return; }
    } catch { /* falls through */ }
    setNote('Your browser blocks copying from a menu.');
  };
  // Cut and Copy go through the editor's own copy (the formatting comes along); the menu has given focus back to the text.
  const clip = (kind: 'cut' | 'copy') => {
    rich.current?.focus();
    let ok = false;
    try { ok = document.execCommand(kind); } catch { ok = false; }
    if (!ok) setNote(`Your browser blocks ${kind === 'cut' ? 'cutting' : 'copying'} from a menu. Use ${shortcutLabel(kind === 'cut' ? 'Mod-x' : 'Mod-c', apple)}.`);
  };
  const pasteBlocked = () => setNote(`Your browser blocks pasting from a menu. Use ${shortcutLabel('Mod-v', apple)} to paste.`);
  const pasteFrom = async (plain: boolean) => {
    const e = rich.current;
    if (!e) return;
    try {
      let text = '';
      let html: string | null = null;
      if (!plain && navigator.clipboard?.read) {
        for (const item of await navigator.clipboard.read()) {
          if (item.types.includes('text/html')) html = await (await item.getType('text/html')).text();
          if (item.types.includes('text/plain')) text = await (await item.getType('text/plain')).text();
        }
      } else if (navigator.clipboard?.readText) {
        text = await navigator.clipboard.readText();
      } else { pasteBlocked(); return; }
      e.paste(text, html, plain);
    } catch { pasteBlocked(); }
  };
  const [replacing, setReplacing] = useState<number | null>(null);
  const menuItems = (t: RichTarget): MenuEntry[] => {
    const out: MenuEntry[] = [];
    const sep = () => { if (out.length && out[out.length - 1] !== 'separator') out.push('separator'); };
    // Raw keys: the menu draws them (`Kbd`) for the platform.
    const k = (key: string) => key;
    if (t.kind === 'entity') {
      // Recognised words: the recogniser's actions, its chip, Ignore; then (a right-click) what any words have.
      const r = recognizerList?.find((x) => x.id === t.entity.kind);
      const pub = publicEntities().find((e) => e.id === t.entity.id);
      if (!pub) return menuItems({ kind: 'text', selection: t.selection });
      for (const a of r?.actions?.(pub) ?? []) out.push({ label: a.label, tone: a.tone, onSelect: () => onRecognizerAction?.(a.id, pub) });
      const chip = !locked && r?.chip ? r.chip(pub, recCtx) : null;
      if (chip) out.push({ label: 'Turn into chip', onSelect: () => { rich.current?.chipEntity(t.entity.id, chip); } });
      if (!locked) out.push({ label: 'Ignore', onSelect: () => { rich.current?.ignoreEntity(t.entity.id); setSaid('Ignored'); } });
      if (locked || t.only) return out;
      sep();
      out.push(...menuItems({ kind: 'text', selection: t.selection }));
      return out;
    }
    if (t.kind === 'link') {
      const safe = safeHref(t.link.href);
      out.push({ label: 'Open link', disabled: !safe || safe.platform, reason: !safe || safe.platform ? 'This link opens nowhere on its own' : undefined, onSelect: () => openHref(t.link.href) });
      if (!locked) out.push({ label: 'Edit link…', onSelect: openLinkForm });
      out.push({ label: 'Copy link address', onSelect: () => copyText(t.link.href) });
      if (!locked) out.push({ label: 'Remove link', onSelect: () => rich.current?.removeLink(t.link.from, t.link.to) });
      sep();
    }
    if (t.kind === 'mention') {
      const ref = { kind: t.mention.kind as never, id: t.mention.id };
      const to = t.mention.kind !== 'date' ? resolveMention?.(ref)?.href : undefined;
      const safe = to ? safeHref(to) : null;
      out.push({ label: 'Open', disabled: !safe || safe.platform, reason: !safe || safe.platform ? 'Nothing to open for this mention' : undefined, onSelect: () => { if (safe && !safe.platform) window.location.assign(safe.href); } });
      out.push({ label: t.mention.kind === 'date' ? 'Copy date' : 'Copy name', onSelect: () => copyText(t.mention.kind === 'date' ? t.mention.id : (resolveMention?.(ref)?.label ?? t.mention.label)) });
      if (!locked) out.push({ label: 'Remove', tone: 'danger', onSelect: () => rich.current?.removeAt(t.pos) });
      return out;
    }
    if (t.kind === 'picture') {
      if (!locked && t.picture.src) out.push({ label: 'Describe…', onSelect: () => openDescribe(t.picture.pos) });
      if (!locked && t.picture.src && !t.picture.status) {
        const size = pictureSizeOf(t.picture.src).size;
        out.push({
          label: 'Size', onSelect: () => {},
          items: ([['small', 'Small'], ['medium', 'Medium'], ['full', 'Full width']] as const).map(([v, name]) => ({ label: name, checked: size === v, onSelect: () => setPictureSize(t.picture.pos, v) })),
        });
      }
      if (commentsOn && !disabled && !t.picture.status) out.push({ label: 'Comment', shortcut: k('Mod-Alt-m'), disabled: !!commentsOff, reason: commentsOff, onSelect: startComment });
      if (!locked && onUploadImage) out.push({ label: 'Replace…', onSelect: () => { setReplacing(t.picture.pos); fileRef.current?.click(); } });
      out.push({ label: 'Copy picture', shortcut: k('Mod-c'), onSelect: () => clip('copy') });
      if (!locked) { sep(); out.push({ label: 'Remove picture', tone: 'danger', onSelect: () => rich.current?.removeAt(t.picture.pos) }); }
      return out;
    }
    // The browser's spelling suggestions are in its own menu: this row says how to get there.
    if (!locked && contextMenu === 'kit') {
      out.push({ label: 'Spelling suggestions', disabled: true, reason: 'Shift+right-click for the browser’s menu', onSelect: () => {} });
      sep();
    }
    if (!locked) out.push({ label: 'Cut', shortcut: k('Mod-x'), disabled: !t.selection, onSelect: () => clip('cut') });
    out.push({ label: 'Copy', shortcut: k('Mod-c'), disabled: !t.selection, onSelect: () => clip('copy') });
    if (!locked) {
      out.push({ label: 'Paste', shortcut: k('Mod-v'), onSelect: () => { void pasteFrom(false); } });
      out.push({ label: 'Paste without formatting', shortcut: k('Mod-Shift-v'), onSelect: () => { void pasteFrom(true); } });
    }
    sep();
    if (!locked && t.kind === 'text' && rs.can.link) out.push({ label: 'Link…', shortcut: k('Mod-k'), onSelect: openLinkForm });
    if (commentsOn && !disabled) out.push({ label: 'Comment', shortcut: k('Mod-Alt-m'), disabled: !!commentsOff, reason: commentsOff, onSelect: startComment });
    if (!locked && rs.can.style && t.kind === 'text') {
      out.push({
        label: 'Style', onSelect: () => {},
        items: (['paragraph', 'heading1', 'heading2', 'heading3', 'quote', 'code'] as RichStyle[]).map((st) => ({
          label: STYLE_NAMES[st]!, checked: rs.style === st,
          onSelect: () => { if (st !== rs.style || st === 'paragraph') run(st === 'code' ? 'codeblock' : st); },
        })),
      });
    }
    if (!locked && rs.can.marks && t.selection) {
      out.push({ label: 'Bold', shortcut: k('Mod-b'), checked: rs.marks.bold, onSelect: () => run('bold') });
      out.push({ label: 'Italic', shortcut: k('Mod-i'), checked: rs.marks.italic, onSelect: () => run('italic') });
      out.push({ label: 'Strikethrough', shortcut: k('Mod-Shift-x'), checked: rs.marks.strike, onSelect: () => run('strike') });
    }
    if (!locked && t.kind === 'table') {
      sep();
      out.push(...tableItems);
    }
    while (out[out.length - 1] === 'separator') out.pop();
    return out;
  };
  const closeMenu = () => { setMenu(null); rich.current?.focus(); };

  // ---- comments -----------------------------------------------------------------------
  const rootRef = useRef<HTMLDivElement>(null);
  // A document's toolbar: stuck to the top once the page has scrolled past where it sits (an empty marker just above it, watched as it leaves the window).
  const stuckRef = useRef<HTMLSpanElement>(null);
  const [stuck, setStuck] = useState(false);
  useEffect(() => {
    const el = stuckRef.current;
    if (!documentView || !el || typeof IntersectionObserver === 'undefined') return undefined;
    const top = parseFloat(getComputedStyle(el).getPropertyValue('--strata-md-sticky-top')) || 0;
    const io = new IntersectionObserver(([e]) => setStuck(!e.isIntersecting && e.boundingClientRect.top < top + 1), { rootMargin: `${-top}px 0px 0px 0px` });
    io.observe(el);
    return () => io.disconnect();
  }, [documentView, engineState]);
  // A document's toolbar lies over the page: its height, measured, is the room the text leaves for it at the top.
  useEffect(() => {
    const bar = toolbarRef.current;
    const root = rootRef.current;
    if (!documentView || !bar || !root) return undefined;
    const set = () => { if (bar.offsetHeight > 0) root.style.setProperty('--strata-md-bar-h', `${bar.offsetHeight}px`); };
    set();
    if (typeof ResizeObserver === 'undefined') return () => root.style.removeProperty('--strata-md-bar-h');
    const ro = new ResizeObserver(set);
    ro.observe(bar);
    return () => { ro.disconnect(); root.style.removeProperty('--strata-md-bar-h'); };
  }, [documentView, engineState]);
  // The pane rule (`collapse.ts`): narrower than 720px of editor (back at 736), the rail folds to markers.
  const narrow = useContainerBelow(rootRef, PANE_COLLAPSE_BELOW);
  const commentsOn = !!comments && mode === 'rich';
  /** Comments can't be added now: the controls stay, disabled with this reason. */
  const commentsOff = comments?.unavailable || undefined;
  const [draft, setDraft] = useState<{ anchor: CommentAnchor } | null>(null);
  const [activeThread, setActiveThread] = useState<string | null>(null);
  const [unanchored, setUnanchored] = useState<string[]>([]);
  const [order, setOrder] = useState<string[]>([]);
  const paneRef = useRef<HTMLElement>(null);
  const railRef = useRef<HTMLElement>(null);
  const openCount = comments?.threads.filter((t) => !t.resolved).length ?? 0;
  // The toolbar's tally counts comments, as each thread's marker in the margin does (not threads).
  const openComments = comments?.threads.reduce((n, t) => n + (t.resolved ? 0 : t.comments.length), 0) ?? 0;
  const resolvedCount = (comments?.threads.length ?? 0) - openCount;
  const [showResolved, setShowResolved] = useState(false);
  // The rail: docked beside the text whenever there is something in it (and room for it).
  const railWide = commentsOn && commentsView === 'rail' && !narrow;
  const railDocked = railWide && (openCount > 0 || !!draft || (showResolved && resolvedCount > 0));
  // The full list: always open (`panel`), or opened from the toolbar's Comments button (markers).
  const [panelOpen, setPanelOpen] = useState(commentsView === 'panel');
  useEffect(() => { setPanelOpen(commentsView === 'panel'); }, [commentsView]);
  // The rail docking again closes a list opened while it was folded.
  useEffect(() => { if (railWide) setPanelOpen(false); }, [railWide]);
  const paneShown = commentsOn && panelOpen && !railWide;
  const markersOn = commentsOn && !paneShown && !railWide;
  // With markers: the thread open in a popover (`focus`: opened into, from its marker or F6).
  const [openThread, setOpenThread] = useState<{ id: string; focus: boolean } | null>(null);
  const popRef = useRef<HTMLDivElement>(null);
  const writeRef = useRef<HTMLDivElement>(null);
  useEffect(() => { if (!markersOn) setOpenThread(null); }, [markersOn]);
  // A thread pointed at, its words or its card: both are marked.
  const [hoverThread, setHoverThread] = useState<string | null>(null);
  useEffect(() => { if (!railDocked) setHoverThread(null); }, [railDocked]);
  const latestComments = useRef(comments);
  latestComments.current = comments;
  const drawn = (list: readonly CommentThread[] = comments?.threads ?? []) => [
    ...list.filter((t) => !t.resolved).map((t) => ({ id: t.id, anchor: t.anchor })),
    ...(draft ? [{ id: DRAFT, anchor: draft.anchor }] : []),
  ];
  const threadKey = JSON.stringify(drawn().map((t) => [t.id, t.anchor?.exact, t.anchor?.start]));
  useEffect(() => {
    const e = rich.current;
    if (!e || !commentsOn || engineState !== 'ready') return;
    const missing = e.setComments(drawn());
    setUnanchored(missing);
    setOrder(e.commentOrder().filter((id) => id !== DRAFT));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [threadKey, commentsOn, engineState]);
  // An edit moved the highlights: when the writing pauses for a second, the moved anchors go to the app.
  const moved = useRef<ReturnType<typeof setTimeout> | null>(null);
  const flushMoved = () => {
    moved.current = null;
    const e = rich.current;
    const c = latestComments.current;
    if (!e || !c) return;
    let now = e.commentAnchors().filter((a) => a.id !== DRAFT);
    // A thread whose words went (deleted, then perhaps undone): look for its words again from its stored anchor.
    if (c.threads.some((t) => !t.resolved && !now.some((a) => a.id === t.id))) {
      // The draft is kept as it is drawn now (a closure's draft may be stale by a second).
      const draftNow = e.commentAnchors().filter((x) => x.id === DRAFT);
      e.setComments([...c.threads.filter((t) => !t.resolved).map((t) => ({ id: t.id, anchor: t.anchor })), ...draftNow]);
      now = e.commentAnchors().filter((a) => a.id !== DRAFT);
    }
    const ids = new Set(now.map((a) => a.id));
    setOrder(e.commentOrder().filter((id) => id !== DRAFT));
    setUnanchored(c.threads.filter((t) => !t.resolved && !ids.has(t.id)).map((t) => t.id));
    const byId = new Map(c.threads.map((t) => [t.id, t]));
    const changes = now.filter((a) => {
      const was = byId.get(a.id)?.anchor;
      return !was || was.exact !== a.anchor.exact || was.start !== a.anchor.start || was.prefix !== a.anchor.prefix || was.suffix !== a.anchor.suffix;
    });
    if (changes.length) c.onAnchorsChange?.(changes);
  };
  const onCommentsMoved = () => {
    if (moved.current) clearTimeout(moved.current);
    moved.current = setTimeout(() => live.current.flushMoved(), 1000);
  };
  // Leaving with moves not yet sent sends them now: the app's anchors are never older than the text it was given.
  useEffect(() => () => { if (moved.current) { clearTimeout(moved.current); live.current.flushMoved(); } }, []);
  // The caret's thread is the current one.
  const caretThread = rs.threads.filter((id) => id !== DRAFT).slice(-1)[0] ?? null;
  // The caret leaving the words leaves no thread current (Next then starts from the first).
  useEffect(() => { setActiveThread(caretThread); }, [caretThread]);
  // An open thread's words are the current ones; the caret leaving them closes one it didn't open into.
  useEffect(() => { if (openThread) setActiveThread(openThread.id); }, [openThread]);
  useEffect(() => {
    if (openThread && !openThread.focus && rs.focused && caretThread !== openThread.id) setOpenThread(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [caretThread]);
  const closeThread = (back: boolean) => {
    const id = openThread?.id ?? null;
    setOpenThread(null);
    if (back) { if (id) rich.current?.activateComment(id, true); rich.current?.focus(); }
  };
  useEffect(() => { rich.current?.activateComment(activeThread); }, [activeThread, engineState, threadKey]);
  // A card made current by a press on it (not on a control) holds no focus, so its Escape reaches the document.
  useEffect(() => {
    if (!railDocked || !activeThread) return undefined;
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      const t = e.target as HTMLElement | null;
      if (t && t !== document.body && !railRef.current?.contains(t)) return;
      setActiveThread(null);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [railDocked, activeThread]);
  useEffect(() => { rich.current?.hoverComment(hoverThread); }, [hoverThread, engineState, threadKey]);
  const startComment = () => {
    const e = rich.current;
    if (!e || !commentsOn || disabled) return;
    if (commentsOff) { setSaid(commentsOff); return; }
    const sel = e.selectionAnchor();
    if (!sel) { setSaid('Select the words to comment on.'); return; }
    setOpenThread(null);
    setDraft({ anchor: sel.anchor });
  };
  const stepThread = (dir: 1 | -1) => {
    const ids = order.filter((id) => comments?.threads.some((t) => t.id === id && !t.resolved));
    if (!ids.length) { setSaid('No comments'); return; }
    const at = activeThread ? ids.indexOf(activeThread) : -1;
    const next = ids[at < 0 ? (dir > 0 ? 0 : ids.length - 1) : (at + dir + ids.length) % ids.length];
    setActiveThread(next);
    rich.current?.activateComment(next, true);
    // With markers, each step opens that thread's popover (the focus stays in the text); the rail and the list mark its card.
    if (markersOn) setOpenThread({ id: next, focus: false });
    const t = comments?.threads.find((x) => x.id === next);
    const first = t?.comments[0];
    setSaid(`Comment ${ids.indexOf(next) + 1} of ${ids.length}${first ? `, ${first.author.name}: ${first.body.slice(0, 80)}` : ''}`);
  };
  const toPane = () => {
    // The rail: the comment being written, else the current thread's card, else the first card in view.
    if (railDocked) {
      const rail = railRef.current;
      if (!rail) return false;
      const cards = Array.from(rail.querySelectorAll<HTMLElement>('[data-rail-card]'));
      const card = cards.find((c) => c.dataset.railCard === DRAFT)
        ?? (activeThread ? cards.find((c) => c.dataset.railCard === activeThread) : undefined)
        ?? cards.find((c) => parseFloat(c.style.top) >= 0) ?? cards[0];
      const target = card && ['[contenteditable="true"]', '[data-reply]', 'button:not([disabled])'].map((q) => card.querySelector<HTMLElement>(q)).find(Boolean);
      target?.focus();
      return !!target;
    }
    // Markers: F6 goes into the open thread's popover, if one is open.
    if (!paneShown) {
      if (!openThread) return false;
      setOpenThread({ id: openThread.id, focus: true });
      // Its reply box, else its Reply, else its first button (a selector list would take the first in document order).
      const box = popRef.current;
      const target = box && ['[contenteditable="true"]', '[data-reply]', 'button:not([disabled])'].map((q) => box.querySelector<HTMLElement>(q)).find(Boolean);
      target?.focus();
      return true;
    }
    const pane = paneRef.current;
    if (!pane) return false;
    const card = activeThread ? pane.querySelector<HTMLElement>(`[data-thread-card="${cssEscape(activeThread)}"]`) : null;
    // The thread's Reply (the first thread's with none current), as in Docs; not a timestamp's tip.
    const within = card ?? pane;
    const target = within.querySelector<HTMLElement>('[contenteditable="true"], [data-reply]') ?? within.querySelector<HTMLElement>('button:not([disabled]), textarea, input');
    target?.focus();
    return !!target;
  };
  // ---- the outline ------------------------------------------------------------------------
  const headings = mode === 'rich' && engineState === 'ready' ? rs.headings : [];
  const outlineOn = mode === 'rich' && engineState === 'ready' && (outline === true || (outline === 'auto' && headings.length >= 2));
  // The same pane rule, on what the outline leaves: it docks only while the text and the rail beside it still
  // have the rule's 720px, so the outline never folds the rail (the comments come first, as in Docs and Word).
  const outlineNarrow = useContainerBelow(rootRef, PANE_COLLAPSE_BELOW + OUTLINE_WIDTH);
  const [outlineShown, setOutlineShown] = usePersistedOpen(persistKey ? `${persistKey}.outline` : undefined, true);
  const outlineDocked = outlineOn && !outlineNarrow && outlineShown;
  // A document keeps its columns whatever is in them (Google Docs' page does not move): the outline's room while the
  // outline may show (before the engine is in, before a second heading), the rail's while comments are on, so the
  // text's edge is the same loading, empty, with or without headings, and before and after the first comment.
  const outlineRoom = documentView && outline !== false && !outlineNarrow && outlineShown;
  const docColumns = documentColumns(outlineRoom || outlineDocked ? OUTLINE_WIDTH : null, railWide ? RAIL_WIDTH : null);
  const outlineRef = useRef<HTMLElement>(null);
  const outlineHide = useRef<HTMLButtonElement>(null);
  const outlineShow = useRef<HTMLButtonElement>(null);
  // Hiding moves the focus to the control that shows it again, and showing to the hide control (`CollapsiblePane`).
  const outlineMoved = useRef<'show' | 'hide' | null>(null);
  useEffect(() => {
    if (outlineMoved.current === 'hide') outlineShow.current?.focus();
    if (outlineMoved.current === 'show') outlineHide.current?.focus();
    outlineMoved.current = null;
  }, [outlineShown]);
  // Folded: the outline is a drawer. A heading picked there is gone to once the drawer has given the focus back.
  const [outlineSheet, setOutlineSheet] = useState(false);
  const goAfterSheet = useRef<number | null>(null);
  useEffect(() => {
    if (outlineSheet || goAfterSheet.current == null) return;
    rich.current?.goTo(goAfterSheet.current);
    goAfterSheet.current = null;
  }, [outlineSheet]);
  // Room again while the drawer is open: it docks, shown.
  useEffect(() => {
    if (outlineNarrow || !outlineSheet) return;
    setOutlineSheet(false);
    setOutlineShown(true);
  }, [outlineNarrow, outlineSheet, setOutlineShown]);
  const headingTop = (pos: number) => rich.current?.coords(pos + 1)?.top ?? null;

  // ---- the view's place (following someone through the text) -------------------------------------------------
  /** A scroll to `scrollAnchor` is under way: scrolling reads as the program's until it settles or the person acts. */
  const programScroll = useRef(false);
  const programIdle = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const settleProgram = () => {
    clearTimeout(programIdle.current);
    programIdle.current = setTimeout(() => { programScroll.current = false; }, 200);
  };
  const pendingAnchor = useRef<number | null>(null);
  const reveal = () => {
    const at = pendingAnchor.current;
    if (at == null || !rich.current || mode !== 'rich' || engineState !== 'ready') return;
    if (!rich.current.revealBlock(at, !motionReduced())) return;
    pendingAnchor.current = null;
    // The scroll events come after this call: they read as the program's.
    programScroll.current = true;
    settleProgram();
  };
  useEffect(() => {
    const m = /^block:(\d+)$/.exec(scrollAnchor ?? '');
    pendingAnchor.current = m ? Number(m[1]) : null;
    reveal();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scrollAnchor, engineState, mode]);
  // A block not drawn yet (the shared document still arriving): try again as the text changes.
  useEffect(() => { if (pendingAnchor.current != null) reveal(); });
  const onViewportRef = useRef(onViewportChange);
  onViewportRef.current = onViewportChange;
  useEffect(() => {
    if (!onViewportChange || mode !== 'rich' || engineState !== 'ready') return undefined;
    let frame = 0;
    let byUser = false;
    let sent: string | null = null;
    const report = () => {
      frame = 0;
      const boxes = rich.current?.blockBoxes() ?? [];
      // The view starts below the text box's own top, the window's and a document's sticky toolbar (as the outline reads it).
      const view = host.current?.querySelector<HTMLElement>('.ProseMirror')?.getBoundingClientRect();
      const top = Math.max(view?.top ?? 0, 0, documentView ? toolbarRef.current?.getBoundingClientRect().bottom ?? 0 : 0);
      const at = boxes.findIndex((b) => b != null && b.bottom > top + 1);
      const anchor = `block:${at < 0 ? Math.max(0, boxes.length - 1) : at}`;
      const source = byUser ? 'user' : 'program';
      byUser = false;
      if (anchor === sent) return;
      sent = anchor;
      onViewportRef.current?.(anchor, source);
    };
    const onScroll = () => {
      if (programScroll.current) settleProgram(); else byUser = true;
      if (!frame) frame = requestAnimationFrame(report);
    };
    // The person's own wheel, touch, keys or pointer end a scroll the program started.
    const mine = () => { programScroll.current = false; };
    document.addEventListener('scroll', onScroll, { passive: true, capture: true });
    for (const t of ['wheel', 'touchstart', 'keydown', 'pointerdown'] as const) window.addEventListener(t, mine, { passive: true, capture: true });
    return () => {
      if (frame) cancelAnimationFrame(frame);
      document.removeEventListener('scroll', onScroll, { capture: true });
      for (const t of ['wheel', 'touchstart', 'keydown', 'pointerdown'] as const) window.removeEventListener(t, mine, { capture: true });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [!!onViewportChange, mode, engineState, documentView]);
  useEffect(() => () => clearTimeout(programIdle.current), []);

  // ---- the others (editing with others) -------------------------------------------------------
  const peers: CollabPeer[] = useMemo(() => {
    const b = collabBinding.current;
    const v = rich.current?.view;
    if (!b || !v || engineState !== 'ready') return [];
    return b.peers(v.state).map((p) => {
      let section: string | null = null;
      if (p.pos != null) for (const h of headings) { if (h.pos <= p.pos) section = h.text; else break; }
      return { clientId: p.clientId, user: p.user, tint: p.tint, section, idle: p.idle };
    });
    // The others move with their awareness (the tick) and the sections with the headings.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [peerTick, headings, engineState]);
  const peersKey = JSON.stringify(peers);
  useEffect(() => { if (collab?.onPresence) collab.onPresence(JSON.parse(peersKey) as CollabPeer[]); }, [peersKey, collab]);
  /** Who is in each section, by the heading's index in the outline. */
  const editingIn = useMemo(() => {
    const m = new Map<number, CollabPeer[]>();
    if (collab?.outlinePresence === false) return m;
    for (const p of peers) {
      if (p.section == null) continue;
      const at = headings.findIndex((h) => h.text === p.section);
      if (at >= 0) m.set(at, [...(m.get(at) ?? []), p]);
    }
    return m;
  }, [peers, headings, collab?.outlinePresence]);
  const collabStatus = collab ? collab.status ?? 'connected' : null;

  // ---- F6: toolbar → outline → text → comments, in turn (Shift+F6 the other way) -------------
  type Region = 'toolbar' | 'outline' | 'text' | 'comments';
  const REGIONS: readonly Region[] = ['toolbar', 'outline', 'text', 'comments'];
  const regionBox = (r: Region): Element | null => {
    switch (r) {
      case 'toolbar': return showToolbar ? toolbarRef.current : null;
      case 'outline': return outlineDocked ? outlineRef.current : null;
      case 'text': return writeRef.current;
      default: return railDocked ? railRef.current : paneShown ? paneRef.current : markersOn && openThread ? popRef.current : null;
    }
  };
  const enterRegion = (r: Region): boolean => {
    const box = regionBox(r);
    if (!box) return false;
    if (r === 'toolbar') {
      const all = controls();
      const b = all.find((x) => x.tabIndex === 0) ?? all[0];
      b?.focus();
      return !!b;
    }
    if (r === 'outline') {
      const b = box.querySelector<HTMLElement>('[aria-current="location"]') ?? box.querySelector<HTMLElement>('.strata-md-outline__item, button');
      b?.focus();
      return !!b;
    }
    if (r === 'text') { rich.current?.focus(); return true; }
    return toPane();
  };
  /** Moves to the next region that can take the focus; false when there is none besides this one. */
  const cycleRegions = (from: Node, dir: 1 | -1): boolean | null => {
    // The comments first: a popover is outside the editor's box, the markers inside the text's.
    const at = (['comments', 'toolbar', 'outline', 'text'] as const).find((r) => regionBox(r)?.contains(from));
    if (!at) return null;
    const i = REGIONS.indexOf(at);
    for (let n = 1; n < REGIONS.length; n += 1) {
      if (enterRegion(REGIONS[(i + dir * n + REGIONS.length * 2) % REGIONS.length])) return true;
    }
    return false;
  };

  // The exported (forwardRef) editor: inside this function its own name is the bare render function.
  const composer: CommentComposer = (p) => (
    <Composer
      label={p.label}
      hideLabel
      toolbar={false}
      rows={2}
      maxRows={8}
      value={p.value}
      onChange={p.onChange}
      onSubmit={p.onSubmit}
      placeholder={p.placeholder}
      mentions={mentions}
      resolveMention={resolveMention}
      autoFocus={p.autoFocus}
    />
  );

  // ---- find, help ---------------------------------------------------------------------
  const [findOpen, setFindOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const onCommand = (c: RichShellCommand): boolean => {
    switch (c) {
      case 'comment': if (!commentsOn) return false; startComment(); return true;
      case 'next-comment': if (!commentsOn) return false; stepThread(1); return true;
      case 'prev-comment': if (!commentsOn) return false; stepThread(-1); return true;
      case 'find': setFindOpen(true); return true;
      case 'find-page': if (!documentView) return false; setFindOpen(true); return true;
      case 'help': setHelpOpen(true); return true;
      default: return false;
    }
  };

  const live = useRef({ onSuggestKey, onCommand, onCommentsMoved, flushMoved });
  live.current = { onSuggestKey, onCommand, onCommentsMoved, flushMoved };

  // ---- recognisers ---------------------------------------------------------------------
  const ctxKey = `${recognizeContext?.now?.getTime() ?? ''}|${recognizeContext?.timeZone ?? ''}|${recognizeContext?.locale ?? ''}`;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const recCtx = useMemo(() => recognizerContext(recognizeContext), [ctxKey]);
  const recOn = !!recognizerList?.length && (!locked || recognizeReadOnly);
  const recList = useRef(recognizerList);
  recList.current = recognizerList;
  const recKey = (recognizerList ?? []).map((r) => r.id).join('|');
  const speak = (r: Recognizer | undefined, value: string, text: string) =>
    `${r?.label ?? 'recognised'}, ${r?.describe?.({ value, text }, recCtx) ?? text}, has actions`;
  const engineRecs = useMemo(() => (recognizerList ?? []).map((r) => ({
    id: r.id,
    chipKind: r.chipKind,
    scan: (text: string) => { const now = recList.current?.find((x) => x.id === r.id) ?? r; return runRecognizer(now, text, recCtx); },
    speak: (value: string, text: string) => speak(recList.current?.find((x) => x.id === r.id) ?? r, value, text),
  // eslint-disable-next-line react-hooks/exhaustive-deps
  })), [recKey, recCtx]);
  const recLive = useRef({ recognizers: engineRecs, on: recOn });
  recLive.current = { recognizers: engineRecs, on: recOn };
  useEffect(() => { rich.current?.rescanEntities(); }, [engineRecs, recOn]);
  const publicEntities = (): RecognizedEntity[] => (rich.current?.entities() ?? []).map((e) => ({
    id: e.id, kind: e.kind, value: e.value, text: e.text, from: e.start, to: e.end, chip: e.chip,
  }));
  const entitiesTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onEntitiesRef = useRef(onEntities);
  onEntitiesRef.current = onEntities;
  const entitiesChanged = () => {
    if (!onEntitiesRef.current) return;
    if (entitiesTimer.current) clearTimeout(entitiesTimer.current);
    entitiesTimer.current = setTimeout(() => { entitiesTimer.current = null; onEntitiesRef.current?.(publicEntities()); }, 300);
  };
  useEffect(() => () => { if (entitiesTimer.current) clearTimeout(entitiesTimer.current); }, []);
  // Said once as the caret enters recognised words (the underline is not read).
  const entityId = rs.focused ? rs.entity?.id ?? null : null;
  useEffect(() => {
    if (!entityId || !rs.entity) return;
    const r = recognizerList?.find((x) => x.id === rs.entity!.kind);
    setSaid(`${speak(r, rs.entity.value, rs.entity.text)}. ${shortcutLabel('Alt-Enter', apple)} for them.`);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entityId]);

  // ---- the engines ---------------------------------------------------------------
  const richOptions = () => ({
    parent: host.current!,
    value,
    onChange: (next: string) => { pushed.current = next; sentUp.current += 1; onChange(next); },
    onState: setRs,
    onSubmit,
    submitOnEnter,
    onLinkRequest: openLinkForm,
    // One deliberate key, one sentence: said once per press (a repeat re-announces).
    onUnderlineRequest: () => setSaid((p) => (p === UNDERLINE_REASON ? `${UNDERLINE_REASON}\u00a0` : UNDERLINE_REASON)),
    onOpenLink: openHref,
    onTabFromLink: focusCard,
    onFocusToolbar: () => {
      const all = controls();
      (all.find((b) => b.tabIndex === 0) ?? all[0])?.focus();
    },
    onEditSource: (pos: number, text: string) => { if (!locked) setSourceEdit({ pos, text }); },
    onPictureUploaded: openDescribe,
    onUploadImage,
    onPictureAdded: openDescribe,
    pictureAllowed: (src: string) => verdictOf(pictureSizeOf(src.trim()).src).ok,
    mountImage,
    ...(renderMention ? { mountMention } : {}),
    onPasteText: (text: string) => pasteLive.current?.(text) ?? null,
    sourceButtonClass: buttonClasses('link', 'sm'),
    attributes: contentAttributes(),
    editable,
    readOnly: locked,
    placeholder,
    triggers: [...(slashOn ? ['/' as const] : []), ...(mentions && !locked ? ['@' as const] : [])],
    onSuggest: setSuggest,
    // Through `live`: a key can arrive before the effect that hands the engine this render's options has run.
    onSuggestKey: (key: string) => live.current.onSuggestKey(key),
    onContextMenu: contextMenu === 'kit' && !disabled ? (m: { x: number; y: number; target: RichTarget }) => { setSuggest(null); setMenu(m); } : undefined,
    onCommand: (c: RichShellCommand) => live.current.onCommand(c),
    onCommentsMoved: () => live.current.onCommentsMoved(),
    count: showCount,
    countTitle: !documentView,
    recognize: () => recLive.current,
    onEntitiesChange: entitiesChanged,
    onEntityMenu: (m: { x: number; y: number; entity: RichEntity }) => { setSuggest(null); setMenu({ x: m.x, y: m.y, target: { kind: 'entity', selection: false, entity: m.entity, only: true } }); },
  });
  const sourceOptions = () => ({
    parent: host.current!,
    value,
    onChange: (next: string) => { pushed.current = next; sentUp.current += 1; onChange(next); },
    onFormat: (id: FormatId) => {
      const e = source.current;
      if (!e || locked) return;
      if (id === 'link') { e.apply(format('link', e.value(), e.selection(), { href: 'https://' })); return; }
      e.apply(format(id, e.value(), e.selection()));
    },
    onLink: () => {
      const e = source.current;
      if (e && !locked) e.apply(format('link', e.value(), e.selection(), { href: 'https://' }));
    },
    onSubmit,
    submitOnEnter,
    attributes: contentAttributes(),
    editable,
    readOnly: locked,
    placeholder,
    reducedMotion: reduced,
  });

  // Mount the engine for the mode; a mode change swaps it (the value carries over, focus too).
  const refocus = useRef(false);
  const autoFocused = useRef(false);
  const focusWhenShown = useRef(false);
  const focusAtEnd = useRef(false);
  useEffect(() => {
    if (engineState !== 'ready' || !focusWhenShown.current) return;
    focusWhenShown.current = false;
    // Opened to write (a reply, an edit): the caret after the words already there, as Google Docs' comment edit.
    if (!source.current && focusAtEnd.current) rich.current?.focus('end');
    else (source.current ?? rich.current)?.focus();
    focusAtEnd.current = false;
  }, [engineState]);
  const latest = useRef({ richOptions, sourceOptions, collab });
  latest.current = { richOptions, sourceOptions, collab };
  useEffect(() => {
    let cancelled = false;
    const hadFocus = refocus.current || (typeof document !== 'undefined' && !!host.current?.parentElement?.contains(document.activeElement));
    refocus.current = false;
    setEngineState((s) => (s === 'ready' ? 'pending' : s));
    const shared = mode === 'rich' ? latest.current.collab : undefined;
    // With others: the binding too, then the first sync, then the seed (only into an empty document).
    const load: Promise<unknown> = mode === 'source' ? loadSource() : shared
      ? Promise.all([loadRich(), loadCollab(), shared.whenSynced]).then(([m, c]) => {
        if (cancelled) return m;
        const field = shared.field ?? c.DEFAULT_FIELD;
        c.seedIfEmpty(shared.doc, field, latest.current.richOptions().value);
        collabBinding.current = c.bindCollab({
          doc: shared.doc, field, awareness: shared.awareness, user: shared.user, tintOf,
          onPeers: () => setPeerTick((n) => n + 1),
        });
        return m;
      })
      : loadRich();
    load.then((m) => {
      if (cancelled || !host.current) return;
      host.current.replaceChildren();
      if (mode === 'source') source.current = (m as typeof import('./engine')).createEngine(latest.current.sourceOptions());
      else rich.current = (m as typeof import('./rich/engine')).createRichEngine({ ...latest.current.richOptions(), collab: collabBinding.current ?? undefined });
      pushed.current = latest.current.richOptions().value;
      // Focus waits for the render that shows the engine: a browser won't focus inside a hidden box.
      focusAtEnd.current = autoFocus && !autoFocused.current && !hadFocus;
      focusWhenShown.current = hadFocus || document.activeElement === area.current || (autoFocus && !autoFocused.current);
      autoFocused.current = true;
      setEngineState('ready');
    }).catch(() => { if (!cancelled) setEngineState('failed'); });
    return () => {
      cancelled = true;
      rich.current?.destroy(); rich.current = null;
      source.current?.destroy(); source.current = null;
      collabBinding.current?.destroy(); collabBinding.current = null;
      setRs(EMPTY_STATE);
    };
  }, [mode, collab?.doc]);

  // Keep the live engine in step with the props.
  useEffect(() => {
    if (rich.current) rich.current.update(richOptions());
    if (source.current) source.current.update(sourceOptions());
    // A render older than the engine's last change can't speak for the parent: the one that answers that change follows.
    if (value !== pushed.current && sentUp.current === sentAtRender) {
      pushed.current = value;
      rich.current?.setValue(value);
      source.current?.setValue(value);
    }
  });
  const attrKey = JSON.stringify(contentAttributes());
  useEffect(() => {
    const a = JSON.parse(attrKey);
    rich.current?.setAttributes(a);
    source.current?.setAttributes(a);
  }, [attrKey, engineState]);
  useEffect(() => { rich.current?.setEditable(editable, locked); source.current?.setEditable(editable, locked); }, [editable, locked, engineState]);
  useEffect(() => { rich.current?.setPlaceholder(placeholder); source.current?.setPlaceholder(placeholder); }, [placeholder, engineState]);

  const { lf, out } = lineBreaks(value);
  useImperativeHandle(ref, () => ({
    focus: () => ((rich.current ?? source.current)?.focus() ?? area.current?.focus()),
    insert: (text, at = 'cursor') => {
      if (rich.current) { rich.current.insertMarkdown(text, at); return; }
      const cur = source.current?.value() ?? lf;
      const pos = at === 'end' ? cur.length : (source.current?.selection().to ?? area.current?.selectionEnd ?? cur.length);
      const r = { changes: [{ from: pos, to: pos, insert: text }], selection: { anchor: pos + text.length, head: pos + text.length } };
      if (source.current) source.current.apply(r);
      else onChange(out(applyEdits(cur, r.changes)));
    },
    replaceRange: (from, to, text) => {
      const a = Math.max(0, Math.min(from, lf.length));
      const b = Math.max(a, Math.min(to, lf.length));
      if (source.current) { source.current.apply({ changes: [{ from: a, to: b, insert: text }], selection: { anchor: a + text.length, head: a + text.length } }); return; }
      onChange(out(applyEdits(lf, [{ from: a, to: b, insert: text }])));
    },
    anchor: () => {
      const e = mode === 'rich' ? rich.current : null;
      if (e) return richAnchor(e, e.track());
      // The Markdown view or the plain fallback: the offset as it is now (not mapped through later edits).
      const cur = source.current?.value() ?? lf;
      const sel = source.current?.selection() ?? (area.current ? { from: area.current.selectionStart, to: area.current.selectionEnd } : { from: cur.length, to: cur.length });
      return offsetAnchor(sel.from, sel.to);
    },
    insertAt: (anchor, markdown) => {
      if (locked || !issued.has(anchor)) return null;
      const held = anchors.get(anchor);
      anchors.delete(anchor);
      const e = rich.current;
      if (held?.kind === 'rich' && e === held.engine) {
        const id = e.insertTracked(held.id, markdown);
        if (id) return richSpan(e, id);
      }
      // Held in an editor that has since been replaced (the document reloaded under it): where it was is gone, and
      // the new editor's caret is no one's choice. Null, so the words are offered to copy, never put in the wrong place.
      if (held?.kind === 'rich' && e && e !== held.engine && mode === 'rich') return null;
      if (e && mode === 'rich') {
        // Released, or from another view: at the caret, held all the same.
        const id = e.insertTracked(e.track(), markdown);
        return id ? richSpan(e, id) : null;
      }
      const cur = source.current?.value() ?? lf;
      const from = held?.kind === 'offset' ? Math.min(held.from, cur.length) : (source.current?.selection().to ?? cur.length);
      const to = held?.kind === 'offset' ? Math.min(Math.max(held.to, from), cur.length) : from;
      return offsetSpan(from, to, markdown);
    },
    decorate: (anchor, text) => {
      const held = anchors.get(anchor);
      if (held?.kind !== 'rich') return () => undefined;
      held.engine.labelTracked(held.id, text);
      return () => { if (anchors.get(anchor) === held) held.engine.labelTracked(held.id, null); };
    },
  }));

  // ---- held places (anchor / insertAt / decorate) --------------------------------
  function richAnchor(e: RichEngine, id: string): MarkdownAnchor {
    const a: MarkdownAnchor = {
      textBefore: (chars) => (anchors.get(a) ? e.trackedText(id, chars) : ''),
      alive: () => anchors.has(a) && !!e.tracked(id),
      release: () => { if (anchors.delete(a)) e.untrack(id); },
    };
    anchors.set(a, { kind: 'rich', engine: e, id });
    issued.add(a);
    return a;
  }
  function offsetAnchor(from: number, to: number): MarkdownAnchor {
    const a: MarkdownAnchor = {
      textBefore: (chars) => (source.current?.value() ?? lf).slice(0, from).slice(-Math.max(0, chars)),
      alive: () => anchors.has(a),
      release: () => { anchors.delete(a); },
    };
    anchors.set(a, { kind: 'offset', from, to });
    issued.add(a);
    return a;
  }
  function richSpan(e: RichEngine, first: string): MarkdownSpan {
    let id: string | null = first;
    return {
      text: () => (id ? e.trackedText(id) : ''),
      replace: (md) => {
        if (!id || !e.tracked(id)) return false;
        id = e.insertTracked(id, md);
        return !!id;
      },
      remove: () => { if (id && e.tracked(id)) e.insertTracked(id, ''); id = null; },
      rect: () => {
        const r = id ? e.tracked(id) : null;
        return r ? e.coords(r.to) : null;
      },
      alive: () => !!id && !!e.tracked(id),
      dispose: () => { if (id) e.untrack(id); id = null; },
    };
  }
  /** The Markdown view or the plain fallback: offsets as they were when inserted. */
  function offsetSpan(from: number, to: number, md: string): MarkdownSpan {
    const put = (a: number, b: number, text: string) => {
      const cur = source.current?.value() ?? lf;
      const x = Math.max(0, Math.min(a, cur.length));
      const y = Math.max(x, Math.min(b, cur.length));
      const r = { changes: [{ from: x, to: y, insert: text }], selection: { anchor: x + text.length, head: x + text.length } };
      if (source.current) source.current.apply(r);
      else onChange(out(applyEdits(cur, r.changes)));
    };
    put(from, to, md);
    let span: { from: number; to: number } | null = { from, to: from + md.length };
    return {
      text: () => (span ? (source.current?.value() ?? lf).slice(span.from, span.to) : ''),
      replace: (next) => { if (!span) return false; put(span.from, span.to, next); span = { from: span.from, to: span.from + next.length }; return true; },
      remove: () => { if (span) put(span.from, span.to, ''); span = null; },
      rect: () => null,
      alive: () => !!span,
      dispose: () => { span = null; },
    };
  }

  const run = (cmd: RichCommand) => {
    const e = rich.current;
    if (!e || locked) return;
    e.run(cmd);
    e.focus();
  };
  const onAreaKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    const mod = apple ? e.metaKey : e.ctrlKey;
    if (mod && e.key === 'Enter' && onSubmit) { e.preventDefault(); onSubmit(); return; }
    // Enter sends; Shift+Enter is a new line; an input method's Enter (composing, or keyCode 229) is its own.
    if (submitOnEnter && onSubmit && e.key === 'Enter' && !e.shiftKey && !e.altKey && !mod && !e.nativeEvent.isComposing && e.keyCode !== 229) {
      e.preventDefault();
      onSubmit();
    }
  };

  // ---- toolbar -----------------------------------------------------------------
  // A read-only document keeps its toolbar row, every control off (Google Docs' viewer keeps its bar); a field drops it.
  const viewOnlyBar = readOnly && documentView;
  const items = (toolbar === false || (readOnly && !documentView) ? [] : toolbar)
    .map((i) => (i === 'heading' || i === 'quote' ? 'style' : i))
    .filter((i, n, all) => all.indexOf(i) === n)
    .filter((i) => i !== 'comment' || !!comments)
    // With the list always open, the Comment button is on the bar (last), as in Google Docs; with markers, selected
    // words have their own Comment action (and Mod+Alt+M, and the right-click menu), so the bar stays as it was.
    .concat(comments && commentsView === 'panel' && toolbar !== false && !readOnly && !(toolbar as readonly string[]).includes('comment') ? ['comment' as const] : []);
  // The toolbar is drawn from the first paint, as the text box is: while the engine loads, every control
  // that will work once it is in says why it waits ("Loading the editor"), and nothing below it moves when it arrives.
  // Only an engine that failed takes it away (the fallback text box is the Markdown itself).
  const loading = engineState === 'pending';
  const richTools = mode === 'rich' && engineState !== 'failed';
  const showToolbar = (richTools && items.length > 0) || (sourceOn && engineState !== 'failed');
  const showFallback = engineState === 'failed' || (engineState === 'pending' && held.phase !== 'wait');

  // The row is the kit Toolbar (one Tab stop, roving tabindex, arrows, Home, End). A control switched off
  // with no reason (Undo with nothing to undo) cannot take focus, so it is passed over.
  const controls = () => Array.from(toolbarRef.current?.querySelectorAll<HTMLButtonElement>('[role="toolbar"] button') ?? [])
    .filter((b) => !b.disabled && !b.closest('[role="menu"]'));
  // Capture: a tooltip open on the focused control would take the first Escape for itself.
  const onToolbarKeyCapture = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'Escape' || !toolbarRef.current?.contains(e.target as Node)) return;
    // A menu open from the toolbar (Text style, Table options) closes first, back to its trigger.
    const t = e.target as HTMLElement;
    if (t.closest('[role="menu"]') || t.getAttribute('aria-expanded') === 'true') return;
    e.preventDefault();
    e.stopPropagation();
    (rich.current ?? source.current)?.focus();
  };

  const pressed = (item: MarkdownToolbarItem): boolean | undefined => {
    switch (item) {
      case 'bold': return rs.marks.bold;
      case 'italic': return rs.marks.italic;
      case 'strike': return rs.marks.strike;
      case 'code': return rs.marks.code;
      case 'codeblock': return rs.style === 'code';
      case 'bullet': return rs.list === 'bullet';
      case 'numbered': return rs.list === 'ordered';
      case 'task': return rs.list === 'task';
      default: return undefined;
    }
  };
  const off = (item: MarkdownToolbarItem): boolean => {
    if (locked) return true;
    switch (item) {
      case 'undo': return !rs.can.undo;
      case 'redo': return !rs.can.redo;
      case 'bold': case 'italic': case 'strike': case 'code': return !rs.can.marks;
      case 'link': return !rs.can.link;
      case 'indent': return !rs.can.indent;
      case 'outdent': return !rs.can.outdent;
      case 'table': return !rs.can.table;
      case 'picture': return !rs.can.picture;
      case 'divider': return !rs.can.divider;
      case 'codeblock': return !rs.can.style;
      case 'bullet': case 'numbered': case 'task': return !rs.can.list;
      default: return false;
    }
  };

  const styleItems: MenuEntry[] = (['paragraph', 'heading1', 'heading2', 'heading3', 'quote', 'code'] as RichStyle[]).map((s) => ({
    label: STYLE_NAMES[s]!,
    shortcut: STYLE_KEYS[s],
    onSelect: () => {
      // Picking the style it already has keeps it (a menu is a choice, not a toggle).
      if (s === rs.style && s !== 'paragraph') { rich.current?.focus(); return; }
      run(s === 'code' ? 'codeblock' : s);
    },
  }));
  const tableItems: MenuEntry[] = [
    { label: 'Insert row above', onSelect: () => run('row-above') },
    { label: 'Insert row below', onSelect: () => run('row-below') },
    { label: 'Insert column left', onSelect: () => run('column-left') },
    { label: 'Insert column right', onSelect: () => run('column-right') },
    'separator',
    { label: 'Delete row', onSelect: () => run('delete-row'), tone: 'danger' },
    { label: 'Delete column', onSelect: () => run('delete-column'), tone: 'danger' },
    { label: 'Delete table', onSelect: () => run('delete-table'), tone: 'danger' },
  ];

  // A menu's panel is the tooltip's child in React's tree: focus inside it would reopen the tip, and an open
  // tip takes the first Escape for itself, so the menu would not close. The tip stays for the trigger only.
  const keepTipOff = (e: { target: EventTarget; stopPropagation(): void }) => {
    if ((e.target as HTMLElement).closest?.('[role="menu"]')) e.stopPropagation();
  };
  const shownStyle = (caretSeen ? STYLE_NAMES[rs.style] : undefined) ?? 'Normal text';
  const toolButton = (item: MarkdownToolbarItem) => {
    if (item === 'style') {
      return (
        <Tooltip key="style" content="Text style" describe={false}>
          <span className="strata-md-rich__style" onFocus={keepTipOff}>
            <Menu
              label={<span className="strata-md-rich__stylename">{shownStyle}</span>}
              aria-label={`Text style: ${shownStyle}`}
              variant="ghost"
              size="sm"
              disabled={locked || loading || !rs.can.style}
              items={styleItems}
              panelClassName="strata-md-rich__stylemenu"
            />
          </span>
        </Tooltip>
      );
    }
    if (item === 'underline') {
      return (
        <Button
          key="underline" size="icon-sm" variant="ghost" aria-label="Underline" icon={<Underline aria-hidden className={I} />}
          disabled disabledReason={UNDERLINE_REASON} reasonShown tipSide="bottom"
          onMouseDown={(e) => e.preventDefault()}
        />
      );
    }
    const spec = BUTTONS[item];
    if (!spec) return null;
    const click = () => {
      if (item === 'link') { openLinkForm(); return; }
      if (item === 'picture') { openInsertPicture(); return; }
      if (item === 'comment') { startComment(); return; }
      if (spec.cmd) run(spec.cmd);
    };
    // Waiting for the engine: a control that will work once it is in stays focusable and says why it waits; one
    // the fresh document switches off anyway (Undo) is off as it will be, so the row is the same row before and after.
    const waits = loading && !off(item);
    const button = (
      <Button
        size="icon-sm"
        variant="ghost"
        aria-label={spec.name}
        aria-keyshortcuts={spec.key ? ariaShortcut(spec.key, apple) : undefined}
        // Link and Picture open their forms (dialogs), so they say so rather than being toggles.
        aria-haspopup={item === 'link' || item === 'picture' ? 'dialog' : undefined}
        aria-expanded={item === 'link' ? !!linkForm : undefined}
        pressed={pressed(item)}
        disabled={waits || off(item) || (item === 'comment' && !!commentsOff)}
        disabledReason={waits ? LOADING_REASON : item === 'comment' && commentsOff ? commentsOff : viewOnlyBar ? VIEW_ONLY_REASON : undefined}
        // View only: each glyph's tooltip says so (drawn inline, every button carried "View only" and the bar wrapped to two rows).
        reasonShown={waits || (item === 'comment' && !!commentsOff) || viewOnlyBar}
        tipSide="bottom"
        icon={spec.icon}
        onMouseDown={(e) => e.preventDefault()}
        onClick={click}
      />
    );
    // The reason's own tooltip stands in for the name tip while the control waits.
    return waits || viewOnlyBar || (item === 'comment' && commentsOff) ? <span key={item}>{button}</span> : <Tooltip key={item} content={spec.name} shortcut={spec.key} describe={false}>{button}</Tooltip>;
  };

  // ---- the link card (under the link the caret is in) --------------------------
  const card = mode === 'rich' && rs.link && (rs.focused || cardFocused) && !linkForm ? rs.link : null;
  const [cardAt, setCardAt] = useState<{ left: number; top: number } | null>(null);
  useBrowserLayoutEffect(() => {
    if (!card || !rich.current) { if (cardAt) setCardAt(null); return; }
    const c = rich.current.coords(card.from);
    const next = c ? { left: Math.round(c.left), top: Math.round(c.bottom + 6) } : { left: 0, top: 0 };
    if (!cardAt || cardAt.left !== next.left || cardAt.top !== next.top) setCardAt(next);
  });
  const formAt = linkForm && rich.current ? rich.current.coords(linkForm.from) : null;
  const safeCard = card ? safeHref(card.href) : null;

  const foot = (maxLength != null || footer || (showCount && rs.count && rs.count.words > 0)) && (
    <div className="strata-md-editor__foot">
      {/* Nothing written yet: no "0 words" under the empty page. */}
      {showCount && rs.count && rs.count.words > 0 && mode === 'rich' && (
        <span id={ids.words} className="strata-md-editor__words">
          {rs.count.words.toLocaleString()} {rs.count.words === 1 ? 'word' : 'words'} · {rs.count.characters.toLocaleString()} {rs.count.characters === 1 ? 'character' : 'characters'}
        </span>
      )}
      {maxLength != null && (
        <span id={ids.count} className="strata-md-editor__count" data-over={over ? '' : undefined}>
          <span aria-hidden>{length.toLocaleString()} / {maxLength.toLocaleString()}</span>
          <span className="strata-md-editor__hidden">{length} of {maxLength} characters</span>
        </span>
      )}
      {footer && <div className="strata-md-editor__actions">{footer}</div>}
    </div>
  );

  return (
    <div
      ref={rootRef}
      className={`strata-md-editor strata-md-rich ${className}`.trim()}
      data-mode={mode}
      data-invalid={error || over ? '' : undefined}
      data-disabled={disabled ? '' : undefined}
      data-comments={paneShown ? '' : undefined}
      data-variant={documentView ? 'document' : undefined}
      data-stuck={documentView && stuck ? '' : undefined}
      // The toolbar holds the only way to the outline (folded to a drawer, or hidden): it stays shown.
      // So does the relay's state while it is not connected (the chip is in it).
      data-bar-pinned={documentView && ((outlineOn && (outlineNarrow || !outlineShown)) || (collabStatus != null && collabStatus !== 'connected')) ? '' : undefined}
      onKeyDown={(e) => {
        // Escape in the text closes a thread's popover opened beside it.
        if (e.key === 'Escape' && openThread && !popRef.current?.contains(e.target as Node) && host.current?.contains(e.target as Node)) { setOpenThread(null); return; }
        // F6: toolbar → outline → text → comments (the rail, the list, or a thread's popover); Escape there comes back too.
        if (e.key !== 'F6' || !(commentsOn || outlineDocked) || e.altKey || e.metaKey || e.ctrlKey) return;
        const moved = cycleRegions(e.target as Node, e.shiftKey ? -1 : 1);
        if (moved === null) return;
        e.preventDefault();
        if (!moved && commentsOn) setSaid(paneShown ? 'No comments' : `No comments open. ${shortcutLabel('Mod-Alt-.', apple)} opens the next.`);
      }}
      style={{ ['--strata-md-rows' as string]: String(Math.max(1, rows)), ['--strata-md-max-rows' as string]: String(Math.max(rows, maxRows)) }}
    >
      <label
        id={ids.label}
        htmlFor={engineState === 'ready' ? undefined : ids.control}
        className={hideLabel ? 'strata-md-editor__hidden' : 'strata-md-editor__label'}
        onClick={() => (rich.current ?? source.current)?.focus()}
      >
        {label}
      </label>
      {description != null && <p id={ids.desc} className="strata-md-editor__description">{description}</p>}
      <div className="strata-md-editor__layout">
      {/* The kit Textarea's frame: one border, the control edge, its radius and its focus halo. */}
      {/* A document has no box: the page is its frame. */}
      <div className={documentView ? 'strata-md-editor__box' : `strata-md-editor__box control-focus-within s-corner-control border ${
        error || over ? 'border-danger' : readOnly ? 'border-edge-strong' : 'border-edge-control'} ${disabled ? 'bg-neutral-bg' : readOnly ? 'bg-sunken' : 'bg-panel'}`}>
        {showToolbar && documentView && <span ref={stuckRef} className="strata-md-editor__stick-probe" aria-hidden />}
        {showToolbar && (
          <div className="strata-md-editor__bar" ref={toolbarRef} onKeyDownCapture={onToolbarKeyCapture}>
            <Toolbar id={ids.toolbar} aria-controls={engineState === 'ready' || showFallback ? ids.control : undefined} label={`${label} formatting`} actions={[]} align="start">
              {richTools && items.map(toolButton)}
              {richTools && rs.inTable && (
                <Tooltip key="table-menu" content="Table options" describe={false}>
                  <span className="strata-md-rich__tablemenu" onFocus={keepTipOff}>
                    <Menu
                      aria-label="Table options"
                      icon={<TableProperties aria-hidden className={I} />}
                      variant="ghost"
                      size="icon-sm"
                      disabled={locked}
                      items={tableItems}
                      panelClassName="w-52"
                    />
                  </span>
                </Tooltip>
              )}
              {collabStatus && collabStatus !== 'connected' && (
                <span className="strata-md-editor__end">
                  <CollabStatusChip status={collabStatus} />
                </span>
              )}
              {outlineOn && (outlineNarrow || !outlineShown) && (
                <span className={collabStatus && collabStatus !== 'connected' ? undefined : 'strata-md-editor__end'}>
                  <Button
                    ref={outlineShow}
                    size="sm"
                    variant="ghost"
                    icon={<ListTree aria-hidden className={I} />}
                    aria-expanded={outlineNarrow ? undefined : false}
                    aria-haspopup={outlineNarrow ? 'dialog' : undefined}
                    onClick={() => {
                      if (outlineNarrow) { setOutlineSheet(true); return; }
                      outlineMoved.current = 'show';
                      setOutlineShown(true);
                    }}
                  >
                    Outline
                  </Button>
                </span>
              )}
              {railWide && resolvedCount > 0 && (
                <span className="strata-md-editor__end">
                  <Button size="sm" variant="ghost" pressed={showResolved} onClick={() => setShowResolved(!showResolved)}>
                    Show resolved <span className="strata-md-editor__tally">{resolvedCount}</span>
                  </Button>
                </span>
              )}
              {commentsOn && !railWide && commentsView !== 'panel' && !!comments?.threads.length && (
                <span className="strata-md-editor__end strata-md-editor__comments-toggle">
                  <Button
                    size="sm"
                    variant="ghost"
                    pressed={panelOpen}
                    icon={<MessageSquare aria-hidden className={I} />}
                    onClick={() => setPanelOpen(!panelOpen)}
                  >
                    Comments <span className="strata-md-editor__tally">{openComments}</span>
                  </Button>
                </span>
              )}
              {sourceOn && (
                <span className="strata-md-editor__end">
                  {loading && !disabled
                    // Waiting for the engine: the reason's own tooltip stands in for the hint.
                    ? <Button size="sm" variant="ghost" pressed={false} disabled disabledReason={LOADING_REASON} reasonShown tipSide="bottom">Edit as Markdown</Button>
                    : (
                      <Tooltip content={mode === 'source' ? 'Press again to go back to formatted text' : 'Show and edit the Markdown text'}>
                        <Button
                          size="sm"
                          variant="ghost"
                          pressed={mode === 'source'}
                          disabled={!!disabled}
                          // A click keeps the writing where it was: the other view takes the focus.
                          onMouseDown={(e) => { e.preventDefault(); refocus.current = true; }}
                          onClick={() => setMode(mode === 'source' ? 'rich' : 'source')}
                        >
                          Edit as Markdown
                        </Button>
                      </Tooltip>
                    )}
                </span>
              )}
              {toolbarEnd != null && <span className="strata-md-editor__end strata-md-editor__app-end">{toolbarEnd}</span>}
            </Toolbar>
          </div>
        )}
        {findOpen && rich.current && mode === 'rich' && (
          <div className="strata-md-find-dock">
            <FindBar engine={rich.current} editable={!locked} onSay={setSaid} onClose={() => { setFindOpen(false); rich.current?.focus(); }} />
          </div>
        )}
        <div
          className="strata-md-editor__panes"
          data-outline={outlineDocked ? '' : undefined}
          data-rail={railDocked ? '' : undefined}
          style={documentView
            // The outline and the rail against the edges, the measure centred between them (`documentColumns`).
            ? { gridTemplateColumns: docColumns }
            : outlineDocked || railDocked
            ? { gridTemplateColumns: [outlineDocked && `${OUTLINE_WIDTH}px`, 'minmax(0, 1fr)', railDocked && `${RAIL_WIDTH}px`].filter(Boolean).join(' ') }
            : undefined}
        >
          {outlineDocked && (
            <Outline
              ref={outlineRef}
              headings={headings}
              top={headingTop}
              scroller={host.current?.querySelector<HTMLElement>('.ProseMirror') ?? null}
              // A document's toolbar sticks over the page: the section being read starts below it.
              coveredTo={documentView ? () => toolbarRef.current?.getBoundingClientRect().bottom ?? 0 : undefined}
              editing={editingIn}
              onGo={(pos) => rich.current?.goTo(pos)}
              onHide={() => { outlineMoved.current = 'hide'; setOutlineShown(false); }}
              hideRef={outlineHide}
            />
          )}
          <div
            ref={writeRef}
            className="strata-md-editor__write"
            aria-busy={busy || engineState === 'pending' ? true : undefined}
            data-margin={markersOn && openCount > 0 ? '' : undefined}
            data-rail={railDocked ? '' : undefined}
            // A press on commented words opens their thread beside them (the caret stays in the text).
            onClick={(e) => {
              if (!markersOn || e.button !== 0 || rs.selected) return;
              const id = (e.target as HTMLElement).closest<HTMLElement>('.strata-md-rich-comment')?.dataset.thread;
              if (id && id !== DRAFT) setOpenThread({ id, focus: false });
            }}
            // Pointing at commented words marks their card in the rail.
            onMouseOver={railDocked ? (e) => {
              const id = (e.target as HTMLElement).closest<HTMLElement>('.strata-md-rich-comment')?.dataset.thread ?? null;
              const next = id === DRAFT ? null : id;
              if (next !== hoverThread) setHoverThread(next);
            } : undefined}
            onMouseLeave={railDocked ? () => setHoverThread(null) : undefined}
          >
            <div ref={host} className="strata-md-editor__engine" hidden={engineState !== 'ready'} />
            {commentsOn && comments && engineState === 'ready' && rich.current && writeRef.current && (
              <Suspense fallback={null}>
                <CommentsLayer
                  engine={rich.current}
                  write={writeRef.current}
                  scroller={host.current?.querySelector<HTMLElement>('.ProseMirror') ?? null}
                  comments={comments}
                  composer={composer}
                  resolveMention={resolveMention}
                  tick={[rs, value, threadKey, panelOpen]}
                  draftId={DRAFT}
                  markers={markersOn}
                  selected={(markersOn || railWide) && !draft && !locked && !disabled && rs.focused && !suggestShown && !menu ? rs.selected : null}
                  bubbleInMargin={railWide}
                  draft={markersOn ? draft : null}
                  open={markersOn ? openThread : null}
                  commentKey={ariaShortcut('Mod-Alt-m', apple)}
                  onComment={startComment}
                  onOpen={(id, focus) => setOpenThread({ id, focus })}
                  onClose={closeThread}
                  onDraftDone={() => { setDraft(null); rich.current?.collapse(); rich.current?.focus(); }}
                  popRef={popRef}
                />
              </Suspense>
            )}
            {showFallback && (
              <textarea
                ref={area}
                id={ids.control}
                className="strata-md-editor__textarea"
                aria-labelledby={ids.label}
                aria-describedby={describedBy}
                aria-invalid={error || over ? true : undefined}
                value={lf}
                onChange={(e) => onChange(out(e.target.value))}
                onKeyDown={onAreaKey}
                placeholder={placeholder}
                rows={rows}
                readOnly={readOnly || busy}
                disabled={disabled}
                spellCheck
              />
            )}
            {/* A document's foot (the word count, the caller's footer) ends the text's column, so the outline beside it
                stays in view down to the last line of what follows the text (Google Docs' outline never scrolls away). */}
            {documentView && foot}
          </div>
          {railDocked && comments && engineState === 'ready' && rich.current && writeRef.current && (
            <Suspense fallback={<aside className="strata-md-rail" aria-label="Comments" aria-busy />}>
              <CommentsRail
                engine={rich.current}
                write={writeRef.current}
                scroller={host.current?.querySelector<HTMLElement>('.ProseMirror') ?? null}
                comments={comments}
                composer={composer}
                resolveMention={resolveMention}
                tick={[rs, value, threadKey, showResolved]}
                draftId={DRAFT}
                draft={draft}
                active={activeThread}
                hover={hoverThread}
                unanchored={unanchored}
                showResolved={showResolved}
                railRef={railRef}
                onActivate={(id) => { setActiveThread(id); rich.current?.activateComment(id, true); }}
                // Escape on a card puts it back in line (as the Google Docs margin does): the text takes the focus
                // where the card left its caret, and no thread stays current.
                onBack={() => { rich.current?.focus(); setActiveThread(null); }}
                onHover={setHoverThread}
                onDraftDone={() => { setDraft(null); rich.current?.collapse(); rich.current?.focus(); }}
              />
            </Suspense>
          )}
        </div>
        {!documentView && foot}
      </div>
      {paneShown && comments && (
        <Suspense fallback={<aside className="strata-md-comments" aria-label="Comments" aria-busy />}>
          <CommentsPane
            comments={comments}
            order={order}
            unanchored={unanchored}
            active={activeThread}
            draft={draft}
            composer={composer}
            resolveMention={resolveMention}
            paneRef={paneRef}
            onActivate={(id) => { setActiveThread(id); rich.current?.activateComment(id, true); }}
            onBack={(id) => { if (id) rich.current?.activateComment(id, true); rich.current?.focus(); }}
            onDraftDone={() => { setDraft(null); rich.current?.focus(); }}
          />
        </Suspense>
      )}
      </div>
      {outlineOn && outlineNarrow && (
        <Drawer open={outlineSheet} title="Outline" side="left" onClose={() => setOutlineSheet(false)}>
          <Outline
            headings={headings}
            top={headingTop}
            scroller={host.current?.querySelector<HTMLElement>('.ProseMirror') ?? null}
            editing={editingIn}
            onGo={(pos) => { goAfterSheet.current = pos; setOutlineSheet(false); }}
          />
        </Drawer>
      )}
      {rs.unsaved > 0 && (
        <p id={ids.unsaved} className="strata-md-editor__reason" data-unsaved="">
          {rs.unsaved === 1 ? 'A picture isn’t saved until it’s described.' : `${rs.unsaved} pictures aren’t saved until they’re described.`}
        </p>
      )}
      {disabled && disabledReason && <p id={ids.reason} className="strata-md-editor__reason">{disabledReason}</p>}
      {error && <p id={ids.error} className="strata-md-editor__error" role="alert">{error}</p>}
      {onSubmit && <span id={ids.submit} hidden>{submitOnEnter ? `Enter sends; Shift+Enter starts a new line; in a code block Enter is a new line and ${shortcutLabel('Mod-Enter', apple)} sends.` : `${shortcutLabel('Mod-Enter', apple)} submits.`}</span>}
      <span role="status" className="strata-md-editor__hidden">{said}</span>
      {onUploadImage && (
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          multiple
          hidden
          tabIndex={-1}
          aria-hidden
          onChange={(e) => {
            const files = Array.from(e.target.files ?? []);
            e.target.value = '';
            const at = replacing;
            setReplacing(null);
            if (!files.length) return;
            if (at != null) { rich.current?.removeAt(at); rich.current?.insertPictures(files.slice(0, 1), at); } else rich.current?.insertPictures(files);
            rich.current?.focus();
          }}
        />
      )}
      {[...pictures].map(([id, p]) => createPortal(pictureBody(p.ref), p.host, String(id)))}
      {[...chips].map(([id, c]) => createPortal(chipBody(c.ref), c.host, `chip-${id}`))}

      {card && typeof document !== 'undefined' && createPortal(
        <div
          ref={cardRef}
          id={ids.card}
          role="group"
          aria-label="Link"
          className={`strata-md-rich-card ${PANEL}`}
          data-popover-layer=""
          style={{ position: 'fixed', left: cardAt?.left ?? 0, top: cardAt?.top ?? 0 }}
          onFocus={() => setCardFocused(true)}
          onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setCardFocused(false); }}
          onKeyDownCapture={(e) => {
            // Capture: the focused button's tooltip would take the first Escape.
            if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); setCardFocused(false); rich.current?.focus(); }
            if (e.key === 'Tab') {
              // Tab and Shift+Tab move within the card; past its ends they go back to the text.
              const all = Array.from(cardRef.current?.querySelectorAll<HTMLElement>('a, button') ?? []);
              const at = all.indexOf(document.activeElement as HTMLElement);
              const next = at + (e.shiftKey ? -1 : 1);
              e.preventDefault();
              if (next < 0 || next >= all.length) { setCardFocused(false); rich.current?.focus(); } else all[next].focus();
            }
          }}
          onMouseDown={(e) => { if (!(e.target as HTMLElement).closest('a, button')) e.preventDefault(); }}
        >
          <span className="strata-md-rich-card__href" title={card.href}>{card.href}</span>
          {safeCard && !safeCard.platform && (
            <Tooltip content="Open link" shortcut="Alt-Enter" describe={false}>
              <Button size="icon-sm" variant="ghost" aria-label="Open link" icon={<ExternalLink aria-hidden className={I} />} onClick={() => openHref(card.href)} />
            </Tooltip>
          )}
          {!locked && (
            <>
              <Tooltip content="Edit link" describe={false}>
                <Button size="icon-sm" variant="ghost" aria-label="Edit link" icon={<Pencil aria-hidden className={I} />} onClick={() => { setCardFocused(false); openLinkForm(); }} />
              </Tooltip>
              <Tooltip content="Remove link" describe={false}>
                <Button size="icon-sm" variant="ghost" aria-label="Remove link" icon={<Unlink aria-hidden className={I} />} onClick={() => { setCardFocused(false); rich.current?.removeLink(card.from, card.to); rich.current?.focus(); }} />
              </Tooltip>
            </>
          )}
        </div>,
        document.body,
      )}

      {linkForm && typeof document !== 'undefined' && createPortal(
        <LinkForm
          at={formAt ? { left: Math.round(formAt.left), top: Math.round(formAt.bottom + 6) } : null}
          value={linkForm}
          onChange={(v) => setLinkForm({ ...linkForm, ...v, error: v.href !== undefined ? undefined : linkForm.error })}
          onApply={commitLink}
          onCancel={closeLinkForm}
        />,
        document.body,
      )}

      {suggestShown && suggest && typeof document !== 'undefined' && createPortal(
        <SuggestList
          id={ids.suggest}
          label={suggest.trigger === '/' ? 'Insert' : 'Mention'}
          rows={suggestRows}
          active={Math.min(suggestActive, Math.max(0, suggestRows.length - 1))}
          status={suggestStatus}
          at={{ left: Math.round(suggest.at?.left ?? 0), top: Math.round((suggest.at?.bottom ?? 0) + 6), above: Math.round((suggest.at?.top ?? 0) - 6) }}
          onPick={pickSuggest}
          onHover={setSuggestActive}
        />,
        document.body,
      )}

      {calendar && typeof document !== 'undefined' && createPortal(
        <div
          role="dialog"
          aria-label="Pick a date"
          className={`strata-md-rich-calendar ${PANEL}`}
          data-popover-layer=""
          style={{ position: 'fixed', left: calendar.at.left, top: calendar.at.top }}
          onKeyDown={(e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); setCalendar(null); rich.current?.focus(); } }}
          onBlur={(e) => { if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget as Node)) setCalendar(null); }}
        >
          <Suspense fallback={<span className="strata-md-editor__hidden">Loading the calendar</span>}>
            <Calendar
              aria-label="Date"
              autoFocus
              onChange={(iso) => {
                const { from, to } = calendar;
                setCalendar(null);
                rich.current?.insertMention(from, to, { kind: 'date', id: iso, label: mentionDateLabel(iso) });
                rich.current?.focus();
              }}
            />
          </Suspense>
        </div>,
        document.body,
      )}

      <ContextMenu
        at={menu ? { x: menu.x, y: menu.y } : null}
        items={menu ? menuItems(menu.target) : []}
        onClose={closeMenu}
        aria-label={menu?.target.kind === 'link' ? 'Link' : menu?.target.kind === 'picture' ? 'Picture' : menu?.target.kind === 'mention' ? 'Mention'
          : menu?.target.kind === 'entity' ? (recognizerList?.find((r) => r.id === (menu.target as { entity: RichEntity }).entity.kind)?.label ?? 'Recognised') : 'Text'}
      />
      {note && <p className="strata-md-editor__reason" role="status" data-note="">{note}</p>}

      <Dialog open={helpOpen} title="Keyboard shortcuts" onClose={() => { setHelpOpen(false); rich.current?.focus(); }}>
        <table className="strata-md-help">
          <tbody>
            {HELP_KEYS.filter((h) => (h.keys !== '@' || !!mentions) && (!/comment/i.test(h.does) || commentsOn) && (h.keys !== 'F6' || commentsOn) && (h.keys !== 'Mod-Shift-Space' || dictation)).map((h) => (
              <tr key={h.keys}>
                <th scope="row"><kbd>{h.keys.length === 1 ? h.keys : shortcutLabel(h.keys, apple)}</kbd></th>
                <td>{h.does}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Dialog>

      <Dialog
        open={!!describe}
        title={describe?.pos == null ? 'Insert a picture' : describe.waiting ? 'Describe this picture' : 'Edit picture'}
        onClose={leaveDescribe}
        footer={(
          <>
            <Button variant="ghost" onClick={leaveDescribe}>{describe?.pos == null ? 'Cancel' : 'Not now'}</Button>
            <Button
              variant="primary"
              onClick={commitDescribe}
              disabled={(!describe?.alt.trim() && !describe?.decorative) || (describe?.pos == null && !describe?.address.trim())}
              disabledReason={describe?.pos == null && !describe?.address.trim() ? 'Enter the picture’s address' : 'Describe the picture, or mark it decorative'}
            >
              {describe?.pos == null ? 'Insert' : 'Done'}
            </Button>
          </>
        )}
      >
        {describe && (
          <div className="grid gap-4">
            {describe.pos == null && (
              <div className="strata-md-picture-form__address">
                <Field label="Address" required error={describe.addressError}>
                  <Input
                    value={describe.address}
                    placeholder="https://"
                    inputMode="url"
                    data-autofocus
                    onChange={(e) => setDescribe({ ...describe, address: e.target.value, addressError: undefined })}
                    onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); commitDescribe(); } }}
                  />
                </Field>
                {onUploadImage && (
                  <Button variant="secondary" onClick={() => { setDescribe(null); fileRef.current?.click(); }}>Upload from this computer…</Button>
                )}
              </div>
            )}
            <Field label="Description" required error={describe.error} help="What someone who can’t see it needs to know.">
              <Input
                value={describe.decorative ? '' : describe.alt}
                disabled={describe.decorative}
                data-autofocus={describe.pos == null ? undefined : true}
                onChange={(e) => setDescribe({ ...describe, alt: e.target.value, error: undefined })}
                onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); commitDescribe(); } }}
              />
            </Field>
            <Checkbox
              checked={describe.decorative}
              onChange={(next) => setDescribe({ ...describe, decorative: next, error: undefined })}
              label="Decorative: it adds nothing to the text"
            />
            {!describe.decorative && (
              <Field label="Caption" help="Shown under the picture.">
                <Input value={describe.caption} onChange={(e) => setDescribe({ ...describe, caption: e.target.value })} />
              </Field>
            )}
            <SegmentedControl
              label="Size"
              value={describe.size}
              onChange={(size) => setDescribe({ ...describe, size })}
              segments={[{ value: 'small', label: 'Small' }, { value: 'medium', label: 'Medium' }, { value: 'full', label: 'Full width' }]}
            />
          </div>
        )}
      </Dialog>

      <Dialog
        open={!!sourceEdit}
        title="Edit as Markdown"
        size="lg"
        onClose={() => { setSourceEdit(null); rich.current?.focus(); }}
        footer={(
          <>
            <Button variant="ghost" onClick={() => { setSourceEdit(null); rich.current?.focus(); }}>Cancel</Button>
            <Button variant="primary" onClick={() => {
              if (!sourceEdit) return;
              const { pos, text } = sourceEdit;
              setSourceEdit(null);
              setTimeout(() => { rich.current?.replaceSource(pos, text); rich.current?.focus(); }, 0);
            }}>Save</Button>
          </>
        )}
      >
        {sourceEdit && (
          <Field label="Markdown">
            <Textarea
              className="strata-md-rich-sourcebox"
              data-autofocus
              rows={Math.min(16, Math.max(4, sourceEdit.text.split('\n').length + 1))}
              spellCheck={false}
              value={sourceEdit.text}
              onChange={(e) => setSourceEdit({ ...sourceEdit, text: e.target.value })}
            />
          </Field>
        )}
      </Dialog>
    </div>
  );
});
Composer = MarkdownEditor;

/**
 * Google Docs' link popover: Text and Link, Enter applies, Escape cancels.
 * The kit popover's panel with kit fields, placed under the text (the kit
 * `Popover` anchors to a trigger button; this one opens from Mod+K too).
 */
function LinkForm({ at, value, onChange, onApply, onCancel }: {
  at: { left: number; top: number } | null;
  value: { text: string; href: string; editing: boolean; error?: string };
  onChange: (v: { text?: string; href?: string }) => void;
  onApply: () => void;
  onCancel: () => void;
}) {
  const textRef = useRef<HTMLInputElement>(null);
  const hrefRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    // The empty field first: the words when nothing was selected, else the address.
    const el = value.text ? hrefRef.current : textRef.current;
    el?.focus();
    el?.select();
    // Once, on open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); onCancel(); }
    if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); onApply(); }
    if (e.key === 'Tab') {
      // Tab past either end closes it back onto the text, as every non-modal kit panel does. The form sits at the
      // end of the page, so a Tab out of its last control would otherwise leave the page with the form still open.
      const stops = tabStops(e.currentTarget);
      const edge = e.shiftKey ? stops[0] : stops[stops.length - 1];
      if (edge && e.target === edge) { e.preventDefault(); onCancel(); }
    }
  };
  return (
    <div
      role="dialog"
      aria-label={value.editing ? 'Edit link' : 'Add link'}
      className={`strata-md-rich-linkform ${PANEL}`}
      data-popover-layer=""
      style={{ position: 'fixed', left: at?.left ?? 0, top: at?.top ?? 0 }}
      onKeyDown={onKey}
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node) && e.relatedTarget) onCancel(); }}
    >
      <Field label="Text">
        <Input ref={textRef} value={value.text} autoComplete="off" onChange={(e) => onChange({ text: e.target.value })} />
      </Field>
      <Field label="Link" error={value.error}>
        <Input
          ref={hrefRef}
          value={value.href}
          inputMode="url"
          autoComplete="off"
          spellCheck={false}
          placeholder="Paste or type a link"
          onChange={(e) => onChange({ href: e.target.value })}
        />
      </Field>
      <span className="strata-md-rich-linkform__actions">
        <Button size="sm" variant="ghost" onClick={onCancel}>Cancel</Button>
        <Button size="sm" variant="primary" onClick={onApply} disabled={!value.href.trim()} disabledReason="Type or paste a link first" reasonShown>Apply</Button>
      </span>
    </div>
  );
}
