/**
 * The rich engine under jsdom, for tests (not shipped: `testutil` is outside
 * the build): `mk` mounts an engine and types, presses keys and reads the
 * value; `clip` stands in for a ClipboardEvent (jsdom has none).
 */
import { vi } from 'vitest';
import { imageSourceAllowed } from '../Image';
import { createRichEngine, type RichEngine, type RichEngineOptions } from '../markdown-editor/rich/engine';

// jsdom measures nothing; ProseMirror scrolls the caret into view.
const rects = () => Object.assign([] as DOMRect[], { item: () => null });
const box = () => ({ left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0, x: 0, y: 0, toJSON() {} }) as DOMRect;
for (const P of [Element.prototype, Range.prototype] as { getClientRects?: unknown; getBoundingClientRect?: unknown }[]) {
  if (!P.getClientRects) P.getClientRects = rects;
  if (!P.getBoundingClientRect) P.getBoundingClientRect = box;
}

const live: RichEngine[] = [];
/** Destroys every engine `mk` made (call from `afterEach`). */
export function destroyAll() { while (live.length) live.pop()!.destroy(); document.body.innerHTML = ''; }

export function mk(value: string, extra: Partial<RichEngineOptions> = {}) {
  const parent = document.createElement('div');
  document.body.append(parent);
  const onChange = vi.fn();
  const e = createRichEngine({
    parent, value, onChange,
    pictureAllowed: (s) => imageSourceAllowed(s),
    mountImage: () => ({ update() {}, destroy() {} }),
    attributes: { role: 'textbox', 'aria-multiline': 'true' },
    editable: true, readOnly: false,
    ...extra,
  });
  live.push(e);
  const view = e.view;
  const type = (text: string) => {
    for (const ch of text) {
      const { from, to } = view.state.selection;
      if (!view.someProp('handleTextInput', (f) => f(view, from, to, ch, () => view.state.tr.insertText(ch, from, to)))) view.dispatch(view.state.tr.insertText(ch, from, to));
    }
  };
  const CODES: Record<string, number> = { Enter: 13, Backspace: 8, Tab: 9, Escape: 27, F10: 121 };
  const key = (combo: string) => {
    const parts = combo.split('-');
    const k = parts.pop()!;
    const mods = new Set(parts);
    const keyCode = CODES[k] ?? (k.length === 1 ? k.toUpperCase().charCodeAt(0) : 0);
    const ev = new KeyboardEvent('keydown', {
      key: k, keyCode, ctrlKey: mods.has('Mod') || mods.has('Ctrl'), shiftKey: mods.has('Shift'), altKey: mods.has('Alt'), bubbles: true, cancelable: true,
    } as KeyboardEventInit);
    Object.defineProperty(ev, 'keyCode', { value: keyCode });
    return !!view.someProp('handleKeyDown', (f) => f(view, ev));
  };
  // Selection.atEnd, reached through the live selection's class (no prosemirror import outside the engine).
  const caretAtEnd = () => {
    const S = view.state.selection.constructor as unknown as { atEnd(d: typeof view.state.doc): typeof view.state.selection };
    view.dispatch(view.state.tr.setSelection(S.atEnd(view.state.doc)));
  };
  return { e, view, onChange, type, key, caretAtEnd, md: () => e.value() };
}

/** A ClipboardEvent stand-in (jsdom has none). */
export function clip(data: Record<string, string>, files: File[] = []) {
  return { clipboardData: { getData: (t: string) => data[t] ?? '', types: Object.keys(data), files } } as unknown as ClipboardEvent;
}

