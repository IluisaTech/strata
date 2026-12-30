# FormatBar

> Format selected words or link them to a page.

Import: `import { FormatBar } from '@iluisa/strata/kit/markdown-editor';` · Specialist component: reach for the core set first. · Category: Forms.

## When to use it
- Mount a rich text field and pass its editor view to the toolbar.

## Use something else when
- For a full document editor. → `MarkdownEditor` ([card](markdown-editor.md))

## Variants
- `FormatBar view marks blocks`: Default: bold, italic and link over paragraphs. `marks` adds `code`; `blocks` adds `list`, `heading3`, `heading4`.
- `FormatBar pickLink`: The link field searches the site's pages (label, address, a detail line) as well as taking a pasted address.
- `FormatBar anchorRect`: The text is drawn where the bar can't measure it (a scaled frame): the host says where the selection is.
- `FormatBar onComment`: Adds Comment for the selected words.

## States
- hidden (no selection)
- shown
- mark on (pressed)
- inside a link (Edit link)
- link field empty
- searching pages
- pages found
- no pages match
- search failed
- address refused

## Do
- Pass the same `marks` and `blocks` the stored prop allows, so the bar never offers what the page won't show.
- Return a page's title as `label` and its path as `href` from `pickLink`.

## Don't
- Use it as a document's main toolbar; that is `MarkdownEditor`'s.
- Offer a mark the renderer drops.

## Accessibility
- `role="toolbar"` named "Format", one Tab stop: Alt+F10 in the text moves into it, ← → Home End between its buttons, Esc back to the text with the selection kept.
- Toggles are buttons with `aria-pressed`; each has a name and a tooltip with its shortcut. Mod-B, Mod-I and Mod-K work in the text; a mark the text doesn't take does nothing.
- The link field is a combobox with a listbox of pages (↑ ↓, Enter); searching, no match and a refused address are announced in a status region.

## Props

| Component | Prop | Type | Default | Notes |
|---|---|---|---|---|
| FormatBar | `view` (required) | `EditorView \| null` |  | The rich text's view (`RichEngine.view`); null while it loads. |
| FormatBar | `marks` | `readonly FormatMark[]` | `['bold', 'italic', 'link']` | The marks the text takes. Default bold, italic and link. |
| FormatBar | `blocks` | `readonly FormatBlock[]` | `['paragraph']` | The blocks the text takes besides paragraphs. Default paragraphs only. |
| FormatBar | `pickLink` | `((query: string) => Promise<LinkPick[]>)` |  | Finds pages for a link: the page picker. Absent: the field takes an address only. |
| FormatBar | `anchorRect` | `(() => FormatRect \| null)` |  | Where the selection is, when the text is drawn somewhere the bar can't measure (a scaled frame). |
| FormatBar | `onComment` | `((range: { from: number; to: number; text: string; }) => void)` |  | Adds a Comment button for the selected words. |
| FormatBar | `label` | `string` | `'Format'` | The bar's accessible name. Default "Format". |

## Example

The code the site runs on its FormatBar page (`#/format-bar`).

```tsx
import { useEffect, useRef, useState } from 'react';
import { Surface } from '@iluisa/strata/kit';
import { FormatBar, mountRichText, type RichTextMount } from '@iluisa/strata/kit/markdown-editor';

const pages = [{ label: 'Pricing', href: '/pricing' }, { label: 'Documentation', href: '/docs' }];
const pickLink = async (query: string) => pages.filter((page) => page.label.toLowerCase().includes(query.toLowerCase()));

export default function FormatSelectedWords() {
  const parent = useRef<HTMLDivElement>(null);
  const [editor, setEditor] = useState<RichTextMount | null>(null);
  const draft = useRef('Browse the plans or read our documentation.');
  useEffect(() => {
    if (!parent.current) return;
    let disposed = false;
    let mounted: RichTextMount | undefined;
    void mountRichText(parent.current, { value: draft.current, label: 'Page introduction',
      onChange: (value) => { draft.current = value; },
    }).then((result) => {
      if (disposed) result.destroy();
      else { mounted = result; setEditor(result); }
    });
    return () => { disposed = true; mounted?.destroy(); };
  }, []);
  return <div className="space-y-2">
    <p className="text-small text-ink-muted">Select words to format them or link to a page.</p>
    <Surface frame="bordered"><div ref={parent} className="p-3" /></Surface>
    <FormatBar view={editor?.view ?? null} pickLink={pickLink} />
  </div>;
}
```
