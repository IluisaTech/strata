/**
 * No bar down the left edge of an item, in the kit or on the Strata site.
 * @vitest-environment node
 */
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { findLeftBars, judgeLeftBars, scanLeftBars, type LeftBarAllow } from '../rails/leftBars';

const ROOT = resolve(__dirname, '../../../..');
const KIT = 'packages/strata/src/kit';

/** Not decoration. One line each, with the reason. */
const ALLOW: LeftBarAllow[] = [
  { path: `${KIT}/markdown-editor/MarkdownEditor.css`, match: '.cm-cursor { border-left:', reason: 'the text caret' },
  { path: `${KIT}/markdown-editor/MarkdownEditor.css`, match: '.cm-cursor { border-left-color: CanvasText', reason: 'the text caret in forced colours' },
  { path: `${KIT}/markdown-editor/MarkdownEditor.css`, match: 'position: relative; margin-inline: -1px; border-inline-start: 2px solid var(--strata-md-peer)', reason: "a collaborator's caret" },
  { path: `${KIT}/markdown-editor/MarkdownEditor.css`, match: 'border-inline-start: 2px solid var(--strata-md-peer); border-start-end-radius', reason: "the collaborator's name flag, the caret carried up" },
  { path: `${KIT}/TimelineLanes.tsx`, match: 'reserved:', reason: 'a time marker line across every lane, not the edge of an item' },
];

/** A planted class or declaration, assembled so no content scan sees it. */
const at = (...parts: string[]) => parts.join('');

describe('no left bars', () => {
  it('finds each way of drawing one', () => {
    const planted = [
      at('<div className="bor', 'der-l-2 pl-3">'),
      at('<div className="bor', 'der-l-danger">'),
      at("const a = 'shadow-[ins", "et_3px_0_0_var(--fg)]';"),
      at('<span className="abso', 'lute left-0 top-2 bottom-2 w-0.5" />'),
      at('<li className="relative bef', 'ore:absolute before:inset-y-0 before:w-0.5">'),
      at('<div style={{ bor', "derLeft: '3px solid red' }} />"),
    ];
    for (const line of planted) expect(findLeftBars(line, 'a.tsx'), line).toHaveLength(1);
    for (const css of [
      at('.a { bor', 'der-left: 3px solid red; }'),
      at('.a { box-shadow: ins', 'et 2px 0 var(--accent); }'),
      at('.a::before { content: ""; position: absolute; left: 0; top: 4px; bottom: 4px; wid', 'th: 2px; }'),
      at('.a { background: linear-grad', 'ient(90deg, red 3px, transparent 3px); }'),
    ]) expect(findLeftBars(css, 'a.css'), css).toHaveLength(1);
  });

  it('leaves dividers, focus rings and dots alone', () => {
    for (const line of [
      at('<aside className="bor', 'der-l border-edge">'),
      '<span className="absolute left-0 top-1 h-1.5 w-1.5 rounded-full" />',
      at("box-shadow: ins", "et 0 0 0 2px var(--accent);"),
    ]) expect(findLeftBars(line, 'a.tsx'), line).toEqual([]);
  });

  it('the kit and the site draw none', () => {
    const hits = scanLeftBars(ROOT, ['packages/strata/src', 'packages/strata/css', 'site/src']).filter((h) => !h.path.endsWith('rails/leftBars.ts'));
    expect(judgeLeftBars(hits, ALLOW)).toEqual({ unexpected: [], stale: [] });
  });
});
