/**
 * The CodeMirror 6 engine behind `MarkdownEditor`'s source view ("Edit as
 * Markdown"), loaded only through `import()` from the shell, so CodeMirror is a chunk of its own and never
 * reaches the main barrel.
 *
 * What it sets up, and why:
 *  - the Markdown language with GFM (`markdownLanguage`), not `markdown()`:
 *    the latter nests the HTML language, and HTML in the source is dropped
 *    when it renders, so the editor neither highlights nor completes it;
 *  - Enter continues a list or quote, Backspace removes its mark
 *    (`markdownKeymap`); a URL pasted over a selection makes a link;
 *  - **Tab is never bound**: it leaves the editor. Indent and outdent are
 *    Mod-] and Mod-[ and toolbar items;
 *  - the kit's shortcuts come before CodeMirror's own (whose Mod-I selects
 *    syntax and whose Mod-Enter inserts a line), and the comment toggles are
 *    left out because an HTML comment is dropped when the text renders;
 *  - the content element is a named, described, multi-line textbox;
 *  - reduced motion stops the caret blinking;
 *  - the source is drawn plain: tokens wear weight and tone, nothing is
 *    hidden or replaced. This is the rich editor's "Edit as Markdown" view.
 */
import { Compartment, EditorSelection, EditorState, type Extension } from '@codemirror/state';
import { EditorView, drawSelection, keymap, placeholder as placeholderExt, type KeyBinding } from '@codemirror/view';
import { defaultKeymap, history, historyKeymap } from '@codemirror/commands';
import { syntaxHighlighting } from '@codemirror/language';
import { markdownKeymap, markdownLanguage, pasteURLAsLink } from '@codemirror/lang-markdown';
import { tagHighlighter, tags } from '@lezer/highlight';
import { SHORTCUTS, format, lineBreakOf, type FormatId, type FormatResult } from './format';

export interface EngineOptions {
  parent: HTMLElement;
  value: string;
  onChange: (next: string) => void;
  /** Formatting shortcuts and Mod-K / Mod-Enter, handed back to the shell. */
  onFormat: (id: FormatId) => void;
  onLink: () => void;
  onSubmit?: () => void;
  /** Enter submits (with `onSubmit`); Shift+Enter is a new line. Never while an input method is composing. */
  submitOnEnter?: boolean;
  attributes: Record<string, string>;
  editable: boolean;
  readOnly: boolean;
  placeholder?: string;
  reducedMotion: boolean;
}

export interface Engine {
  readonly dom: HTMLElement;
  readonly content: HTMLElement;
  /** The text with "\n" breaks: offsets match `selection()` (what `format` works on). */
  value(): string;
  selection(): { from: number; to: number };
  setValue(next: string): void;
  apply(result: FormatResult): void;
  run(id: FormatId, link?: { href: string; text?: string }): void;
  setAttributes(attrs: Record<string, string>): void;
  setEditable(editable: boolean, readOnly: boolean): void;
  setPlaceholder(text: string | undefined): void;
  setSelection(from: number, to: number): void;
  focus(): void;
  destroy(): void;
  /** The shell re-renders with new handlers; the engine calls the latest. */
  update(next: EngineOptions): void;
}

const FENCE = /^ {0,3}(`{3,}|~{3,})/;
/**
 * Whether the caret's line is inside a fenced code block (its opening fence counts; its closing fence does not):
 * fences are paired from the top, as CommonMark reads them.
 */
export function inFence(state: EditorState): boolean {
  const line = state.doc.lineAt(state.selection.main.head);
  let open = false;
  for (let i = 1; i < line.number; i += 1) if (FENCE.test(state.doc.line(i).text)) open = !open;
  if (open) return !/^ {0,3}(`{3,}|~{3,})[ \t]*$/.test(line.text);
  return FENCE.test(line.text);
}

/** CodeMirror bindings the editor does not take: HTML comments are dropped on render. */
const DROPPED = new Set(['Mod-/', 'Alt-A']);

/** Source tokens as kit classes (styled in `MarkdownEditor.css` on the tokens). */
const highlighter = tagHighlighter([
  { tag: tags.heading, class: 'strata-md-tok-heading' },
  { tag: tags.strong, class: 'strata-md-tok-strong' },
  { tag: tags.emphasis, class: 'strata-md-tok-emphasis' },
  { tag: tags.strikethrough, class: 'strata-md-tok-strike' },
  { tag: [tags.link, tags.url], class: 'strata-md-tok-link' },
  { tag: tags.monospace, class: 'strata-md-tok-code' },
  { tag: tags.quote, class: 'strata-md-tok-quote' },
  { tag: [tags.processingInstruction, tags.contentSeparator, tags.list], class: 'strata-md-tok-mark' },
]);

export function createEngine(o: EngineOptions): Engine {
  const attrs = new Compartment();
  const edit = new Compartment();
  const hint = new Compartment();
  let opts = o;
  // CodeMirror splits on any line break and joins with "\n"; the text goes back out with the
  // breaks it came in with, so a CRLF document stays CRLF byte for byte (only a mixed one is evened out).
  let eol = lineBreakOf(o.value);
  const text = (s: EditorState) => s.doc.sliceString(0, s.doc.length, eol);

  const enterKeys: KeyBinding[] = [{
    key: 'Enter',
    run: (v) => {
      if (!opts.submitOnEnter || !opts.onSubmit || v.composing) return false;
      // Inside a fenced code block Enter is the next line (Slack, Discord); on its closing fence it sends.
      if (inFence(v.state)) return false;
      opts.onSubmit();
      return true;
    },
  }];
  const kitKeys: KeyBinding[] = SHORTCUTS.map(({ key, action: id }) => ({
    key,
    preventDefault: true,
    run: () => {
      if (id === 'submit') {
        if (!opts.onSubmit) return false;
        opts.onSubmit();
        return true;
      }
      if (view.state.readOnly) return false;
      if (id === 'link') opts.onLink();
      else opts.onFormat(id);
      return true;
    },
  }));

  const extensions: Extension[] = [
    history(),
    drawSelection({ cursorBlinkRate: o.reducedMotion ? 0 : 1200 }),
    EditorView.lineWrapping,
    markdownLanguage,
    pasteURLAsLink,
    syntaxHighlighting(highlighter),
    keymap.of([...kitKeys, ...enterKeys, ...markdownKeymap, ...defaultKeymap.filter((b) => !DROPPED.has(b.key ?? '')), ...historyKeymap]),
    attrs.of(EditorView.contentAttributes.of(o.attributes)),
    edit.of(editability(o.editable, o.readOnly)),
    hint.of(o.placeholder ? placeholderExt(o.placeholder) : []),
    EditorView.updateListener.of((u) => {
      if (u.docChanged) opts.onChange(text(u.state));
    }),
  ];

  const view = new EditorView({
    parent: o.parent,
    state: EditorState.create({ doc: o.value, extensions }),
  });

  const engine: Engine = {
    dom: view.dom,
    content: view.contentDOM,
    value: () => view.state.doc.toString(),
    selection: () => {
      const r = view.state.selection.main;
      return { from: r.from, to: r.to };
    },
    setValue(next) {
      eol = lineBreakOf(next);
      const cur = text(view.state);
      if (cur === next) return;
      // An outside change (Clear, a draft restored): keep the caret where it was, clamped.
      const r = view.state.selection.main;
      view.dispatch({
        changes: { from: 0, to: cur.length, insert: next },
        selection: EditorSelection.single(Math.min(r.anchor, next.length), Math.min(r.head, next.length)),
      });
    },
    apply(result) {
      view.dispatch({
        changes: result.changes,
        selection: EditorSelection.single(result.selection.anchor, result.selection.head),
        scrollIntoView: true,
        userEvent: 'input.format',
      });
    },
    run(id, link) {
      engine.apply(format(id, view.state.doc.toString(), engine.selection(), link));
    },
    setAttributes(next) {
      view.dispatch({ effects: attrs.reconfigure(EditorView.contentAttributes.of(next)) });
    },
    setEditable(editable, readOnly) {
      view.dispatch({ effects: edit.reconfigure(editability(editable, readOnly)) });
    },
    setPlaceholder(text) {
      view.dispatch({ effects: hint.reconfigure(text ? placeholderExt(text) : []) });
    },
    setSelection(from, to) {
      const n = view.state.doc.length;
      view.dispatch({ selection: EditorSelection.single(Math.min(from, n), Math.min(to, n)) });
    },
    focus: () => view.focus(),
    destroy: () => view.destroy(),
    update: (next) => { opts = next; },
  };
  return engine;
}

function editability(editable: boolean, readOnly: boolean): Extension {
  return [EditorView.editable.of(editable), EditorState.readOnly.of(readOnly || !editable)];
}
