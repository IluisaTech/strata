/**
 * The rich engine on its editable element, so a control given only the
 * `EditorView` (a `FormatBar` over a block's text) can run the engine's own
 * commands without importing ProseMirror. No value imports: it stays out of
 * the engine's chunk.
 */
import type { EditorView } from 'prosemirror-view';
import type { RichEngine } from './rich/engine';

export const RICH_ENGINE = '__strataRichEngine';

/** The engine that draws `view`, or null when the view isn't a Strata rich editor. */
export function richEngineOfView(view: EditorView | null | undefined): RichEngine | null {
  return (view?.dom as unknown as Record<string, RichEngine | undefined> | undefined)?.[RICH_ENGINE] ?? null;
}
