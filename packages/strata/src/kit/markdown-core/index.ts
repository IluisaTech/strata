/**
 * `@iluisa/strata/kit/markdown-core`: the MarkdownEditor's document without the
 * editor. No DOM and no React, so a document server, a worker, an agent's tool
 * or a test reads and writes exactly what the editor does:
 *  - The editor's schema, and Markdown to and from it (unchanged blocks written
 *    back byte for byte);
 *  - Stable block ids (kept in the document and the shared Yjs document, never
 *    written to the Markdown);
 *  - The shared Yjs document: seeding, reading back, applying a Markdown edit,
 *    and validating a document or an update before taking it;
 *  - The provider that connects a shared document to a relay over the app's own
 *    transport.
 */
export { schema } from '../markdown-editor/rich/schema';
export {
  parseMarkdown, writeMarkdown, toMarkdown, parseFragment, looksLikeMarkdown, type Parsed,
} from '../markdown-editor/rich/markdown';
export { lineBreaks } from '../markdown-editor/format';
export {
  textModel, makeAnchor, resolveAnchor, type CommentAnchor, type TextModel,
} from '../markdown-editor/rich/anchor';
export {
  BLOCK_ID, BLOCK_ID_PATTERN, newBlockId, seededBlockIds, hasBlockId, blockIdOf, assignBlockIds, withoutBlockIds,
  eqIgnoringIds, findBlock, outline, sectionRange, carryBlockIds, blockIdsPlugin, blockIdsKey,
  type OutlineEntry, type BlockIdsOptions,
} from './blockIds';
export {
  DEFAULT_FIELD, markdownToDoc, docToMarkdown, seedIfEmpty, yDocToDoc, yDocToMarkdown, applyMarkdown,
  validateDoc, validateYDoc, validateUpdate, checkYFragmentAttrs, isScriptUrl,
  type ApplyMarkdownOptions, type InvalidReason, type Validation,
} from './yjs';
export {
  createCollabProvider, encodeCollabMessage, decodeCollabMessage,
  type CollabMessage, type CollabLinkState, type CollabProvider, type CollabProviderOptions, type CollabSession,
  type CollabTransport,
} from './provider';
export type { CollabStatus, CollabUser } from '../markdown-editor/collabTypes';
