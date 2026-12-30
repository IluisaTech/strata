/**
 * `FormatBar`: a floating format toolbar over a selection in a Strata rich
 * text (`createRichEngine`'s `EditorView`), for text edited in place: a
 * block's rich prop on a canvas, a caption, a card's body.
 *
 * It shows only while words are selected and draws only what the text
 * allows (`marks`, `blocks`); a disallowed mark's shortcut does nothing.
 * Link opens a field in the bar: paste an address or type to search pages
 * (`pickLink`, the page-picker hook). Alt+F10 moves into the bar, ← → Home
 * End between its controls, Esc back to the text. Mod-B, Mod-I and Mod-K work
 * in the text.
 *
 * It imports no ProseMirror: it runs the engine's own commands through the
 * view, so it adds nothing to a page until an editor has loaded.
 */
import { Bold, Code, Heading3, Heading4, Italic, Link as LinkIcon, List, ListOrdered, MessageSquarePlus, Unlink } from 'lucide-react';
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import type { EditorView } from 'prosemirror-view';
import { Button } from '../Button';
import { Tooltip } from '../Tooltip';
import { announce } from '../announce';
import { isSafeHref } from '../../slots/core';
import type { RichCommand, RichEngine, RichState } from './rich/engine';
import { richEngineOfView } from './richHandle';

export type FormatMark = 'bold' | 'italic' | 'link' | 'code';
export type FormatBlock = 'paragraph' | 'list' | 'heading3' | 'heading4';
export interface LinkPick { label: string; href: string; detail?: string }
export interface FormatRect { left: number; top: number; right: number; bottom: number }

export interface FormatBarProps {
  /** The rich text's view (`RichEngine.view`); null while it loads. */
  view: EditorView | null;
  /** The marks the text takes. Default bold, italic and link. */
  marks?: readonly FormatMark[];
  /** The blocks the text takes besides paragraphs. Default paragraphs only. */
  blocks?: readonly FormatBlock[];
  /** Finds pages for a link: the page picker. Absent: the field takes an address only. */
  pickLink?: (query: string) => Promise<LinkPick[]>;
  /** Where the selection is, when the text is drawn somewhere the bar can't measure (a scaled frame). */
  anchorRect?: () => FormatRect | null;
  /** Adds a Comment button for the selected words. */
  onComment?: (range: { from: number; to: number; text: string }) => void;
  /** The bar's accessible name. Default "Format". */
  label?: string;
}

const I = 'size-4';
const BAR_GAP = 8;

interface Tool { id: string; name: string; icon: ReactNode; shortcut?: string; pressed?: (s: RichState) => boolean; run: () => void }

type LinkPhase = { kind: 'idle' } | { kind: 'loading' } | { kind: 'results'; items: LinkPick[] } | { kind: 'error' };

const isMod = (e: globalThis.KeyboardEvent) => (navigator.platform.toLowerCase().includes('mac') ? e.metaKey : e.ctrlKey);

export function FormatBar({ view, marks = ['bold', 'italic', 'link'], blocks = ['paragraph'], pickLink, anchorRect, onComment, label = 'Format' }: FormatBarProps) {
  const engine: RichEngine | null = richEngineOfView(view);
  const [, setTick] = useState(0);
  const refresh = useCallback(() => setTick((t) => t + 1), []);
  const barRef = useRef<HTMLDivElement>(null);
  const [inBar, setInBar] = useState(false);
  const [focusIndex, setFocusIndex] = useState(0);
  const [link, setLink] = useState<{ from: number; to: number; text: string; href: string | null } | null>(null);
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);
  const allowed = new Set(marks);
  const blockSet = new Set(blocks);

  // The view has no change events: follow the selection through the DOM.
  useEffect(() => {
    if (!view) return undefined;
    const doc = view.dom.ownerDocument;
    const on = () => refresh();
    doc.addEventListener('selectionchange', on);
    view.dom.addEventListener('keyup', on);
    view.dom.addEventListener('mouseup', on);
    view.dom.addEventListener('focus', on);
    view.dom.addEventListener('blur', on);
    return () => {
      doc.removeEventListener('selectionchange', on);
      view.dom.removeEventListener('keyup', on);
      view.dom.removeEventListener('mouseup', on);
      view.dom.removeEventListener('focus', on);
      view.dom.removeEventListener('blur', on);
    };
  }, [view, refresh]);

  const sel = view?.state.selection;
  const hasWords = !!sel && sel.from < sel.to;
  const editable = !!view?.editable;
  const open = !!view && !!engine && editable && (link != null || (hasWords && (view.hasFocus() || inBar)));
  const state = open ? engine!.state() : null;

  const openLink = useCallback(() => {
    if (!view || !engine || !allowed.has('link')) return;
    const { from, to, text } = engine.selection();
    if (from === to) return;
    const current = engine.state().link;
    setLink({ from, to, text, href: current?.href ?? null });
  }, [view, engine, marks.join()]); // eslint-disable-line react-hooks/exhaustive-deps

  // Keys in the text, read before the editor's own keymap.
  useEffect(() => {
    if (!view) return undefined;
    const onKey = (e: globalThis.KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (e.altKey && e.key === 'F10') {
        if (view.state.selection.empty) return;
        e.preventDefault(); e.stopPropagation();
        setInBar(true);
        setFocusIndex(0);
        requestAnimationFrame(() => (barRef.current?.querySelector('[data-format-tool]') as HTMLElement | null)?.focus());
        return;
      }
      if (!isMod(e) || e.altKey) return;
      const blocked = (k === 'b' && !e.shiftKey && !allowed.has('bold')) || (k === 'i' && !e.shiftKey && !allowed.has('italic'))
        || (k === 'e' && !e.shiftKey && !allowed.has('code')) || (k === 'x' && e.shiftKey);
      if (blocked) { e.preventDefault(); e.stopPropagation(); return; }
      if (k === 'k' && !e.shiftKey) {
        e.preventDefault(); e.stopPropagation();
        if (allowed.has('link')) openLink();
      }
    };
    view.dom.addEventListener('keydown', onKey, true);
    return () => view.dom.removeEventListener('keydown', onKey, true);
  }, [view, openLink, marks.join()]); // eslint-disable-line react-hooks/exhaustive-deps

  const placeBar = useCallback(() => {
    const bar = barRef.current;
    if (!bar || !view) return;
    let r: FormatRect | null = anchorRect?.() ?? null;
    if (!r) {
      const { from, to } = link ?? view.state.selection;
      try {
        const a = view.coordsAtPos(from);
        const b = view.coordsAtPos(to);
        r = { left: Math.min(a.left, b.left), right: Math.max(a.right, b.right), top: Math.min(a.top, b.top), bottom: Math.max(a.bottom, b.bottom) };
      } catch { r = null; }
    }
    if (!r) return;
    const w = bar.offsetWidth;
    const h = bar.offsetHeight;
    const vw = window.innerWidth;
    const above = r.top - BAR_GAP - h;
    const top = above >= 8 ? above : r.bottom + BAR_GAP;
    const left = Math.max(8, Math.min(vw - 8 - w, (r.left + r.right) / 2 - w / 2));
    setPos((p) => (p && p.left === left && p.top === top ? p : { left, top }));
  }, [view, anchorRect, link]);

  useLayoutEffect(() => { if (open) placeBar(); });
  useEffect(() => {
    if (!open) return undefined;
    window.addEventListener('scroll', placeBar, true);
    window.addEventListener('resize', placeBar);
    return () => { window.removeEventListener('scroll', placeBar, true); window.removeEventListener('resize', placeBar); };
  }, [open, placeBar]);

  if (!open || !engine || !view || !state) return null;

  const run = (cmd: RichCommand) => { engine.run(cmd); refresh(); };
  const tools: Tool[][] = [
    [
      ...(allowed.has('bold') ? [{ id: 'bold', name: 'Bold', icon: <Bold aria-hidden className={I} />, shortcut: 'Mod-b', pressed: (s: RichState) => s.marks.bold, run: () => run('bold') }] : []),
      ...(allowed.has('italic') ? [{ id: 'italic', name: 'Italic', icon: <Italic aria-hidden className={I} />, shortcut: 'Mod-i', pressed: (s: RichState) => s.marks.italic, run: () => run('italic') }] : []),
      ...(allowed.has('code') ? [{ id: 'code', name: 'Code', icon: <Code aria-hidden className={I} />, shortcut: 'Mod-e', pressed: (s: RichState) => s.marks.code, run: () => run('code') }] : []),
      ...(allowed.has('link') ? [{ id: 'link', name: state.link ? 'Edit link' : 'Link', icon: <LinkIcon aria-hidden className={I} />, shortcut: 'Mod-k', pressed: (s: RichState) => !!s.link, run: openLink }] : []),
    ],
    [
      ...(blockSet.has('list') ? [
        { id: 'bullet', name: 'Bulleted list', icon: <List aria-hidden className={I} />, pressed: (s: RichState) => s.list === 'bullet', run: () => run('bullet') },
        { id: 'ordered', name: 'Numbered list', icon: <ListOrdered aria-hidden className={I} />, pressed: (s: RichState) => s.list === 'ordered', run: () => run('ordered') },
      ] : []),
      ...(blockSet.has('heading3') ? [{ id: 'h3', name: 'Heading', icon: <Heading3 aria-hidden className={I} />, pressed: (s: RichState) => s.style === 'heading3', run: () => run(state.style === 'heading3' ? 'paragraph' : 'heading3') }] : []),
      ...(blockSet.has('heading4') ? [{ id: 'h4', name: 'Subheading', icon: <Heading4 aria-hidden className={I} />, pressed: (s: RichState) => s.style === 'heading4', run: () => run(state.style === 'heading4' ? 'paragraph' : 'heading4') }] : []),
    ],
    onComment ? [{ id: 'comment', name: 'Comment', icon: <MessageSquarePlus aria-hidden className={I} />, run: () => onComment(engine.selection()) }] : [],
  ].filter((g) => g.length > 0);
  const flat = tools.flat();
  const current = Math.min(focusIndex, flat.length - 1);

  const backToText = () => { setInBar(false); setLink(null); view.focus(); };

  const onBarKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Escape') { e.preventDefault(); backToText(); return; }
    if (link) return;
    const move = (i: number) => {
      e.preventDefault();
      const n = (i + flat.length) % flat.length;
      setFocusIndex(n);
      (barRef.current?.querySelectorAll('[data-format-tool]')[n] as HTMLElement | undefined)?.focus();
    };
    if (e.key === 'ArrowRight') move(current + 1);
    else if (e.key === 'ArrowLeft') move(current - 1);
    else if (e.key === 'Home') move(0);
    else if (e.key === 'End') move(flat.length - 1);
  };

  const bar = (
    <div
      ref={barRef}
      role="toolbar"
      aria-label={label}
      data-format-bar=""
      onKeyDownCapture={(event) => {
        if (event.key === 'Escape' && !link) {
          event.preventDefault();
          event.stopPropagation();
          backToText();
        }
      }}
      onKeyDown={onBarKey}
      onFocus={() => setInBar(true)}
      onBlur={(e) => {
        const to = e.relatedTarget as Node | null;
        if (barRef.current?.contains(to)) return;
        setInBar(false);
        // Leaving the link field for anywhere but the text drops it, as Esc does.
        if (link && !(to && view.dom.contains(to))) setLink(null);
      }}
      onMouseDown={(e) => { if (!(e.target as HTMLElement).closest('input')) e.preventDefault(); }}
      style={{ position: 'fixed', left: pos?.left ?? -9999, top: pos?.top ?? -9999 }}
      className="z-[110] flex items-center gap-1 s-corner-surface border border-edge bg-raised p-1 shadow-md"
    >
      {link ? (
        <LinkField
          initial={link.href ?? ''}
          pickLink={pickLink}
          onApply={(href) => {
            engine.setLink(link.from, link.to, link.text, href);
            announce(`Linked to ${href}`);
            backToText();
          }}
          onRemove={link.href ? () => { engine.removeLink(link.from, link.to); announce('Link removed'); backToText(); } : undefined}
          onCancel={backToText}
        />
      ) : (
        tools.map((group, gi) => (
          <div key={gi} className="flex items-center gap-0.5" data-format-group="">
            {gi > 0 && <span aria-hidden className="mx-0.5 h-5 w-px bg-edge" />}
            {group.map((t) => {
              const i = flat.indexOf(t);
              return (
                <Tooltip key={t.id} content={t.name} shortcut={t.shortcut} describe={false} side="top">
                  <Button
                    size="icon-sm"
                    variant="ghost"
                    aria-label={t.name}
                    pressed={t.pressed ? t.pressed(state) : undefined}
                    tabIndex={i === current ? 0 : -1}
                    data-format-tool={t.id}
                    onFocus={() => setFocusIndex(i)}
                    onClick={t.run}
                  >
                    {t.icon}
                  </Button>
                </Tooltip>
              );
            })}
          </div>
        ))
      )}
    </div>
  );
  const root = view.root;
  return createPortal(bar, root.nodeType === Node.DOCUMENT_FRAGMENT_NODE ? root as ShadowRoot : view.dom.ownerDocument.body);
}

/** The link field in the bar: an address, or a page found by `pickLink`. */
function LinkField({ initial, pickLink, onApply, onRemove, onCancel }: {
  initial: string;
  pickLink?: (q: string) => Promise<LinkPick[]>;
  onApply: (href: string) => void;
  onRemove?: () => void;
  onCancel: () => void;
}) {
  const id = useId();
  const [query, setQuery] = useState(initial);
  const [phase, setPhase] = useState<LinkPhase>({ kind: 'idle' });
  const [active, setActive] = useState(-1);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => { input.current?.focus(); input.current?.select(); }, []);

  useEffect(() => {
    const q = query.trim();
    if (!pickLink || !q || looksLikeAddress(q)) { setPhase({ kind: 'idle' }); setActive(-1); return undefined; }
    let current = true;
    setPhase({ kind: 'loading' });
    const t = setTimeout(() => {
      pickLink(q).then(
        (matches) => {
          if (!current) return;
          const items = matches.filter((item) => isSafeHref(item.href)).slice(0, 8);
          setPhase({ kind: 'results', items });
          setActive(items.length ? 0 : -1);
        },
        () => { if (current) setPhase({ kind: 'error' }); },
      );
    }, 150);
    return () => { current = false; clearTimeout(t); };
  }, [query, pickLink]);

  const q = query.trim();
  const address = looksLikeAddress(q) ? normalise(q) : null;
  const badAddress = !!address && !isSafeHref(address);
  const items = phase.kind === 'results' ? phase.items : [];
  const listOpen = items.length > 0;
  const choose = () => {
    if (listOpen && active >= 0) { onApply(items[active].href); return; }
    if (address && !badAddress) onApply(address);
  };
  const canApply = (listOpen && active >= 0) || (!!address && !badAddress);

  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') { e.preventDefault(); choose(); return; }
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); onCancel(); return; }
    if (!listOpen) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => (a + 1) % items.length); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => (a - 1 + items.length) % items.length); }
  };

  const status = badAddress
    ? 'Links go to an https or mailto address, or a page on this site.'
    : phase.kind === 'loading' ? 'Searching pages…'
    : phase.kind === 'error' ? "Couldn't search pages. Paste an address instead."
    : phase.kind === 'results' && items.length === 0 ? `No pages match "${q}".`
    : null;

  return (
    <div className="relative flex w-[22rem] max-w-[calc(100vw-2rem)] items-center gap-1">
      <input
        ref={input}
        role="combobox"
        aria-label={pickLink ? 'Search pages or paste a link' : 'Link address'}
        aria-expanded={listOpen}
        aria-controls={listOpen ? `${id}-list` : undefined}
        aria-autocomplete="list"
        aria-activedescendant={listOpen && active >= 0 ? `${id}-o${active}` : undefined}
        aria-describedby={status ? `${id}-status` : undefined}
        aria-invalid={badAddress || undefined}
        placeholder={pickLink ? 'Search pages or paste a link' : 'Paste a link'}
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        onKeyDown={onKey}
        className="h-7 min-w-0 flex-1 s-corner-control border border-edge bg-surface px-2 text-small text-ink placeholder:text-ink-faint focus:outline focus:outline-2 focus:outline-accent aria-[invalid=true]:border-danger"
      />
      <Button size="sm" variant="primary" disabled={!canApply} onClick={choose}>Apply</Button>
      {onRemove && (
        <Tooltip content="Remove link" describe={false} side="top">
          <Button size="icon-sm" variant="ghost" aria-label="Remove link" onClick={onRemove}><Unlink aria-hidden className={I} /></Button>
        </Tooltip>
      )}
      <p className="sr-only" role="status">{status ?? ''}</p>
      <div className={`absolute left-0 right-0 top-full mt-2 s-corner-surface border border-edge bg-raised p-1 shadow-md ${listOpen || status ? '' : 'hidden'}`}>
        {listOpen && (
          <ul id={`${id}-list`} role="listbox" aria-label="Pages" className="m-0 list-none p-0">
            {items.map((it, i) => (
              <li
                key={`${it.href}-${i}`}
                id={`${id}-o${i}`}
                role="option"
                aria-selected={i === active}
                onMouseDown={(e) => { e.preventDefault(); onApply(it.href); }}
                onMouseEnter={() => setActive(i)}
                className={`flex cursor-pointer flex-col s-corner-control px-2 py-1.5 ${i === active ? 'bg-sunken' : ''}`}
              >
                <span className="truncate text-small text-ink">{it.label}</span>
                <span className="truncate text-xs text-ink-muted">{it.detail ?? it.href}</span>
              </li>
            ))}
          </ul>
        )}
        {status && <p id={`${id}-status`} className="m-0 px-2 py-1.5 text-xs text-ink-muted">{status}</p>}
      </div>
    </div>
  );
}

function looksLikeAddress(q: string): boolean {
  return /^(https?:|mailto:|\/|#|www\.)/i.test(q) || /^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(q) || /^[a-z][a-z0-9+.-]*:/i.test(q);
}
function normalise(q: string): string {
  if (/^www\./i.test(q) || /^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(q)) return `https://${q}`;
  return q;
}
