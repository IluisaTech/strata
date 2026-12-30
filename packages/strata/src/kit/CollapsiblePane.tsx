/**
 * `CollapsiblePane`: a side pane docked beside the content, that becomes a
 * button opening it as a drawer when its **container** is narrow.
 *
 *   <CollapsiblePane label="Details" pane={<RunDetails run={run} />} persistKey="runs.details">
 *     <RunLog run={run} />
 *   </CollapsiblePane>
 *
 * The pane rule (README "A row folds by its container", `collapse.ts`): at or above
 * `collapseBelow` px of container width (default `PANE_COLLAPSE_BELOW`,
 * 720) the pane is docked beside the content and can be hidden; below it the
 * pane is a "Details" button over the content that opens the kit `Drawer`.
 * The width is the container's, not the viewport's, so the same pane docks
 * on a wide page and folds beside an open side panel. The switch has the row
 * rule's dead band: it folds under 720 and docks again only at 736.
 *
 * `persistKey` remembers whether the docked pane is shown, for the person,
 * through `usePersistedOpen` (`collapse.ts`) on the kit's persisted state
 * (`usePersistedState`, the `KitProvider` storage): it still holds after
 * navigation and on the next visit. Without it the state is per mount.
 *
 * Keyboard: the button and the hide control are plain buttons. Hiding the
 * pane moves focus to the button that shows it again, and showing it moves
 * focus to the pane's hide control, so focus is never dropped on the body.
 * The drawer keeps the dialog contract (focus in, Tab trapped, Escape closes,
 * focus back to the button).
 *
 * The styles are plain CSS (`CollapsiblePane.css`, classes `strata-cpane*`).
 */
import { useEffect, useLayoutEffect, useRef, useState, type FocusEvent, type ReactNode } from 'react';
import { PanelLeft, PanelRight, X } from 'lucide-react';
import { Button } from './Button';
import { Drawer } from './Drawer';
import { PANE_COLLAPSE_BELOW, useContainerBelow, usePersistedOpen } from './collapse';

export interface CollapsiblePaneProps {
  /** The pane's name: the button's label, the drawer's title and the docked pane's region name. */
  label: string;
  /** The pane's content. */
  pane: ReactNode;
  /** The main content, which keeps the remaining width. */
  children: ReactNode;
  /** Which edge the pane docks on, and the drawer comes in from. Default `right`. */
  side?: 'left' | 'right';
  /** The docked pane's width in px. Default 320. */
  paneWidth?: number;
  /** Below this container width (px) the pane is a button and a drawer. Default `PANE_COLLAPSE_BELOW` (720). */
  collapseBelow?: number;
  /** Remembers whether the docked pane is shown (through `usePersistedOpen`). */
  persistKey?: string;
  /** Whether the docked pane starts shown. Default `true`. */
  defaultOpen?: boolean;
  className?: string;
}

/**
 * The folded form of a pane: a button that opens it in a drawer. Shared by
 * `CollapsiblePane` and `SplitPane`'s `collapseBelow`, so every folded pane
 * is the same control.
 */
export function PaneSheet({ label, side = 'right', children, open: openProp, onOpenChange }: {
  label: string;
  side?: 'left' | 'right';
  children: ReactNode;
  /** Controlled open state, so a pane that docks while its drawer is open can carry that over. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  const [own, setOwn] = useState(false);
  const open = openProp ?? own;
  const setOpen = (next: boolean) => { setOwn(next); onOpenChange?.(next); };
  const Icon = side === 'left' ? PanelLeft : PanelRight;
  return (
    <div className="strata-cpane__bar" data-side={side} data-pane-sheet>
      <Button size="sm" variant="secondary" aria-haspopup="dialog" onClick={() => setOpen(true)}>
        <Icon aria-hidden className="h-4 w-4" />{label}
      </Button>
      <Drawer open={open} title={label} side={side} onClose={() => setOpen(false)}>{children}</Drawer>
    </div>
  );
}

const useIsoLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

/**
 * Keeps focus on screen when a pane changes form (docked ⇄ button). Spread
 * `handlers` on the pane's root: React focus events bubble out of the
 * drawer's portal, so focus inside the open drawer counts as inside. When
 * the form changes and the focused control went with it, `onLost` picks the
 * control that now stands for the pane.
 */
export function usePaneFormFocus(form: boolean, onLost: () => HTMLElement | null | undefined) {
  const inside = useRef(false);
  const prev = useRef(form);
  const pending = useRef(false);
  const lostRef = useRef(onLost);
  lostRef.current = onLost;
  useIsoLayoutEffect(() => {
    if (prev.current === form) return;
    prev.current = form;
    const active = document.activeElement;
    if (inside.current && (!active || active === document.body)) pending.current = true;
  }, [form]);
  // After every render until the new control is there to take it.
  useIsoLayoutEffect(() => {
    if (!pending.current) return;
    const el = lostRef.current();
    if (!el) return;
    pending.current = false;
    el.focus();
  });
  const handlers = {
    onFocus: () => { inside.current = true; },
    onBlur: (e: FocusEvent<HTMLElement>) => {
      const to = e.relatedTarget as Node | null;
      if (to && !e.currentTarget.contains(to)) inside.current = false;
    },
  };
  return handlers;
}

export function CollapsiblePane({
  label, pane, children, side = 'right', paneWidth = 320, collapseBelow = PANE_COLLAPSE_BELOW, persistKey, defaultOpen = true, className = '',
}: CollapsiblePaneProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const collapsed = useContainerBelow(rootRef, collapseBelow);
  const [shown, setShown] = usePersistedOpen(persistKey, defaultOpen);
  const Icon = side === 'left' ? PanelLeft : PanelRight;
  // Focus follows the control that replaced the one just pressed.
  const moved = useRef<'show' | 'hide' | null>(null);
  const showRef = useRef<HTMLButtonElement>(null);
  const hideRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (moved.current === 'hide') showRef.current?.focus();
    if (moved.current === 'show') hideRef.current?.focus();
    moved.current = null;
  }, [shown]);
  // A pane that docks while its drawer is open stays open, docked.
  const [sheetOpen, setSheetOpen] = useState(false);
  useIsoLayoutEffect(() => {
    if (collapsed || !sheetOpen) return;
    setSheetOpen(false);
    setShown(true);
  }, [collapsed, sheetOpen, setShown]);
  const focus = usePaneFormFocus(collapsed, () => (collapsed
    ? rootRef.current?.querySelector<HTMLElement>('[data-pane-sheet] button')
    : shown ? hideRef.current : showRef.current));
  return (
    <div ref={rootRef} className={`strata-cpane ${className}`.trim()} data-side={side} data-collapsed={collapsed || undefined} {...focus}>
      <div className="strata-cpane__main">
        {collapsed && <PaneSheet label={label} side={side} open={sheetOpen} onOpenChange={setSheetOpen}>{pane}</PaneSheet>}
        {!collapsed && !shown && (
          <div className="strata-cpane__bar" data-side={side}>
            <Button ref={showRef} size="sm" variant="secondary" aria-expanded={false} onClick={() => { moved.current = 'show'; setShown(true); }}>
              <Icon aria-hidden className="h-4 w-4" />{label}
            </Button>
          </div>
        )}
        {children}
      </div>
      {!collapsed && shown && (
        <section className="strata-cpane__pane" aria-label={label} style={{ width: paneWidth }}>
          <div className="strata-cpane__head">
            <span className="strata-cpane__title">{label}</span>
            <Button ref={hideRef} variant="ghost" size="icon-sm" aria-label={`Hide ${label}`} aria-expanded onClick={() => { moved.current = 'hide'; setShown(false); }}>
              <X aria-hidden className="h-4 w-4" />
            </Button>
          </div>
          <div className="strata-cpane__body">{pane}</div>
        </section>
      )}
    </div>
  );
}
