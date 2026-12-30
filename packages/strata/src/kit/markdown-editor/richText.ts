/**
 * A bare rich text for editing words in place (a block's text on a canvas, a
 * caption): no field chrome, no toolbar. Put a `FormatBar` over its `view`.
 * The engine loads through `import()`, as `MarkdownEditor`'s does. The value
 * is Markdown.
 */
import type { EditorView } from 'prosemirror-view';

export interface RichTextOptions {
  value: string;
  onChange: (markdown: string) => void;
  /** The text's accessible name: "Hero title". */
  label: string;
  placeholder?: string;
  /** Paragraphs and lists (default) or one line, where Enter does nothing. */
  multiline?: boolean;
  readOnly?: boolean;
}

export interface RichTextMount {
  /** The ProseMirror view: what `FormatBar` takes. */
  readonly view: EditorView;
  value(): string;
  setValue(markdown: string): void;
  focus(at?: 'end'): void;
  destroy(): void;
}

/** Mounts an editable rich text in `parent`. Pictures are not taken: a block's pictures are their own props. */
export async function mountRichText(parent: HTMLElement, options: RichTextOptions): Promise<RichTextMount> {
  const { createRichEngine } = await import('./rich/engine');
  const multiline = options.multiline ?? true;
  const engine = createRichEngine({
    parent,
    value: options.value,
    onChange: options.onChange,
    pictureAllowed: () => false,
    mountImage: () => ({ update() {}, destroy() {} }),
    attributes: { role: 'textbox', 'aria-multiline': String(multiline), 'aria-label': options.label },
    editable: !options.readOnly,
    readOnly: !!options.readOnly,
    placeholder: options.placeholder,
    ...(multiline ? {} : { submitOnEnter: true, onSubmit: () => {} }),
  });
  return {
    view: engine.view,
    value: () => engine.value(),
    setValue: (v) => engine.setValue(v),
    focus: (at) => engine.focus(at),
    destroy: () => engine.destroy(),
  };
}
