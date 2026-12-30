/**
 * The engine under `Listbox` and `Select`: a button that opens a list of
 * options, on the WAI-ARIA select-only combobox pattern
 * (https://www.w3.org/WAI/ARIA/apg/patterns/combobox/examples/combobox-select-only/).
 * Not exported from the kit; the two components wrap it with their own chrome.
 *
 * The trigger is `role="combobox"` and keeps DOM focus; the active option is
 * pointed at with `aria-activedescendant`, so a screen reader reads it as it
 * moves. Closed: Enter, Space, Up, Down, Home, End or a letter opens it. Open:
 * Up/Down move over enabled options, Home/End jump to the ends, PageUp and
 * PageDown move a page, a letter (or a word typed quickly) jumps to the next
 * option starting with it, Enter or Space picks, Alt+Up picks and closes, Tab
 * picks and moves on, and Escape closes. Focus never leaves the trigger.
 *
 * The list sits in the fixed layer, placed by the popover's own rules
 * (`placeFixed`): below the trigger, or above it when there is more room
 * there, its height capped to the room it has, its start edge on the
 * trigger's start edge (the right edge in a right-to-left page). It is
 * rendered in place in the DOM, so a modal's `inert` and focus handling treat
 * it as part of the control. It grows out of the trigger (`data-motion="pop"`)
 * at the `float` elevation and leaves as a ghost (`motion.ts`).
 *
 * Options may carry a `group`: consecutive options with the same group are a
 * `role="group"` named by a header row.
 */
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react';
import { Check as CheckIcon } from 'lucide-react';
import { usePopupLayer } from './useDialogFocus';
import { layoutBox, useExitGhost } from './motion';
import { placeFixed } from './Popover';

/** One option as the engine sees it. `text` is what type-ahead matches. */
export interface EngineOption {
  value: string;
  label: ReactNode;
  text: string;
  hint?: ReactNode;
  disabled?: boolean;
  /** Consecutive options with the same group are drawn under one header. */
  group?: string;
}

export interface ListboxBaseProps {
  /** The id stem for the list and its options. */
  uid: string;
  value: string;
  options: EngineOption[];
  /** Called with a picked option's value (also when it is already the value: the caller decides). */
  onPick: (value: string) => void;
  disabled?: boolean;
  triggerRef: RefObject<HTMLButtonElement | null>;
  rootRef?: RefObject<HTMLDivElement | null>;
  rootClassName: string;
  /** Rendered before the trigger (a visually hidden name). */
  before?: ReactNode;
  /** Rendered after the list (a form's hidden control). */
  after?: ReactNode;
  /** The trigger's own attributes: id, name, description, invalid state. */
  triggerProps: Record<string, unknown>;
  triggerClassName: (open: boolean) => string;
  triggerChildren: (open: boolean) => ReactNode;
  /** `match`: as wide as the trigger. `min`: at least as wide, up to `maxWidth`. */
  panelWidth: 'match' | 'min';
  /** The edge the list lines up with, in the page's own direction. */
  panelAlign: 'start' | 'end';
  /** The narrowest a `min` list is, in pixels (a quiet picker's 12rem). */
  panelMinWidth?: number;
  panelClassName: string;
  /** The list's name: the control's label id, or a fallback text. */
  listLabelledBy?: string;
  listLabel?: string;
  /** Drawn when there are no options. */
  emptyText?: string;
  /** Option rows at the compact size (a compact `Select`). */
  compactRows?: boolean;
}

type Placed = { style: CSSProperties };

export function ListboxBase({
  uid, value, options, onPick, disabled, triggerRef, rootRef, rootClassName, before, after, triggerProps,
  triggerClassName, triggerChildren, panelWidth, panelAlign, panelClassName, listLabelledBy, listLabel,
  emptyText = 'No options', compactRows, panelMinWidth = 0,
}: ListboxBaseProps) {
  const [open, setOpen] = useState(false);
  const [highlighted, setHighlighted] = useState<number>(-1);
  const [placed, setPlaced] = useState<Placed | null>(null);
  const ownRoot = useRef<HTMLDivElement>(null);
  const root = rootRef ?? ownRoot;
  const listRef = useRef<HTMLDivElement>(null);
  const listGhost = useExitGhost<HTMLDivElement>('pop', listRef);
  const listId = `${uid}-list`;
  const optionId = (i: number) => `${uid}-opt-${i}`;
  // Type-ahead: the letters typed within half a second, and when the last one came.
  const typed = useRef({ text: '', at: 0 });
  // A press that started on the trigger: a click without one came from its label.
  const pressed = useRef(false);
  // The list has just opened: the chosen option is brought to the middle once.
  const fresh = useRef(false);

  // A layer over a modal it sits in: Escape closes the list, and the modal stays.
  usePopupLayer(open, (t) => !!root.current?.contains(t));

  // A press outside closes.
  useEffect(() => {
    if (!open) return;
    function onDocMouseDown(e: MouseEvent) {
      if (root.current && !root.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener('mousedown', onDocMouseDown);
    return () => document.removeEventListener('mousedown', onDocMouseDown);
  }, [open, root]);

  // Placed before paint, against the window, again on every scroll and resize.
  useLayoutEffect(() => {
    if (!open) { setPlaced(null); return undefined; }
    const place = () => {
      const t = triggerRef.current;
      const p = listRef.current;
      if (!t || !p) return;
      const r = t.getBoundingClientRect();
      const rtl = getComputedStyle(t).direction === 'rtl';
      const align = (panelAlign === 'end') !== rtl ? 'end' : 'start';
      // Its natural size at its width, without a cap from a previous place.
      const min = Math.max(r.width, panelMinWidth);
      const width: CSSProperties = panelWidth === 'match' ? { width: r.width } : { minWidth: min, maxWidth: Math.max(min, 320) };
      const prevMax = p.style.maxHeight;
      p.style.maxHeight = '';
      if (panelWidth === 'match') p.style.width = `${r.width}px`; else { p.style.minWidth = `${min}px`; p.style.maxWidth = `${Math.max(min, 320)}px`; }
      const box = layoutBox(p);
      p.style.maxHeight = prevMax;
      const f = placeFixed(r, { width: box.width, height: box.height }, 'bottom', align);
      const style: CSSProperties = {
        position: 'fixed', left: f.left, top: f.top, ...width,
        ['--strata-origin' as string]: `${panelWidth === 'match' ? '50%' : align === 'end' ? '100%' : '0%'} ${f.side === 'top' ? '100%' : '0'}`,
      };
      if (f.maxHeight != null) style.maxHeight = f.maxHeight;
      setPlaced((prev) => (prev && JSON.stringify(prev.style) === JSON.stringify(style) ? prev : { style }));
    };
    place();
    window.addEventListener('resize', place);
    // Capture: a scroll in any scroller between the trigger and the page.
    window.addEventListener('scroll', place, true);
    return () => { window.removeEventListener('resize', place); window.removeEventListener('scroll', place, true); };
  }, [open, options.length, panelAlign, panelWidth, panelMinWidth, triggerRef]);

  // Keep the active option in view as it moves; on opening, the chosen one sits mid-list.
  useLayoutEffect(() => {
    const p = listRef.current;
    if (!open || !placed || !p || highlighted < 0) return;
    const el = document.getElementById(optionId(highlighted));
    if (!el) return;
    const top = el.offsetTop;
    const bottom = top + el.offsetHeight;
    if (fresh.current) {
      fresh.current = false;
      if (bottom > p.clientHeight) p.scrollTop = Math.max(0, top - (p.clientHeight - el.offsetHeight) / 2);
      return;
    }
    // A group's first option brings its header with it.
    const head = el.previousElementSibling == null ? el.parentElement?.querySelector<HTMLElement>('[data-listbox-group-label]') : null;
    const from = head && head.parentElement !== p ? head.offsetTop : top;
    if (from < p.scrollTop) p.scrollTop = from;
    else if (bottom > p.scrollTop + p.clientHeight) p.scrollTop = bottom - p.clientHeight;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, highlighted, placed]);

  const enabled = (i: number) => !!options[i] && !options[i].disabled;
  const firstEnabled = () => options.findIndex((o) => !o.disabled);
  const lastEnabled = () => { for (let i = options.length - 1; i >= 0; i--) if (enabled(i)) return i; return -1; };
  function step(from: number, dir: 1 | -1) {
    for (let i = 1; i <= options.length; i++) {
      const probe = (from + dir * i + options.length * 2) % options.length;
      if (enabled(probe)) return probe;
    }
    return from;
  }
  /** A page of rows from `from`, stopping at the ends (never wrapping), on an enabled option. */
  function page(from: number, dir: 1 | -1) {
    const p = listRef.current;
    const row = p?.querySelector<HTMLElement>('[role="option"]')?.offsetHeight ?? 0;
    const n = p && row > 0 ? Math.max(1, Math.floor(p.clientHeight / row) - 1) : 10;
    let at = Math.min(options.length - 1, Math.max(0, (from < 0 ? 0 : from) + dir * n));
    while (at >= 0 && at < options.length && !enabled(at)) at += dir;
    if (at < 0 || at >= options.length) return dir === 1 ? lastEnabled() : firstEnabled();
    return at;
  }

  /** Opens the list with `at` active: the chosen option unless told otherwise. */
  function openAt(at?: number) {
    if (disabled) return;
    const chosen = options.findIndex((o) => o.value === value);
    fresh.current = true;
    setHighlighted(at ?? (chosen >= 0 && enabled(chosen) ? chosen : firstEnabled()));
    setOpen(true);
  }

  function close() {
    setOpen(false);
    triggerRef.current?.focus();
  }

  function commit(idx: number) {
    const opt = options[idx];
    if (!opt || opt.disabled) return;
    close();
    onPick(opt.value);
  }

  /** The next enabled option whose text starts with what was typed, from the one after `from`. */
  function match(key: string, from: number): number {
    const now = Date.now();
    const t = typed.current;
    t.text = now - t.at > 500 ? key : t.text + key;
    t.at = now;
    const needle = t.text.toLowerCase();
    // Repeating one letter cycles through the options that start with it.
    const same = needle.split('').every((c) => c === needle[0]);
    const look = same ? needle[0] : needle;
    const start = same || t.text.length === 1 ? from + 1 : from;
    for (let i = 0; i < options.length; i++) {
      const at = (start + i + options.length) % options.length;
      if (enabled(at) && options[at].text.toLowerCase().startsWith(look)) return at;
    }
    return -1;
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (disabled) return;
    const printable = e.key.length === 1 && e.key !== ' ' && !e.ctrlKey && !e.metaKey && !e.altKey;
    if (!open) {
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        openAt();
      } else if (e.key === 'Home' || e.key === 'End') {
        e.preventDefault();
        openAt(e.key === 'Home' ? firstEnabled() : lastEnabled());
      } else if (printable) {
        const at = match(e.key, Math.max(-1, options.findIndex((o) => o.value === value)));
        if (at >= 0) { e.preventDefault(); openAt(at); }
      }
      return;
    }
    if (printable) {
      const at = match(e.key, highlighted);
      e.preventDefault();
      if (at >= 0) setHighlighted(at);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (e.altKey) return;
      setHighlighted((h) => step(h, 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (e.altKey) { if (highlighted >= 0) commit(highlighted); else close(); return; }
      setHighlighted((h) => step(h < 0 ? 0 : h, -1));
    } else if (e.key === 'Home') {
      e.preventDefault();
      setHighlighted(firstEnabled());
    } else if (e.key === 'End') {
      e.preventDefault();
      setHighlighted(lastEnabled());
    } else if (e.key === 'PageDown' || e.key === 'PageUp') {
      e.preventDefault();
      setHighlighted((h) => page(h, e.key === 'PageDown' ? 1 : -1));
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (highlighted >= 0) commit(highlighted); else close();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      // Only the list closes; an overlay this sits in stays open.
      e.stopPropagation();
      close();
    } else if (e.key === 'Tab') {
      // Tab takes the active option and moves on (the browser's own Tab is not prevented).
      const opt = options[highlighted];
      setOpen(false);
      if (opt && !opt.disabled && opt.value !== value) onPick(opt.value);
    }
  }

  const row = (opt: EngineOption, i: number) => {
    const isSelected = opt.value === value;
    const isHighlighted = i === highlighted;
    return (
      <div
        key={`${i}:${opt.value}`}
        id={optionId(i)}
        role="option"
        aria-selected={isSelected}
        aria-disabled={opt.disabled || undefined}
        data-highlighted={isHighlighted}
        onMouseEnter={() => !opt.disabled && setHighlighted(i)}
        onClick={() => commit(i)}
        className={`w-full flex items-center gap-2 ${compactRows ? 'px-2.5 py-1 text-xs' : 'px-3 py-1.5 text-sm'} text-left transition-colors ${
          opt.disabled
            ? 'text-ink-faint cursor-not-allowed'
            : isHighlighted
              ? 'bg-neutral-bg/60 text-ink cursor-pointer'
              // An option you can choose is ink; muted would read as
              // disabled beside the faint disabled ones.
              : 'text-ink hover:bg-neutral-bg cursor-pointer'
        }`}
      >
        <span className="truncate flex-1 min-w-0">{opt.label}</span>
        {opt.hint && <span className="text-xs text-ink-muted shrink-0">{opt.hint}</span>}
        {isSelected && <CheckIcon aria-hidden className="w-3.5 h-3.5 text-ink shrink-0" />}
      </div>
    );
  };

  // Consecutive options of one group are drawn together under its header.
  const runs: { group?: string; at: number[] }[] = [];
  options.forEach((o, i) => {
    const last = runs[runs.length - 1];
    if (last && last.group === o.group) last.at.push(i); else runs.push({ group: o.group, at: [i] });
  });

  // React 18's `ref` prop takes `RefObject<T>`, React 19's `useRef` gives `RefObject<T | null>`: the same object either way.
  return (
    <div ref={root as RefObject<HTMLDivElement>} className={rootClassName}>
      {before}
      <button
        ref={triggerRef as RefObject<HTMLButtonElement>}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-activedescendant={open && highlighted >= 0 ? optionId(highlighted) : undefined}
        {...triggerProps}
        disabled={disabled}
        onPointerDown={() => { pressed.current = true; }}
        onClick={(e) => {
          const fromLabel = e.detail > 0 && !pressed.current;
          pressed.current = false;
          if (disabled) return;
          // A press on the field's label puts focus here, as it does on any control; it does not open the list.
          if (fromLabel) { triggerRef.current?.focus(); return; }
          if (open) setOpen(false); else openAt();
        }}
        onKeyDown={onKeyDown}
        className={triggerClassName(open)}
      >
        {triggerChildren(open)}
      </button>

      {open && (
        <div
          ref={listGhost}
          id={listId}
          role="listbox"
          // The open list carries the control's name (axe aria-input-field-name).
          aria-labelledby={listLabelledBy}
          aria-label={listLabelledBy ? undefined : listLabel || 'Options'}
          // Never a Tab stop: focus stays on the trigger (Chromium makes a scroller one).
          tabIndex={-1}
          // A press on an option must not take focus from the trigger.
          onMouseDown={(e) => e.preventDefault()}
          data-elevation="float"
          data-motion="pop"
          style={placed?.style ?? { position: 'fixed', visibility: 'hidden' }}
          className={`z-50 s-corner-surface bg-raised border border-edge max-h-[260px] overflow-y-auto py-1 focus:outline-none ${panelClassName}`}
        >
          {options.length === 0 ? (
            <div className="px-3 py-2 text-xs text-ink-muted">{emptyText}</div>
          ) : runs.map((run, k) => (run.group == null
            ? run.at.map((i) => row(options[i], i))
            : (
              <div key={`g${k}`} role="group" aria-labelledby={`${uid}-g${k}`} className="strata-listbox__group">
                <div id={`${uid}-g${k}`} role="presentation" data-listbox-group-label="" className="strata-listbox__group-label">{run.group}</div>
                {run.at.map((i) => row(options[i], i))}
              </div>
            )))}
        </div>
      )}
      {after}
    </div>
  );
}
