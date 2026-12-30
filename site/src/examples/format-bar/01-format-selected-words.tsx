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
