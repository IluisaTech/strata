import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

/**
 * Draws an example in its own document, for an example that is a whole page:
 * it owns a `<main id="main-content">` or an `h1`, which would otherwise be a
 * second main, a duplicate id and a second h1 on this page (T-20). The
 * site's styles and theme are copied in; the frame grows to its content.
 */
export function IsolatedFrame({ title, children }: { title: string; children: ReactNode }) {
  const ref = useRef<HTMLIFrameElement>(null);
  const [body, setBody] = useState<HTMLElement | null>(null);
  const [height, setHeight] = useState(160);

  useLayoutEffect(() => {
    const doc = ref.current?.contentDocument;
    if (!doc) return;
    // A standards-mode document: about:blank has no doctype and lays out in quirks mode.
    doc.open();
    doc.write('<!doctype html><html><head><meta charset="utf-8"></head><body></body></html>');
    doc.close();
    for (const node of document.head.querySelectorAll('style, link[rel="stylesheet"]')) doc.head.appendChild(node.cloneNode(true));
    const syncTheme = () => {
      for (const a of ['class', 'data-theme', 'style']) {
        const v = document.documentElement.getAttribute(a);
        if (v == null) doc.documentElement.removeAttribute(a);
        else doc.documentElement.setAttribute(a, v);
      }
    };
    syncTheme();
    doc.body.className = 'bg-canvas text-ink';
    doc.body.style.margin = '0';
    doc.body.style.minHeight = '0';
    const root = doc.createElement('div');
    root.style.display = 'flow-root';
    doc.body.appendChild(root);
    setBody(root);
    if (typeof MutationObserver === 'undefined') return;
    const obs = new MutationObserver(syncTheme);
    obs.observe(document.documentElement, { attributes: true });
    return () => obs.disconnect();
  }, []);

  useEffect(() => {
    if (!body || typeof ResizeObserver === 'undefined') return;
    const fit = () => setHeight(Math.max(Math.ceil(body.getBoundingClientRect().height), 40));
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(body);
    return () => ro.disconnect();
  }, [body]);

  return (
    <>
      {/* eslint-disable-next-line strata/no-raw-iframe -- a blank same-document frame the site portals its own example into; it loads no address, so there is nothing for AppFrame to sandbox. */}
      <iframe
        ref={ref}
        title={title}
        data-isolated-frame
        className="block w-full border-0"
        style={{ height }}
      />
      {body && createPortal(children, body)}
    </>
  );
}
