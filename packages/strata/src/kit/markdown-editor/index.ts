/**
 * `@iluisa/strata/kit/markdown-editor`: the Markdown editor, a lazy entry.
 *
 * A word processor whose document is Markdown. Kept out of the main barrel
 * (`@iluisa/strata/kit`) and out of `kit/markdown`, so a page that only
 * renders Markdown never loads the editor; ProseMirror loads only when an
 * editor first mounts, and CodeMirror only when its "Edit as Markdown" view
 * is first opened (each a chunk of its own, through `import()`).
 *
 *   import { MarkdownEditor } from '@iluisa/strata/kit/markdown-editor';
 *
 * Editing with others is Yjs (`yjs`, `y-prosemirror`, `y-protocols`: optional peers), a chunk of its own too,
 * loaded only for an editor with a `collab`, or by `loadCollab()` (its in-memory relay, `createLocalCollab()`,
 * for demos and tests; an app connects `y-websocket` or its own relay instead).
 *
 * The styles are plain CSS in the kit's stylesheet (`strata-md-editor*`,
 * `strata-md-rich*`, and the shared `.strata-prose`).
 */
export {
  MARKDOWN_TOOLBAR, MarkdownEditor, loadCollab,
  type MarkdownEditorHandle, type MarkdownAnchor, type MarkdownLiveLabel, type MarkdownSpan, type MarkdownEditorMode, type MarkdownEditorProps, type MarkdownToolbarItem, type MarkdownMentionChip,
  type Comment, type CommentAnchor, type CommentAuthor, type CommentThread, type MarkdownComments,
  type MarkdownMentions, type MarkdownSlashItem, type MentionItem, type MentionKind,
  type MarkdownCollab, type CollabPeer, type CollabStatus, type CollabUser,
} from './MarkdownEditor';
export { CollabStatusChip } from './Presence';
export { FormatBar, type FormatBarProps, type FormatBlock, type FormatMark, type FormatRect, type LinkPick } from './FormatBar';
export { mountRichText, type RichTextMount, type RichTextOptions } from './richText';
export type { LocalCollab, LocalCollabPeer } from './collab';
export type {
  CollabLinkState, CollabProvider, CollabProviderOptions, CollabSession, CollabTransport,
} from './collabTypes';
export {
  recognizers, recognizerContext, findDates, findTimes, dateWords,
  type Recognizer, type RecognizerAction, type RecognizerContext, type RecognizedEntity, type RecognizedMatch,
} from './recognizers';
export type { RichImageUpload as MarkdownImageUpload } from './rich/engine';
