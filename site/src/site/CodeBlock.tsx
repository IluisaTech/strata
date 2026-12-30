import { useLayoutEffect, useRef, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { Button, copyText } from '@iluisa/strata/kit';
import { highlight } from './highlight';

/** The clipped height of a long block: about 16 lines. */
const CLIP_PX = 288;

/**
 * Source with a copy button. A block taller than about 16 lines is clipped
 * with a fade and a "Show all" control, never cut silently; a line wider than
 * the block scrolls sideways under an edge fade, and stops short of the copy
 * button, so no code ever runs under it. `label` names what is copied, for
 * the button's name; `title` (a file name, "Terminal") is shown as the
 * block's tab.
 */
export function CodeBlock({ code, label = 'code', title, maxHeight = true }: { code: string; label?: string; title?: string; maxHeight?: boolean }) {
  const [copied, setCopied] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [tall, setTall] = useState(false);
  const [edge, setEdge] = useState(false);
  const pre = useRef<HTMLPreElement>(null);
  const text = code.replace(/\n$/, '');
  const lines = text.split('\n').length;

  useLayoutEffect(() => {
    const el = pre.current;
    if (!el) return undefined;
    const measure = () => {
      setTall(maxHeight && el.scrollHeight > CLIP_PX + 24);
      setEdge(el.scrollWidth - el.clientWidth - el.scrollLeft > 2);
    };
    measure();
    el.addEventListener('scroll', measure, { passive: true });
    const ro = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(measure);
    ro?.observe(el);
    return () => { el.removeEventListener('scroll', measure); ro?.disconnect(); };
  }, [text, maxHeight]);

  const clipped = tall && !expanded;
  return (
    <div className="relative rounded-md bg-sunken" data-code-block data-clipped={clipped || undefined}>
      {title && <div className="border-b border-edge py-2 pl-4 pr-12 font-mono text-xs leading-4 text-ink-muted" data-code-title>{title}</div>}
      {/* The code scrolls in a column that ends before the copy button's gutter. A long block is
          clipped here, by a box that does not scroll, so the hidden lines are hidden to every reader
          (a pre clipped by its own overflow is still a scroller, and its hidden lines still count as shown). */}
      <div className={`relative mr-10 ${clipped ? 'overflow-hidden' : ''}`} style={clipped ? { maxHeight: CLIP_PX } : undefined}>
        <pre
          ref={pre}
          tabIndex={0}
          aria-label={label}
          className="overflow-x-auto overflow-y-hidden py-3 pl-4 pr-2 font-mono text-xs leading-5 text-ink"
          data-source
        >
          <code>{highlight(text, (title ?? label) === 'Terminal' ? 'shell' : 'tsx')}</code>
        </pre>
        {/* The right edge fades while there is more line to scroll to. */}
        {edge && <div aria-hidden className="pointer-events-none absolute bottom-0 right-0 top-0 w-8 bg-gradient-to-l from-sunken to-transparent" data-edge-fade />}
        {clipped && <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-sunken to-transparent" data-bottom-fade />}
      </div>
      {tall && (
        // Under the code, never over it: a button laid over clipped lines sits on text it hides.
        <div className="flex justify-center pb-2">
          <Button size="sm" variant="secondary" aria-expanded={expanded} onClick={() => setExpanded((x) => !x)} data-code-expand>
            {expanded ? 'Show less' : `Show all ${lines} lines`}
          </Button>
        </div>
      )}
      <div className="absolute right-1.5 top-1.5">
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={copied ? 'Copied' : `Copy ${label}`}
          onClick={() => {
            void copyText(code).then((ok) => {
              if (!ok) return;
              setCopied(true);
              window.setTimeout(() => setCopied(false), 1500);
            });
          }}
        >
          {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
        </Button>
      </div>
    </div>
  );
}
