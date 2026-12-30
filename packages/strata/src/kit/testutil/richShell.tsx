/**
 * Test helpers for the rich editor's shell: a controlled harness (the value
 * shown in an output), mount-and-wait, selection by text and keys as
 * ProseMirror reads them. jsdom has no layout: empty rectangles let the
 * engine measure.
 */
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, vi } from 'vitest';
import { MarkdownEditor, type MarkdownEditorProps } from '../markdown-editor/MarkdownEditor';
import { richSelect, richViewOf } from '../markdown-editor/rich/engine';

afterEach(() => { cleanup(); vi.restoreAllMocks(); document.documentElement.classList.remove('dark'); });

export const READY = '.strata-md-editor__engine:not([hidden]) .ProseMirror';
const rects = () => Object.assign([] as DOMRect[], { item: () => null }) as unknown as DOMRectList;
for (const P of [Element.prototype, Range.prototype] as { getClientRects?: unknown; getBoundingClientRect?: unknown }[]) {
  if (!P.getClientRects) P.getClientRects = rects;
  if (!P.getBoundingClientRect) P.getBoundingClientRect = () => new DOMRect();
}

export function RichHarness(p: Partial<MarkdownEditorProps> & { initial?: string; spy?: (v: string) => void }) {
  const [value, setValue] = useState(p.initial ?? '');
  return (
    <main>
      <MarkdownEditor label="Notes" {...p} value={value} onChange={(v) => { setValue(v); p.spy?.(v); }} />
      <output data-testid="value">{value}</output>
      <button type="button">After</button>
    </main>
  );
}

export async function mountRich(p: Parameters<typeof RichHarness>[0] = {}) {
  const r = render(<RichHarness {...p} />);
  const content = await waitFor(() => {
    const c = r.container.querySelector<HTMLElement>(READY);
    if (!c) throw new Error('engine not mounted');
    return c;
  });
  const view = richViewOf(content)!;
  /** Selects document positions (ProseMirror's, not the Markdown's). */
  const select = (from: number, to = from) => act(() => { richSelect(view, from, to); });
  /** Selects the first occurrence of `text`. */
  const selectText = (text: string) => {
    let at = -1;
    view.state.doc.descendants((n, pos) => {
      if (at >= 0) return false;
      if (n.isText && n.text!.includes(text)) at = pos + n.text!.indexOf(text);
      return true;
    });
    if (at < 0) throw new Error(`no "${text}"`);
    select(at, at + text.length);
  };
  const value = () => screen.getByTestId('value').textContent ?? '';
  const type = (text: string) => act(() => {
    for (const ch of text) {
      const { from, to } = view.state.selection;
      if (!view.someProp('handleTextInput', (f) => f(view, from, to, ch, () => view.state.tr.insertText(ch, from, to)))) view.dispatch(view.state.tr.insertText(ch, from, to));
    }
  });
  return { ...r, content, view, select, selectText, value, type };
}

/** A key as ProseMirror's keymap reads it. */
export function press(el: HTMLElement, key: string) {
  const parts = key.split('-');
  const name = parts[parts.length - 1];
  const shift = parts.includes('Shift');
  const alt = parts.includes('Alt');
  const shifted: Record<string, string> = { 7: '&', 8: '*', 9: '(' };
  const k = shift && shifted[name] ? shifted[name] : name.length === 1 ? (shift ? name.toUpperCase() : name) : name;
  const code = /^\d$/.test(name) ? `Digit${name}` : name.length === 1 ? `Key${name.toUpperCase()}` : name;
  const CODES: Record<string, number> = { Enter: 13, Tab: 9, Escape: 27, F10: 121, Backspace: 8, '[': 219, ']': 221 };
  const keyCode = /^\d$/.test(name) ? 48 + Number(name) : CODES[name] ?? (name.length === 1 ? name.toUpperCase().charCodeAt(0) : 0);
  let ev!: boolean;
  act(() => { ev = fireEvent.keyDown(el, { key: k, code, keyCode, which: keyCode, ctrlKey: parts.includes('Mod'), shiftKey: shift, altKey: alt }); });
  return ev;
}

