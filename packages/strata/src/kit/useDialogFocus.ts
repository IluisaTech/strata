/**
 * The focus contract every overlay owes a keyboard user. `Dialog` and `Drawer`
 * both call it, so the logic lives once.
 *
 * Order matters: a child's `autoFocus` runs before the parent's open effect,
 * so the opener is captured before that, never from `document.activeElement`
 * on open (which would be the dialog's own field, and "restoring" focus to it
 * on close would drop focus on `<body>`).
 *
 * Guarantees, when `open`:
 *   - focus moves into the panel, onto a Tab stop,
 *   - Tab and Shift+Tab cycle inside it, over the stops the browser would use,
 *   - the page outside a modal panel is `inert`, live regions included, and
 *     stays so as the page changes behind it; what a live region behind it
 *     says is said through the kit's announcer (`announce.ts`),
 *   - Escape asks the owner to close, unless a popup opened over it (a list,
 *     a menu, a popover: `usePopupLayer`) or a modal over it holds the key,
 *   - Tab is the top modal's only, also when it was opened from a popover,
 *   - on close focus returns to whatever was focused outside, if it is still
 *     on the page; else to the modal still open under it; else to `main`.
 *     A modal closed under another hands its opener to the one above.
 *
 * Body scroll is frozen by default (a modal dialog); a surface that wants the
 * page behind it to stay scrollable passes `lockScroll: false`.
 */
import { useEffect, useRef, type RefObject } from 'react';
import { ANNOUNCER, announce, announcerRoot, type Politeness } from './announce';

/** Elements a keyboard user can reach, in document order. */
export const FOCUSABLE = [
  'a[href]', 'button:not([disabled])', 'input:not([disabled])',
  'select:not([disabled])', 'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(',');

let dialogIdCounter = 0;

/**
 * Anything that can take focus; `tabStops` narrows it to what Tab reaches.
 * A roving-tabindex widget's other items (`tabindex="-1"`) and a radio group's
 * other radios match here and are dropped there.
 */
const CANDIDATES = [
  'a[href]', 'button', 'input', 'select', 'textarea', 'summary', 'iframe',
  'audio[controls]', 'video[controls]', '[contenteditable]:not([contenteditable="false"])', '[tabindex]',
].join(',');

/**
 * The elements Tab stops on inside `root`, in document order: what the browser
 * itself would step through, not everything that can take focus.
 *
 *  - `tabIndex >= 0`: a Toolbar's or a SegmentedControl's other items
 *    (`tabindex="-1"`) are left out, so their one stop is the item that holds it;
 *  - not disabled, not inside `hidden`, `inert` or `aria-hidden="true"`, not
 *    `visibility: hidden`, and rendered (it has a box), where the document has layout;
 *  - a native radio group is one stop: its checked radio, or its first when
 *    none is checked.
 */
export function tabStops(root: HTMLElement | null | undefined): HTMLElement[] {
  if (!root) return [];
  // A document with no layout (a test DOM) gives every element an empty box; the check is skipped there.
  const laidOut = root.getClientRects().length > 0;
  const radios = new Map<string, HTMLInputElement[]>();
  const out: HTMLElement[] = [];
  for (const el of Array.from(root.querySelectorAll<HTMLElement>(CANDIDATES))) {
    if (el.tabIndex < 0 || el.matches(':disabled')) continue;
    if (el instanceof HTMLInputElement && el.type === 'hidden') continue;
    if (el.closest('[hidden], [inert], [aria-hidden="true"]')) continue;
    if (laidOut && el.getClientRects().length === 0) continue;
    if (typeof getComputedStyle === 'function' && getComputedStyle(el).visibility === 'hidden') continue;
    if (el instanceof HTMLInputElement && el.type === 'radio' && el.name) {
      const key = `${el.form ? 'f' : ''}${el.name}`;
      const group = radios.get(key);
      if (group) { group.push(el); continue; }
      radios.set(key, [el]);
    }
    out.push(el);
  }
  // Each group sits at its first radio's place; the stop is its checked radio.
  return out.map((el) => {
    if (!(el instanceof HTMLInputElement) || el.type !== 'radio' || !el.name) return el;
    const group = radios.get(`${el.form ? 'f' : ''}${el.name}`) ?? [el];
    return group.find((r) => r.checked) ?? group[0];
  });
}

/** The stop a radio stands for: its group's checked radio (Tab leaves a radio group from any of its radios). */
function stopFor(el: HTMLElement, stops: HTMLElement[]): HTMLElement {
  if (!(el instanceof HTMLInputElement) || el.type !== 'radio' || !el.name) return el;
  return stops.find((s) => s instanceof HTMLInputElement && s.type === 'radio' && s.name === el.name && s.form === el.form) ?? el;
}

/**
 * The next (or previous) Tab stop inside `panel` from `from`, wrapping at the
 * ends. From the panel itself, or from something inside it that is not a stop
 * (an item of a roving group with `tabindex="-1"`), it is the first stop after
 * (before) it in document order.
 */
export function nextTabStop(panel: HTMLElement, from: Element | null, back: boolean): HTMLElement | null {
  const stops = tabStops(panel);
  if (!stops.length) return null;
  const at = from && from !== panel && panel.contains(from) ? stopFor(from as HTMLElement, stops) : null;
  const i = at ? stops.indexOf(at) : -1;
  if (i >= 0) return stops[(i + (back ? -1 : 1) + stops.length) % stops.length];
  if (at) {
    const found = back
      ? stops.filter((s) => at.compareDocumentPosition(s) & Node.DOCUMENT_POSITION_PRECEDING && !s.contains(at)).pop()
      : stops.find((s) => at.compareDocumentPosition(s) & Node.DOCUMENT_POSITION_FOLLOWING);
    if (found) return found;
  }
  return back ? stops[stops.length - 1] : stops[0];
}

/**
 * Where focus goes when an overlay opens: an element marked `data-autofocus`,
 * else the first Tab stop in the body (`data-dialog-body`), else the first
 * Tab stop that is not a close button — and only then the panel itself.
 * Never the header's Close button first, where a space bar meant for a title
 * field would close the panel. Close stays reachable by Escape and is the last
 * stop in the Tab cycle. A Tab stop, not any focusable: a SegmentedControl
 * opens on its selected segment, a Toolbar on its current item, a radio group
 * on its checked radio.
 */
export function initialFocusTarget(panel: HTMLElement | null | undefined): HTMLElement | null {
  if (!panel) return null;
  const marked = panel.querySelector<HTMLElement>('[data-autofocus]');
  if (marked) return marked;
  const body = panel.querySelector<HTMLElement>('[data-dialog-body]');
  const inBody = tabStops(body)[0];
  if (inBody) return inBody;
  return tabStops(panel).find((el) => !el.closest('[data-dialog-close]')) ?? null;
}

/**
 * Elements made `inert` by an open modal, with how many open modals hold each:
 * a modal opened over another keeps what the first one set, and the page comes
 * back only when the last one closes.
 */
const inertHeld = new Map<Element, number>();

/**
 * The value the kit writes for `inert`. Only for a person reading the DOM: who owns an `inert` is decided
 * by identity, never by its value (`kitInert`), so a page that writes `inert="inert"` too is still the page.
 */
const KIT_INERT = 'inert';

/** Every open modal's inert watch, so a write the kit makes is never read back as the page's. */
interface InertWatch { observer: MutationObserver; take: (records: MutationRecord[]) => void }
const inertWatches = new Set<InertWatch>();

/**
 * The one way the kit writes `inert` on the page behind a modal. Each watch first takes what the page did
 * up to now, then the kit writes, then each watch drops the records of that write. So every record a watch
 * reads is the page's own, whatever value it wrote (`""`, `"inert"`, `el.inert = true`).
 *
 * Not observable: `toggleAttribute('inert', true)` on an element the kit already made inert changes
 * nothing in the DOM, so no record is made, and the release frees it.
 */
function kitInert(el: Element, on: boolean) {
  drainWatches();
  if (on) el.setAttribute('inert', KIT_INERT); else el.removeAttribute('inert');
  for (const w of inertWatches) w.observer.takeRecords();
}

/** Each open modal's watch reads what the page did up to now, before the kit acts on the page. */
function drainWatches() {
  for (const w of Array.from(inertWatches)) {
    const pending = w.observer.takeRecords();
    if (pending.length) w.take(pending);
  }
}

/** Test helper: how many elements an open modal holds inert (0 when none is open). */
export function __kitInertCount(): number {
  return inertHeld.size;
}

/** A live region: what changes in one behind a modal is said through the announcer instead. */
const LIVE = '[aria-live], [role="status"], [role="alert"], [role="log"]';

/** Never marked: they hold no content a person reads or reaches. */
const SKIP_TAGS = /^(SCRIPT|STYLE|LINK|TEMPLATE|NOSCRIPT)$/;

/** A layer: a popover (a menu, a picker) or a modal's panel. */
const OVER = '[data-popover-layer], [aria-modal="true"]';

/** The roots of the layers on the page: a popover's panel, and a modal's overlay (its scrim and panel). */
function layerRoots(): Element[] {
  return Array.from(document.querySelectorAll(OVER), (el) => (el.matches('[aria-modal="true"]') ? el.parentElement ?? el : el));
}

/**
 * Makes everything outside `overlay` inert (what `<dialog>.showModal()` does
 * to the page): no focus, no pointer, no reading. Walks down from `<body>`
 * through the ancestors of the overlay and marks every other branch, live
 * regions included, so an overlay rendered deep inside the app works like a
 * portalled one. Only the kit's announcer (`announce.ts`) stays live, and it
 * holds text, never a control.
 *
 * While the modal is open, a `MutationObserver` keeps it so: a branch added
 * later beside the overlay or one of its ancestors (a route rendered behind
 * it after browser Back, a toast region, content that loads late) is marked
 * too, and so is an element whose `inert` the page takes off.
 *
 * A layer opened over this one (a popover, a modal, a confirm: any layer that
 * was not on the page when this one opened) is never marked, nor anything in
 * it, wherever it is rendered: portalled to `<body>`, or inline in the page
 * beside this one. The branch that holds it is walked instead. So when the
 * top of three modals closes, the one under it is live again.
 *
 * An element the page made inert itself is left alone: one that was inert
 * before the modal opened, and one the page makes inert while it is open
 * (a sidebar collapsed behind the dialog), whatever value it writes. The kit's
 * own writes go through `kitInert`, so any write the watch sees is the page's,
 * and it hands the element back: the release leaves it inert. Returns the release.
 */
function inertOutside(overlay: Element): () => void {
  announcerRoot();
  // The modals under this one see it arrive first: one rendered in a branch they made inert frees it now,
  // before this one takes focus (`consider`).
  drainWatches();
  const marked: Element[] = [];
  /**
   * Branches marked around a layer over this one instead of whole (they held it). Once that layer has
   * gone, each is marked whole again (`rejoin`): a branch left live around inert children is still a
   * place focus can land (a `main` given `tabindex="-1"`).
   */
  const splitBranches = new Set<Element>();
  // The layers on the page when this modal opened are under it; one that appears later is over it.
  const under = new Set(layerRoots());
  const overRoots = () => layerRoots().filter((r) => !under.has(r) && !r.contains(overlay) && !overlay.contains(r));
  /** Is (or is inside) a layer opened over this modal. */
  const inOver = (el: Element, roots = overRoots()) => roots.some((r) => r.contains(el));
  const mark = (el: Element) => {
    const n = inertHeld.get(el) ?? 0;
    if (n === 0 && el.hasAttribute('inert')) return;
    inertHeld.set(el, n + 1);
    if (n === 0) kitInert(el, true);
    marked.push(el);
  };
  /** The page wrote `inert` on an element this modal marked (or a layer over it is now there): it is not this modal's any more. */
  const handBack = (el: Element) => {
    let mine = 0;
    for (let i = marked.length - 1; i >= 0; i--) if (marked[i] === el) { marked.splice(i, 1); mine++; }
    const n = (inertHeld.get(el) ?? mine) - mine;
    if (n > 0) inertHeld.set(el, n); else inertHeld.delete(el);
  };
  const walk = (parent: Element, roots = overRoots()) => {
    for (const child of Array.from(parent.children)) {
      if (child === overlay || child.hasAttribute(ANNOUNCER) || SKIP_TAGS.test(child.tagName)) continue;
      if (child.contains(overlay)) { walk(child, roots); continue; }
      // A layer over this one, or something in it: never this modal's to mark.
      if (roots.some((r) => r.contains(child))) continue;
      // Holds a layer over this one (an inline modal beside it in the page): mark around it.
      if (roots.some((r) => child.contains(r))) { splitBranches.add(child); walk(child, roots); continue; }
      mark(child);
    }
  };
  walk(document.body);

  /** `el` or an ancestor is inert, held by this modal or written by the page. */
  const coveredFor = (el: Element) => {
    for (let a: Element | null = el; a; a = a.parentElement) {
      if (a.hasAttribute('inert') && (marked.includes(a) || !inertHeld.has(a))) return true;
    }
    return false;
  };

  /**
   * A layer over this one came into a branch this modal made inert whole (a modal rendered in the page,
   * opened from a drawer portalled beside it): the branch is freed and walked, so only what is around the
   * new layer stays inert.
   */
  const split = (el: Element, roots: Element[]) => {
    let m: Element | null = null;
    for (let e = el.parentElement; e && e !== document.body; e = e.parentElement) if (marked.includes(e)) m = e;
    if (!m) return;
    const at = marked.indexOf(m);
    marked.splice(at, 1);
    const n = (inertHeld.get(m) ?? 1) - 1;
    if (n > 0) inertHeld.set(m, n); else { inertHeld.delete(m); kitInert(m, false); }
    splitBranches.add(m);
    walk(m, roots);
  };

  /** Lets go of what this modal holds inside `branch` (not `branch` itself). */
  const releaseInside = (branch: Element) => {
    for (let i = marked.length - 1; i >= 0; i--) {
      const el = marked[i];
      if (el === branch || !branch.contains(el)) continue;
      marked.splice(i, 1);
      const n = (inertHeld.get(el) ?? 1) - 1;
      if (n > 0) inertHeld.set(el, n); else { inertHeld.delete(el); kitInert(el, false); }
    }
  };

  /** A layer over this one has gone: each branch marked around it is marked whole again. */
  const rejoin = () => {
    if (!splitBranches.size) return;
    const roots = overRoots();
    for (const b of Array.from(splitBranches)) {
      if (!splitBranches.has(b)) continue;
      if (!b.isConnected || b.hasAttribute('inert')) { splitBranches.delete(b); continue; }
      if (b.contains(overlay) || roots.some((r) => b.contains(r) || r.contains(b))) continue;
      for (const inner of Array.from(splitBranches)) if (inner !== b && b.contains(inner)) splitBranches.delete(inner);
      splitBranches.delete(b);
      releaseInside(b);
      mark(b);
    }
  };

  /** An element that came into the page (or lost its `inert`) while the modal is open. */
  const consider = (el: Element) => {
    const parent = el.parentElement;
    if (!parent || !el.isConnected || SKIP_TAGS.test(el.tagName) || overlay.contains(el)) return;
    if (el.contains(overlay)) { walk(el); return; }
    if (el.hasAttribute(ANNOUNCER) || parent.closest(`[${ANNOUNCER}]`)) return;
    const roots = overRoots();
    const layer = inOver(el, roots) || roots.some((r) => el.contains(r));
    if (layer && parent.closest('[inert]')) { split(el, roots); return; }
    // Under a branch this modal holds inert, or the page does: it is inert with it. Not under one only
    // another modal holds: that one may close first (a confirm over this drawer).
    if (coveredFor(parent)) return;
    // A layer opened over this modal (a menu's rows, a confirm), or something in it.
    if (inOver(el, roots)) return;
    if (roots.some((r) => el.contains(r))) { splitBranches.add(el); walk(el, roots); return; }
    mark(el);
  };
  const take = (records: MutationRecord[]) => {
    for (const r of records) {
      if (r.type === 'attributes') {
        // The page's write (the kit's own are never read: `kitInert`). Read from the element as it is now:
        // a batch can hold the page taking it off and putting it back.
        const el = r.target as Element;
        if (!el.isConnected) continue;
        const mine = marked.includes(el);
        if (el.hasAttribute('inert')) { if (mine) handBack(el); continue; }
        if (!mine) { consider(el); continue; }
        // Taken off an element this modal marked: a layer opened over this one (a Sheet) is not this
        // modal's; anything else is put back, and still freed on close.
        if (inOver(el)) handBack(el); else kitInert(el, true);
        continue;
      }
      for (const node of Array.from(r.addedNodes)) if (node.nodeType === 1) consider(node as Element);
    }
    if (records.some((r) => r.removedNodes.length)) rejoin();
  };
  const watch: InertWatch | null = typeof MutationObserver === 'function' ? { observer: new MutationObserver((records) => take(records)), take } : null;
  if (watch) {
    watch.observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['inert'] });
    inertWatches.add(watch);
  }
  startMirror();

  return () => {
    if (watch) {
      // What the page did up to now is read first, so inert it wrote is handed back before the release.
      const pending = watch.observer.takeRecords();
      if (pending.length) take(pending);
      watch.observer.disconnect();
      inertWatches.delete(watch);
    }
    stopMirror();
    for (const el of marked) {
      const n = (inertHeld.get(el) ?? 1) - 1;
      if (n > 0) { inertHeld.set(el, n); continue; }
      inertHeld.delete(el);
      kitInert(el, false);
    }
  };
}

/**
 * While any modal is open, text that changes in a live region behind it (now
 * inert, so not read) is said through the announcer: a toast, a route
 * announcement, a log line, an error. One observer for all open modals, so a
 * change is said once.
 */
let mirrorUsers = 0;
let mirror: MutationObserver | null = null;

function politenessOf(region: Element): Politeness | null {
  const live = region.getAttribute('aria-live');
  if (live === 'off') return null;
  if (live === 'assertive' || live === 'polite') return live;
  return region.getAttribute('role') === 'alert' ? 'assertive' : 'polite';
}

/** Whether a region is read whole when it changes: `status` and `alert` are atomic by default, `log` is not. */
function atomic(region: Element): boolean {
  const a = region.getAttribute('aria-atomic');
  if (a) return a === 'true';
  return /^(status|alert)$/.test(region.getAttribute('role') ?? '');
}

/** A control in a live region: its label is not part of what the region says ("Retry"). */
const CONTROL = 'button, input, select, textarea, [role="button"], [role="checkbox"], [role="switch"], [role="menuitem"], [role="tab"], [role="option"], [role="slider"], [role="combobox"]';

/**
 * What a live region (or a node added to one) says: its text without the labels of the controls in
 * it and without what is hidden, text nodes joined by spaces ("The list failed to load", not
 * "The list failed to loadRetry").
 */
function spokenText(node: Node): string {
  const out: string[] = [];
  const visit = (n: Node) => {
    if (n.nodeType === 3) { out.push(n.textContent ?? ''); return; }
    if (n.nodeType !== 1) return;
    const e = n as Element;
    if (e.matches(CONTROL) || e.matches('[aria-hidden="true"], [hidden]') || SKIP_TAGS.test(e.tagName)) return;
    for (const c of Array.from(e.childNodes)) visit(c);
  };
  visit(node);
  return out.join(' ').replace(/\s+/g, ' ').replace(/\s+([.,;:!?])/g, '$1').trim();
}

function forward(records: MutationRecord[]) {
  const whole = new Set<Element>();
  const parts: { region: Element; text: string }[] = [];
  for (const r of records) {
    const el = r.target.nodeType === 1 ? (r.target as Element) : r.target.parentElement;
    // The announcer's own text is never forwarded: if anything made it inert, saying it again would loop.
    if (!el?.isConnected || !el.closest('[inert]') || el.closest(`[aria-hidden="true"], [aria-busy="true"], [${ANNOUNCER}]`)) continue;
    const region = el.closest(LIVE);
    if (region?.closest('[inert]')) {
      if (atomic(region)) whole.add(region);
      else if (r.type === 'characterData') { if (!r.target.parentElement?.closest(CONTROL)) parts.push({ region, text: r.target.textContent ?? '' }); }
      else for (const n of Array.from(r.addedNodes)) parts.push({ region, text: spokenText(n) });
      continue;
    }
    // A live region mounted behind the modal with its text already in it (an error that appeared).
    if (r.type === 'childList') {
      for (const n of Array.from(r.addedNodes)) {
        if (n.nodeType !== 1) continue;
        const e = n as Element;
        for (const reg of [e, ...Array.from(e.querySelectorAll(LIVE))]) if (reg.matches(LIVE) && !reg.closest('[aria-hidden="true"]')) whole.add(reg);
      }
    }
  }
  const said: Record<Politeness, string[]> = { polite: [], assertive: [] };
  for (const region of whole) parts.push({ region, text: spokenText(region) });
  for (const { region, text } of parts) {
    const how = politenessOf(region);
    const t = text.replace(/\s+/g, ' ').trim();
    if (how && t && !said[how].includes(t)) said[how].push(t);
  }
  for (const how of ['polite', 'assertive'] as const) if (said[how].length) announce(said[how].join(' '), how);
}

function startMirror() {
  mirrorUsers++;
  if (mirror || typeof MutationObserver !== 'function') return;
  mirror = new MutationObserver(forward);
  mirror.observe(document.body, { childList: true, subtree: true, characterData: true });
}

function stopMirror() {
  mirrorUsers = Math.max(0, mirrorUsers - 1);
  if (mirrorUsers || !mirror) return;
  // What changed in the moment before the last modal closed is still said.
  forward(mirror.takeRecords());
  mirror.disconnect();
  mirror = null;
}

/**
 * The layers that are open, innermost last: modals (a Dialog, a Drawer, a
 * Sheet) and the popups opened from them (a Popover, a Menu, a Listbox, a
 * SearchSelect, a context menu). A Tooltip is not a layer: it holds nothing
 * to close on its own, so Escape there is the modal's.
 *
 * Escape must close the **innermost** layer and only that one. Every open
 * modal registers a capture-phase `keydown` listener on `document`; with
 * `stopPropagation()` alone the one that fires is the one registered
 * **first** — the outermost — so Escape on a confirm opened from a drawer
 * would close the drawer and leave the confirm up. A popup opened over a
 * modal is a layer too: Escape in a Listbox inside a dialog closes the list,
 * and the dialog stays.
 *
 * A stack rather than a z-index comparison because it is the honest model: the
 * last thing opened is the thing Escape means.
 */
interface Layer {
  kind: 'modal' | 'popup';
  /** A popup: whether a key on this target is its own (its trigger, its panel). */
  owns?: (target: Node) => boolean;
  /** A modal: its panel. */
  panel?: RefObject<HTMLElement | null>;
  /** A modal: where focus goes when it closes. */
  restore?: { current: HTMLElement | null };
}
const overlayStack: Layer[] = [];

/** Test helper: is anything still on the stack? */
export function __openOverlayCount(): number {
  return overlayStack.length;
}

/**
 * Registers an open popup (a menu, a list, a popover) as a layer, so a modal
 * it sits in leaves Escape to it: the popup closes, and the modal stays.
 * `owns` says whether a key's target is the popup's own (its trigger or its
 * panel). Returns `isTop()`: whether it is the innermost open layer.
 */
export function usePopupLayer(open: boolean, owns: (target: Node) => boolean): () => boolean {
  const ownsRef = useRef(owns);
  ownsRef.current = owns;
  const layer = useRef<Layer>({ kind: 'popup', owns: (t) => ownsRef.current(t) }).current;
  useEffect(() => {
    if (!open) return;
    overlayStack.push(layer);
    return () => {
      const at = overlayStack.lastIndexOf(layer);
      if (at >= 0) overlayStack.splice(at, 1);
    };
  }, [open, layer]);
  // Whether this popup is the innermost layer: a popup's own `document` Escape listener acts only
  // then, so Escape in a menu inside a dialog opened from a popover closes the menu, not the popover.
  return useRef(() => overlayStack[overlayStack.length - 1] === layer || !overlayStack.includes(layer)).current;
}

/** The innermost open modal. */
function topModal(): Layer | undefined {
  for (let i = overlayStack.length - 1; i >= 0; i--) if (overlayStack[i].kind === 'modal') return overlayStack[i];
  return undefined;
}

/**
 * Focus into an open modal: its first stop, else its panel. Says whether focus arrived: a panel that is
 * gone or inert takes none (a browser leaves it on `<body>`), and the caller tries the next one down.
 */
function focusInto(layer: Layer | undefined): boolean {
  const panel = layer?.panel?.current;
  if (!panel?.isConnected || panel.closest('[inert]')) return false;
  (initialFocusTarget(panel) ?? panel).focus();
  const at = document.activeElement;
  return !!at && panel.contains(at) && !at.closest('[inert]');
}

/**
 * Puts focus back when a modal closes: on `target` when it is still on the
 * page and reachable; else in the modal still open under this one; else on
 * `main` (made focusable for it). Never on `<body>`, which sends a keyboard
 * user back to the top of the document.
 */
function land(target: HTMLElement | null, closing: Layer, how: { preventScroll?: boolean; scroll?: boolean } = {}) {
  // Focus was on the page itself when the modal opened (a confirm called from code): not a place to go back to.
  const page = target === document.body || target === document.documentElement;
  if (target?.isConnected && !page && !target.closest('[inert]')) {
    target.focus?.(how.preventScroll ? { preventScroll: true } : undefined);
    if (document.activeElement === target) {
      if (how.scroll) target.scrollIntoView?.({ block: 'nearest' });
      return;
    }
  }
  // The modal just under this one, else the next one down: never a panel focus does not reach. One
  // still on the stack whose panel is gone closes in this same commit (this one was nested in it): its own
  // close puts focus back, after this one, once its inert is off.
  const below = overlayStack.filter((l) => l.kind === 'modal' && l !== closing);
  for (let i = below.length - 1; i >= 0; i--) {
    if (!below[i].panel?.current?.isConnected) return;
    if (focusInto(below[i])) return;
  }
  const main = document.querySelector<HTMLElement>('main');
  if (!main) {
    // No main landmark: the first stop on the page, which is not <body>.
    tabStops(document.body).find((el) => !el.closest('[inert]'))?.focus(how.preventScroll ? { preventScroll: true } : undefined);
    return;
  }
  if (!main.hasAttribute('tabindex')) main.setAttribute('tabindex', '-1');
  main.focus({ preventScroll: true });
  if (how.scroll) main.scrollIntoView?.({ block: 'nearest' });
}

/** A stable id for `aria-labelledby`, unique per mounted overlay. */
export function useDialogTitleId(prefix = 'dialog-title'): string {
  return useRef(`${prefix}-${++dialogIdCounter}`).current;
}

export function useDialogFocus({
  open,
  panelRef,
  onClose,
  lockScroll = true,
  returnFocus,
}: {
  open: boolean;
  panelRef: RefObject<HTMLElement | null>;
  onClose: () => void;
  lockScroll?: boolean;
  /**
   * Where focus goes on close when the element that opened the overlay may be gone
   * or moved by the action taken in it (a card moved to another column, an
   * archived card). Called one frame after close, so the caller's update has
   * committed; when it returns null (or a detached node), focus falls back to
   * the tracked element, then `main` — never `<body>`.
   */
  returnFocus?: () => HTMLElement | null;
}) {
  const restoreFocusTo = useRef<HTMLElement | null>(null);
  // What had focus when this overlay first rendered: before any child's `autoFocus`
  // (applied during commit) can move it inside. Read once; the seed below uses it
  // only when focus is already inside the overlay by the time effects run.
  const focusAtRender = useRef<HTMLElement | null | undefined>(undefined);
  if (focusAtRender.current === undefined) {
    focusAtRender.current = typeof document === 'undefined' ? null : (document.activeElement as HTMLElement | null);
  }
  const returnFocusRef = useRef(returnFocus);
  returnFocusRef.current = returnFocus;
  // Held in a ref, like `returnFocus`: an inline `onClose={() => setOpen(false)}` is a new function on
  // every render, and the layer effect below must not run again for it. Running again would take this
  // modal off the stack and push it back on top, over a popup or a modal opened over it.
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  // Set during render, so a child's `autoFocus` in the commit already sees it open.
  const openRef = useRef(open);
  openRef.current = open;

  // Track the last thing focused *outside* this overlay, continuously.
  //
  // The obvious version — read `document.activeElement` inside the `open`
  // effect — is wrong, and wrong in a way only a real browser walking a real
  // form shows. React applies a child's `autoFocus` during the commit phase,
  // before any parent effect runs, so by the time the open effect looks, the
  // answer is already the overlay's own first field. Closing would then
  // "restore" focus to a node React has just detached and the browser would
  // drop focus on `<body>`. A `focusin` listener that ignores anything inside a dialog is
  // immune to the ordering entirely.
  useEffect(() => {
    function onFocusIn(e: FocusEvent) {
      const target = e.target as HTMLElement | null;
      // `closest('[role="dialog"]')` rather than `panelRef.current.contains`:
      // React attaches refs child-first in the layout phase, and a child's
      // `autoFocus` fires in that same phase *before* this panel's ref is
      // assigned — so the ref is still null at the one moment it would matter.
      // A popover panel is portalled to <body>; focus inside one is not
      // "outside" the dialog it was opened from.
      // While this overlay is closed nothing is skipped: a button in a popover that opens
      // this dialog (Share › Invite people), or in the modal it opens over ("Edit" in a
      // dialog), is what focus goes back to.
      if (!target || (openRef.current && target.closest('[role="dialog"], [data-popover-layer]'))) return;
      restoreFocusTo.current = target;
    }
    if (!restoreFocusTo.current) {
      const now = document.activeElement as HTMLElement | null;
      // A dialog born open whose field has `autoFocus` already holds focus here. A popover's panel is a
      // `role="dialog"` too, but focus in one is where this overlay was opened from (a confirm queued
      // behind another one opened from a popover comes up as focus goes back there), not stolen.
      const holder = now?.closest('[role="dialog"]');
      const stolen = !!now && (!!panelRef.current?.contains(now) || (!!holder && !holder.closest('[data-popover-layer]')));
      restoreFocusTo.current = stolen ? (focusAtRender.current ?? null) : now;
    }
    document.addEventListener('focusin', onFocusIn);
    return () => document.removeEventListener('focusin', onFocusIn);
  }, []);

  // The page behind a modal is inert while it is open, as `<dialog>.showModal()`
  // makes it: focus, a pointer and a screen reader's virtual cursor cannot reach
  // it. Declared before the focus effect, so on close the page is live again
  // before focus is put back on it. The overlay is the panel's parent (the
  // scrim and the panel together), so a click on the scrim still closes it.
  useEffect(() => {
    const panel = panelRef.current;
    if (!open || !panel || panel.getAttribute('aria-modal') !== 'true') return;
    return inertOutside(panel.parentElement ?? panel);
  }, [open, panelRef]);

  // This overlay's place on the layer stack, with what it returns focus to.
  const me = useRef<Layer>({ kind: 'modal', panel: panelRef, restore: restoreFocusTo }).current;

  // Move focus in on open, and put it back on the way out.
  useEffect(() => {
    if (!open) return;
    const panel = panelRef.current;
    (initialFocusTarget(panel) ?? panel)?.focus();
    return () => {
      const target = restoreFocusTo.current;
      // Closed under another modal (out of order): focus stays in the one above. Whatever that one
      // would give focus back to inside this panel, which is gone now, becomes what this one gives
      // it back to, so closing it later lands on this one's trigger, never on <body>.
      const at = overlayStack.indexOf(me);
      const above = at >= 0 ? overlayStack.slice(at + 1).filter((l) => l.kind === 'modal') : [];
      if (above.length) {
        for (const l of above) {
          const r = l.restore!.current;
          if (!r?.isConnected || (panel && panel.contains(r))) l.restore!.current = target;
        }
        const a = document.activeElement;
        if (!a || a === document.body || !a.isConnected || (panel && panel.contains(a))) {
          for (let i = above.length - 1; i >= 0; i--) if (focusInto(above[i])) break;
        }
        return;
      }
      const chosen = returnFocusRef.current;
      if (!chosen) {
        land(target, me);
        return;
      }
      const later = () => {
        let el: HTMLElement | null = null;
        try { el = chosen(); } catch { el = null; }
        land(el?.isConnected ? el : target, me, { preventScroll: true, scroll: true });
      };
      if (typeof requestAnimationFrame === 'function') requestAnimationFrame(later); else later();
    };
  }, [open, panelRef, me]);

  // Escape closes the innermost layer; Tab cycles within the innermost modal.
  useEffect(() => {
    if (!open) return;
    overlayStack.push(me);
    function onEscape(e: KeyboardEvent) {
      if (e.key !== 'Escape') return;
      // Only the innermost layer answers. Everything open registers a capture listener on
      // `document`, and without this the *outermost* one would win (see `overlayStack`). A modal
      // opened over this one answers for itself; a popup opened over it (a Listbox, a Menu, a
      // Popover, a SearchSelect) closes itself when the key is its own, and this modal stays.
      const at = overlayStack.indexOf(me);
      if (at < 0) return;
      for (const l of overlayStack.slice(at + 1)) {
        if (l.kind === 'modal') return;
        if (e.target instanceof Node && l.owns?.(e.target)) return;
      }
      e.stopPropagation();
      onCloseRef.current();
    }
    // Tab is handled after the panel's own controls have seen it (the bubble
    // phase): a control that takes Tab for itself prevents it, and a Popover
    // opened from the panel moves Tab into its own layer before this runs.
    function onTab(e: KeyboardEvent) {
      if (e.key !== 'Tab' || e.defaultPrevented || e.ctrlKey || e.altKey || e.metaKey) return;
      // Only the innermost modal traps: an outer one would see focus in the
      // inner (portalled) panel as "outside" and pull it back.
      if (topModal() !== me) return;
      const panel = panelRef.current;
      if (!panel) return;
      const active = document.activeElement as HTMLElement | null;
      // A popover opened from the panel is portalled to <body> and owns its Tab. A dialog opened
      // from a popover sits inside the popover's panel and owns Tab itself: its stops are its own.
      if (active?.closest('[data-popover-layer]') && !panel.contains(active)) return;
      // Every Tab is stepped here, from where focus is, over the stops the
      // browser would use (`tabStops`). Waiting for focus to sit on a computed
      // first or last element is not enough: a Toolbar's or a radio group's
      // stop is not the first focusable element in it, and the browser would
      // tab out of the panel from there. Nothing to reach: focus stays on the
      // panel itself (it takes focus).
      e.preventDefault();
      (nextTabStop(panel, active, e.shiftKey) ?? panel).focus();
    }
    document.addEventListener('keydown', onEscape, true);
    document.addEventListener('keydown', onTab);
    return () => {
      document.removeEventListener('keydown', onEscape, true);
      document.removeEventListener('keydown', onTab);
      const at = overlayStack.lastIndexOf(me);
      if (at >= 0) overlayStack.splice(at, 1);
    };
    // Pushed once per open and popped once per close: nothing that changes from render to render is here.
  }, [open, panelRef, me]);

  // Freeze the page behind the overlay so a scroll gesture does not move it.
  useEffect(() => {
    if (!open || !lockScroll) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = previous; };
  }, [open, lockScroll]);
}
