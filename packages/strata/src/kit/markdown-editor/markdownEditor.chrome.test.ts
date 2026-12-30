/**
 * The rich editor's chrome is the kit's: its buttons, fields, menus and
 * dialogs come from kit components, never a raw control. Two exceptions,
 * both named here: the hidden file input (the browser's file picker has no
 * kit form) and the fallback textarea shown inside the kit frame until the
 * engine arrives (the frame is the Textarea look; the textarea inside it is
 * bare). The engine's source chip draws its one button with the kit link button's classes, which the shell hands in.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const src = (f: string) => readFileSync(join(__dirname, f), 'utf8');

describe('rich editor chrome is the kit', () => {
  it('MarkdownEditor.tsx has no raw button, input, select or textarea but the two named exceptions', () => {
    // Code only: comments may name a control (`/*` then a space: `image/*` is not a comment).
    const s = src('MarkdownEditor.tsx').replace(/\/\*\*?\s[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
    // Each raw tag with the attributes that follow it (a window: attribute values may hold `>`).
    const raw = [...s.matchAll(/<(button|input|select|textarea)\b/g)].map((m) => s.slice(m.index, m.index + 240));
    const tags = raw.map((t) => t.match(/^<(\w+)/)![1]);
    expect(tags.sort()).toEqual(['input', 'textarea']);
    const input = raw.find((t) => t.startsWith('<input'))!;
    expect(input).toMatch(/type="file"/);
    expect(input).toMatch(/\bhidden\b/);
    const area = raw.find((t) => t.startsWith('<textarea'))!;
    expect(area).toMatch(/strata-md-editor__textarea/);
  });
  it('the engine draws its one button with the kit button classes, handed in by the shell (the engine imports no React module)', () => {
    const s = src('rich/engine.ts');
    expect(s.match(/createElement\('button'\)/g) ?? []).toHaveLength(1);
    expect(s).toMatch(/button\.className = `\$\{buttonClass\} strata-md-rich-source__edit`/);
    expect(s).not.toMatch(/from '\.\.\/\.\.\/Button'/);
    expect(src('MarkdownEditor.tsx')).toMatch(/sourceButtonClass: buttonClasses\('link', 'sm'\)/);
  });
  it('the editor CSS keeps no typography of its own: prose rules live in markdown.css', () => {
    const css = src('MarkdownEditor.css');
    const rich = css.slice(css.indexOf('.strata-md-rich'));
    expect(rich).not.toMatch(/\.ProseMirror\s+(h[1-6]|p|blockquote|pre|table|th|td|ul|ol)\b[^{]*\{[^}]*(font-size|margin|padding|border)/);
    expect(css).not.toMatch(/strata-md-rich-picture__action\s*\{|strata-md-rich-source__edit\s*\{|strata-md-rich-linkform__input/);
  });
});
