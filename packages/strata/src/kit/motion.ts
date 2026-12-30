/**
 * The kit's motion system, the script half (`motion.css` is the sheet half).
 *
 * Four durations and four curves, the same values as the `--duration-*` and
 * `--ease-*` tokens: an entrance decelerates (`enter`), an exit accelerates
 * (`exit`) and is one step shorter than the entrance, something changing
 * place uses `move`, and an action with gravity (an error, a destructive
 * confirm, a success) uses `emphasis`, which never overshoots.
 *
 * Entrances are CSS (`data-motion` in `motion.css`), so a pixel test that
 * finishes `document.getAnimations()` or runs with reduced motion sees the
 * settled frame. Exits are drawn by a *ghost*: an inert, `aria-hidden`
 * picture of the surface that just closed, faded out where it was and
 * removed. The real surface is gone at once, so focus, the accessibility
 * tree and the next press never wait for an animation.
 *
 * Motion is off when the system asks (`prefers-reduced-motion: reduce`) or
 * when the app does (`setKitMotion('reduce')`, or `KitConfig.motion`): the
 * sheet then cuts every animation to a frame and no ghost is drawn.
 */
import { useLayoutEffect, useRef, useSyncExternalStore } from 'react';

/** The motion tokens' durations, in ms (`--duration-*`). */
export const DURATION = { instant: 80, quick: 120, standard: 200, deliberate: 320 } as const;

/** The motion tokens' curves (`--ease-*`). */
export const EASE = {
  enter: 'cubic-bezier(.2, .8, .2, 1)',
  exit: 'cubic-bezier(.4, 0, 1, 1)',
  move: 'cubic-bezier(.2, 0, 0, 1)',
  emphasis: 'cubic-bezier(.05, .7, .1, 1)',
} as const;

/** The attribute the kit's own setting writes on `<html>`. */
export const MOTION_ATTR = 'data-strata-motion';

const QUERY = '(prefers-reduced-motion: reduce)';

/** Whether motion is off right now: the system's setting or the app's. */
export function motionReduced(): boolean {
  if (typeof window === 'undefined') return true;
  if (document.documentElement.getAttribute(MOTION_ATTR) === 'reduce') return true;
  return !!window.matchMedia?.(QUERY).matches;
}

let holds = 0;

/**
 * The app's own motion setting, beside the system's: `'reduce'` turns the
 * kit's motion off whatever the system says; `'system'` (the default)
 * follows `prefers-reduced-motion`. Returns the undo. Two callers asking for
 * `'reduce'` keep it off until both undo.
 */
export function setKitMotion(mode: 'system' | 'reduce'): () => void {
  if (typeof document === 'undefined' || mode !== 'reduce') return () => {};
  holds += 1;
  document.documentElement.setAttribute(MOTION_ATTR, 'reduce');
  let done = false;
  return () => {
    if (done) return;
    done = true;
    holds -= 1;
    if (holds <= 0) { holds = 0; document.documentElement.removeAttribute(MOTION_ATTR); }
  };
}

/** `setKitMotion` for a component's lifetime (what `KitProvider` does with `KitConfig.motion`). */
export function useKitMotion(mode: 'system' | 'reduce' | undefined): void {
  useLayoutEffect(() => setKitMotion(mode ?? 'system'), [mode]);
}

function subscribe(on: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const mq = window.matchMedia?.(QUERY);
  mq?.addEventListener?.('change', on);
  const mo = typeof MutationObserver === 'function' ? new MutationObserver(on) : null;
  mo?.observe(document.documentElement, { attributes: true, attributeFilter: [MOTION_ATTR] });
  return () => { mq?.removeEventListener?.('change', on); mo?.disconnect(); };
}

/** `motionReduced()`, followed: the system's setting or the app's. */
export function useMotionReduced(): boolean {
  return useSyncExternalStore(subscribe, motionReduced, () => true);
}

/**
 * The point on a panel that should stay still while it grows: the middle of
 * its trigger, clamped to the panel's own edges, as a `transform-origin`.
 */
export function originAt(anchor: { left: number; top: number; width: number; height: number }, panel: { left: number; top: number; width: number; height: number }): string {
  const clamp = (v: number, max: number) => Math.round(Math.max(0, Math.min(max, v)));
  const x = clamp(anchor.left + anchor.width / 2 - panel.left, panel.width);
  const y = anchor.top + anchor.height / 2 <= panel.top ? 0
    : anchor.top + anchor.height / 2 >= panel.top + panel.height ? panel.height
      : clamp(anchor.top + anchor.height / 2 - panel.top, panel.height);
  return `${x}px ${y}px`;
}

/** How a ghost leaves. */
export type GhostKind =
  /** A small anchored surface (menu, popover, listbox): out toward its origin. */
  | 'pop'
  /** A modal container with its scrim: the scrim fades, the panel sinks back. */
  | 'dialog'
  /** Just fades. */
  | 'fade';

const live = new WeakMap<object, HTMLElement>();

/*
 * The row that had focus a moment ago. A menu closing moves focus back to its
 * trigger (or a submenu's to its row) before React removes it, so by the time
 * the ghost is cloned its highlighted row has lost `:focus-visible`: the
 * picture would drop the highlight a frame before it fades. A focusout seen in
 * this task is the row to keep lit in the picture.
 */
let blurred: Element | null = null;
let tracking = false;
function trackFocus() {
  if (tracking || typeof document === 'undefined') return;
  tracking = true;
  document.addEventListener('focusout', (e) => {
    blurred = e.target as Element;
    queueMicrotask(() => { blurred = null; });
  }, true);
}

/** The clone's counterpart of `el`, a descendant of `root`, by child index. */
function counterpart(root: Element, el: Element, clone: Element): Element | null {
  const path: number[] = [];
  for (let n: Element | null = el; n && n !== root; n = n.parentElement) {
    const p = n.parentElement;
    if (!p) return null;
    path.unshift(Array.prototype.indexOf.call(p.children, n));
  }
  let c: Element | null = clone;
  for (const i of path) c = c?.children[i] ?? null;
  return c;
}

const STRIP = ['id', 'inert', 'aria-modal', 'aria-live', 'autofocus', 'data-popover-layer', 'data-motion', 'data-motion-stagger', 'data-toast-id', 'data-kind'];
const LIVE_ROLE = /^(dialog|alertdialog|alert|status|log)$/;

/** A ghost is a picture: no ids, no layer or live-region marks, nothing a query or the page's inert walk can find. */
function strip(root: Element) {
  for (const el of [root, ...Array.from(root.querySelectorAll('*'))]) {
    for (const a of STRIP) if (el.hasAttribute(a)) el.removeAttribute(a);
    if (LIVE_ROLE.test(el.getAttribute('role') ?? '')) el.removeAttribute('role');
  }
}

/**
 * Draws the exit of `node`, which is about to leave the document: an inert
 * picture of it, fixed where it was, faded out and removed. Nothing when
 * motion is off, when the browser cannot animate (a test DOM), or when the
 * node is not laid out. `owner` names the surface, so a reopen removes its
 * ghost at once (`cancelGhost`).
 */
export function ghostExit(node: HTMLElement, kind: GhostKind, owner?: object): void {
  if (motionReduced() || !node.isConnected || typeof node.animate !== 'function') return;
  const rect = node.getBoundingClientRect();
  if (rect.width === 0 && rect.height === 0) return;
  const cs = getComputedStyle(node);
  if (cs.visibility === 'hidden' || cs.display === 'none') return;
  const ghost = node.cloneNode(true) as HTMLElement;
  // The highlighted row stays lit in the picture (see `blurred`).
  const lit = [document.activeElement, blurred].find((el): el is Element => !!el && el !== node && node.contains(el));
  if (lit) counterpart(node, lit, ghost)?.setAttribute('data-ghost-lit', '');
  // The dialog's own panel, found before the marks that find it are stripped.
  const inner = kind === 'dialog' ? (ghost.matches('[aria-modal="true"]') ? null : ghost.querySelector<HTMLElement>('[aria-modal="true"]')) : null;
  strip(ghost);
  ghost.setAttribute('aria-hidden', 'true');
  ghost.setAttribute('inert', '');
  ghost.setAttribute('data-motion-ghost', kind);
  const s = ghost.style;
  s.boxSizing = 'border-box';
  s.position = 'fixed';
  s.left = `${rect.left}px`;
  s.top = `${rect.top}px`;
  s.width = `${rect.width}px`;
  s.height = `${rect.height}px`;
  s.right = 'auto';
  s.bottom = 'auto';
  s.margin = '0';
  s.maxHeight = 'none';
  s.pointerEvents = 'none';
  s.zIndex = cs.zIndex === 'auto' ? '110' : cs.zIndex;
  s.animation = 'none';
  s.transformOrigin = cs.transformOrigin;
  // The scroll position of the panel (a long menu scrolled down) is not cloned.
  const scrolled = node.scrollTop;
  if (owner) cancelGhost(owner);
  pending.push({ node, ghost, kind, inner, owner, scrolled });
  if (pending.length === 1) queueMicrotask(flush);
}

interface Pending { node: HTMLElement; ghost: HTMLElement; kind: GhostKind; inner: HTMLElement | null; owner?: object; scrolled: number }
let pending: Pending[] = [];

/**
 * The ghosts of one commit, drawn together a microtask later. A StrictMode
 * double mount detaches and reattaches the same node in one task: only a node
 * still gone now has really left. A surface inside another that left with it
 * (a submenu in its menu) is already in its parent's picture.
 */
function flush() {
  const batch = pending;
  pending = [];
  for (const p of batch) {
    if (p.node.isConnected || typeof p.ghost.animate !== 'function' || motionReduced()) continue;
    if (batch.some((o) => o !== p && o.node.contains(p.node))) continue;
    draw(p);
  }
}

function draw({ ghost, kind, inner, owner, scrolled }: Pending) {
  {
    document.body.appendChild(ghost);
    if (scrolled) ghost.scrollTop = scrolled;
    if (owner) live.set(owner, ghost);
    const done = () => { ghost.remove(); if (owner && live.get(owner) === ghost) live.delete(owner); };
    let anims: Animation[];
    if (kind === 'dialog') {
      anims = [ghost.animate([{ opacity: 1 }, { opacity: 0 }], { duration: DURATION.quick, easing: EASE.exit, fill: 'forwards' })];
      if (inner) anims.push(inner.animate([{ transform: 'none' }, { transform: 'translateY(2px) scale(.98)' }], { duration: DURATION.quick, easing: EASE.exit, fill: 'forwards' }));
    } else if (kind === 'pop') {
      anims = [ghost.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(.98)' }], { duration: DURATION.instant, easing: EASE.exit, fill: 'forwards' })];
    } else {
      anims = [ghost.animate([{ opacity: 1 }, { opacity: 0 }], { duration: DURATION.instant, easing: EASE.exit, fill: 'forwards' })];
    }
    Promise.all(anims.map((a) => a.finished)).then(done, done);
  }
}

/** Removes the ghost an owner left behind (it reopened). */
export function cancelGhost(owner: object): void {
  live.get(owner)?.remove();
  live.delete(owner);
}

/**
 * A ref for a surface that leaves with a ghost: give it to the element that
 * is unmounted on close. A stable callback, so it is only called with `null`
 * when the element really goes.
 */
export function useExitGhost<T extends HTMLElement>(kind: GhostKind, forward?: { current: T | null }): (node: T | null) => void {
  const last = useRef<T | null>(null);
  const owner = useRef({});
  const fwd = useRef(forward);
  fwd.current = forward;
  const cb = useRef<((node: T | null) => void) | null>(null);
  if (!cb.current) {
    cb.current = (node: T | null) => {
      if (fwd.current) fwd.current.current = node;
      if (node) { trackFocus(); cancelGhost(owner.current); last.current = node; return; }
      const was = last.current;
      last.current = null;
      if (was) ghostExit(was, kind, owner.current);
    };
  }
  return cb.current;
}

/**
 * Moves the children of a stack smoothly when one arrives or leaves (FLIP):
 * after each render, each child that `keyOf` names and whose layout place
 * changed slides from where it was drawn, on the move curve. Places are
 * layout positions (`offsetTop`), never the transformed box, so an entrance
 * or a slide still running does not read as a move; a slide interrupted by
 * another change starts from where it was drawn, not from its old slot, and
 * replaces the one running (one slide per child, never a pile). A render
 * that moves nothing touches nothing. Nothing when motion is off.
 */
export function useFlip(container: { current: HTMLElement | null }, keyOf: (el: Element) => string | null): void {
  const tops = useRef(new Map<string, number>());
  const running = useRef(new WeakMap<Element, Animation>());
  useLayoutEffect(() => {
    const el = container.current;
    if (!el) return;
    const next = new Map<string, number>();
    const reduced = motionReduced();
    for (const node of Array.from(el.children) as HTMLElement[]) {
      const key = keyOf(node);
      if (key == null) continue;
      const top = node.offsetTop;
      next.set(key, top);
      const was = tops.current.get(key);
      if (was === undefined || was === top) continue;
      // Where it is drawn now, the slide in flight included, against where it is laid out.
      const prior = running.current.get(node);
      let drawn = 0;
      if (prior) {
        const before = node.getBoundingClientRect().top;
        prior.cancel();
        drawn = before - node.getBoundingClientRect().top;
        running.current.delete(node);
      }
      const from = was - top + drawn;
      if (reduced || Math.abs(from) < 1 || typeof node.animate !== 'function') continue;
      const a = node.animate([{ transform: `translateY(${from}px)` }, { transform: 'translateY(0)' }], { duration: DURATION.standard, easing: EASE.move });
      running.current.set(node, a);
      a.finished.then(() => { if (running.current.get(node) === a) running.current.delete(node); }, () => {});
    }
    tops.current = next;
  });
}

/** A box in a host's content coordinates: scroll included, the host's own scale (an arriving popover) taken out. */
interface Box { x: number; y: number; w: number; h: number }

function boxIn(host: HTMLElement, el: Element): Box {
  const c = host.getBoundingClientRect();
  const r = el.getBoundingClientRect();
  const k = host.offsetWidth ? c.width / host.offsetWidth || 1 : 1;
  return {
    x: (r.left - c.left) / k - host.clientLeft + host.scrollLeft,
    y: (r.top - c.top) / k - host.clientTop + host.scrollTop,
    w: r.width / k,
    h: r.height / k,
  };
}

/** How the selected item draws its mark: its whole background (`fill`), or its bottom border (`underline`). */
export type IndicatorShape = 'fill' | 'underline';

/** The part of an item's box its mark covers. */
function markOf(b: Box, shape: IndicatorShape, line: number): Box {
  return shape === 'fill' ? b : { x: b.x, y: b.y + b.h - line, w: b.w, h: line };
}

const near = (a: Box, b: Box) => Math.abs(a.x - b.x) < 0.5 && Math.abs(a.y - b.y) < 0.5 && Math.abs(a.w - b.w) < 0.5 && Math.abs(a.h - b.h) < 0.5;

interface Sweep { span: HTMLElement; anim: Animation; target: HTMLElement; to: Box; undo: () => void }

/**
 * The kit's one moving indicator: the selected segment's pill, the selected
 * tab's underline. At rest nothing changes: the selected item draws its own
 * mark, exactly as before. When the selection moves, the old item's mark goes
 * at once and one measured element (`data-motion-indicator`, `aria-hidden`)
 * slides and stretches from where the mark was drawn to the new item, by
 * transform only, on the move curve and the standard duration; the new item's
 * own mark is held off (`data-indicator-target`) until it lands, then the
 * element is removed.
 *
 * It reads the selected item by `selector` inside `host` after each commit.
 * The first selection (first paint) only records; a selection that is not in
 * the host yet (a tab still folded into More) waits for the commit that puts
 * it there. A change while a slide runs starts from where the mark is drawn,
 * not from its old slot, and replaces the running slide (no queue); a layout
 * change under a running slide (the row reflowing) retargets it. Positions are
 * measured, so a right-to-left row slides the right way. Motion off: nothing
 * is drawn and the selection changes at once.
 */
export function useIndicator(host: { current: HTMLElement | null }, selector: string, selected: unknown, shape: IndicatorShape): void {
  const lastKey = useRef<unknown>(undefined);
  const lastEl = useRef<HTMLElement | null>(null);
  const lastMark = useRef<Box | null>(null);
  const sweep = useRef<Sweep | null>(null);
  const seen = useRef(false);
  useLayoutEffect(() => {
    const root = host.current;
    if (!root) return;
    const target = root.querySelector<HTMLElement>(selector);
    if (!target) return;
    const run = sweep.current;
    if (seen.current && selected === lastKey.current && target === lastEl.current) {
      // Same selection: only a running slide whose landing moved (the row reflowed) is retargeted.
      if (!run || run.target !== target) return;
      const line = parseFloat(getComputedStyle(run.span).height) || 2;
      const to = markOf(boxIn(root, target), shape, shape === 'fill' ? 0 : line);
      if (near(to, run.to)) return;
    }
    if (!seen.current) {
      seen.current = true;
      lastKey.current = selected;
      lastEl.current = target;
      return;
    }
    // Where the mark is drawn now: the running slide's element, else the old item (measured now, so a
    // resize since is honoured), else where it was last seen.
    const cs0 = run ? null : getComputedStyle(target);
    let from: Box | null = null;
    if (run) { from = boxIn(root, run.span); run.anim.cancel(); run.undo(); sweep.current = null; }
    const prevEl = lastEl.current;
    const line = shape === 'fill' ? 0 : parseFloat((cs0 ?? getComputedStyle(target)).borderBottomWidth) || 2;
    if (!from && prevEl && prevEl.isConnected && root.contains(prevEl) && prevEl !== target) from = markOf(boxIn(root, prevEl), shape, line);
    if (!from) from = lastMark.current;
    lastKey.current = selected;
    lastEl.current = target;
    const to = markOf(boxIn(root, target), shape, line);
    lastMark.current = to;
    if (!from || near(from, to) || motionReduced() || typeof target.animate !== 'function' || !to.w || !to.h) return;
    const cs = getComputedStyle(target);
    const span = document.createElement('span');
    span.setAttribute('aria-hidden', 'true');
    span.setAttribute('data-motion-indicator', shape);
    const s = span.style;
    s.position = 'absolute';
    s.left = `${to.x}px`;
    s.top = `${to.y}px`;
    s.width = `${to.w}px`;
    s.height = `${to.h}px`;
    s.margin = '0';
    s.zIndex = '-1';
    s.pointerEvents = 'none';
    s.transformOrigin = '0 0';
    s.background = shape === 'fill' ? cs.backgroundColor : cs.borderBottomColor;
    if (shape === 'fill') s.borderRadius = cs.borderRadius;
    // The host holds the slide under its items: a positioned box (if it is not one) and its own stacking
    // context, so the element's `z-index: -1` sits over the host's background and under every item.
    const hs = root.style;
    const was = { position: hs.position, isolation: hs.isolation };
    if (getComputedStyle(root).position === 'static') hs.position = 'relative';
    hs.isolation = 'isolate';
    root.appendChild(span);
    target.setAttribute('data-indicator-target', shape);
    root.setAttribute('data-indicator-moving', '');
    const undo = () => {
      span.remove();
      target.removeAttribute('data-indicator-target');
      root.removeAttribute('data-indicator-moving');
      hs.position = was.position;
      hs.isolation = was.isolation;
    };
    const anim = span.animate([
      { transform: `translate(${from.x - to.x}px, ${from.y - to.y}px) scale(${from.w / to.w}, ${from.h / to.h})` },
      { transform: 'none' },
    ], { duration: DURATION.standard, easing: EASE.move });
    const me: Sweep = { span, anim, target, to, undo };
    sweep.current = me;
    anim.finished.then(() => { if (sweep.current === me) { sweep.current = null; undo(); } }, () => {});
  });
  // Unmounted mid-slide: the element goes with the host; the marks are cleared.
  useLayoutEffect(() => () => { sweep.current?.anim.cancel(); sweep.current?.undo(); sweep.current = null; }, []);
}

const heights = new WeakMap<HTMLElement, { anim: Animation; undo: () => void }>();

/**
 * A section opening or closing in place: `el`'s height eases from `from` (its
 * height before the change, in px) to what it is now (or to `to`), clipped, on
 * the move curve, so what sits below moves with it instead of jumping.
 * `picture` is a clone of content that just left (a body closing): it fades
 * out inside the clip as the box closes over it. `done` runs when the height
 * lands (not when a later change replaces it). A second change while one runs
 * starts from the height drawn now. Returns false, doing nothing, when motion
 * is off.
 */
export function flowHeight(el: HTMLElement, from: number, opts: { picture?: HTMLElement | null; to?: number; done?: () => void } = {}): boolean {
  const { picture, done } = opts;
  const prior = heights.get(el);
  if (prior) {
    from = el.getBoundingClientRect().height;
    prior.anim.cancel();
    prior.undo();
    heights.delete(el);
  }
  if (motionReduced() || typeof el.animate !== 'function') return false;
  const to = opts.to ?? el.getBoundingClientRect().height;
  if (Math.abs(to - from) < 1) { done?.(); return true; }
  const es = el.style;
  const was = es.position;
  if (picture) {
    if (getComputedStyle(el).position === 'static') es.position = 'relative';
    picture.setAttribute('aria-hidden', 'true');
    picture.setAttribute('inert', '');
    picture.setAttribute('data-motion-ghost', 'fade');
    picture.removeAttribute('id');
    for (const n of Array.from(picture.querySelectorAll('[id]'))) n.removeAttribute('id');
    picture.style.pointerEvents = 'none';
    el.appendChild(picture);
    picture.animate([{ opacity: 1 }, { opacity: 0 }], { duration: DURATION.quick, easing: EASE.exit, fill: 'forwards' });
  }
  const anim = el.animate([{ height: `${from}px`, overflow: 'clip' }, { height: `${to}px`, overflow: 'clip' }], { duration: DURATION.standard, easing: EASE.move });
  const undo = () => { picture?.remove(); es.position = was; };
  const me = { anim, undo };
  heights.set(el, me);
  anim.finished.then(() => { if (heights.get(el) === me) { heights.delete(el); undo(); done?.(); } }, () => {});
  return true;
}

/**
 * A figure that changed ticks into place (a short rise and fade on the enter
 * curve) instead of snapping: a stat, a count. Not on first paint, and not
 * when motion is off. A change while one runs restarts it from the new value.
 */
export function useValueTick(ref: { current: HTMLElement | null }, value: unknown): void {
  const last = useRef<{ v: unknown } | null>(null);
  const anim = useRef<Animation | null>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    // Not drawn (a placeholder in its place): the next value drawn is its first paint, not a change.
    if (!el) { last.current = null; return; }
    const was = last.current;
    last.current = { v: value };
    if (!was || Object.is(was.v, value) || motionReduced() || typeof el.animate !== 'function') return;
    anim.current?.cancel();
    anim.current = el.animate([{ opacity: 0.25, transform: 'translateY(0.25em)' }, { opacity: 1, transform: 'none' }], { duration: DURATION.standard, easing: EASE.enter });
  });
}

/**
 * An element's box as laid out, whatever transform it is drawn with: at rest it is
 * the drawn box (`getBoundingClientRect`, unchanged); mid-entrance (a scale on
 * it) it is the computed box, with the drawn top and the scale kept for a row
 * measured inside it.
 */
export function layoutBox(panel: HTMLElement): { left: number; top: number; width: number; height: number; drawnTop: number; scale: number } {
  const r = panel.getBoundingClientRect();
  const cs = getComputedStyle(panel);
  const at = { left: r.left, top: r.top, width: r.width, height: r.height, drawnTop: r.top, scale: 1 };
  if (!cs.transform || cs.transform === 'none') return at;
  const width = parseFloat(cs.width);
  const height = parseFloat(cs.height);
  const left = parseFloat(cs.left);
  const top = parseFloat(cs.top);
  if (!(width > 0) || !(height > 0) || Number.isNaN(left) || Number.isNaN(top)) return at;
  return { left, top, width, height, drawnTop: r.top, scale: r.height / height || 1 };
}
