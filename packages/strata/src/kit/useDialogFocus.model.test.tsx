// @vitest-environment jsdom
/**
 * The layer stack, driven by random sequences of what a page and a person do,
 * checked against a model after every step. Hand-written cases only cover the
 * stacks someone thought of (a popover parent, a re-render, three layers); this
 * test lists none: it generates them.
 *
 * Operations (`OPS`):
 *  - Open a Modal, a Drawer, a confirm (`confirmDialog`), a Popover, a Menu, a
 *    Listbox or a SearchSelect, from the top layer: nested in its DOM, or (a
 *    modal) as a sibling rendered beside the others in the page;
 *  - Close the top layer (its Done button, a confirm's Cancel, Escape for a
 *    popup);
 *  - Close a modal under the top one, out of order (a parent's state: a timer, a
 *    save that finished);
 *  - Escape;
 *  - Re-render the whole page, every handler inline (a new function each
 *    render);
 *  - The page writes `inert` on an element outside every layer (`""`, `"inert"`,
 *    `"true"`, `toggleAttribute`), or takes its own `inert` off again;
 *  - A confirm is a danger confirm, a plain one or a one-button notice
 *    (`noticeDialog`); a second confirm is asked while one is open and waits its
 *    turn;
 *  - A toast is raised (any kind, with or without a key, sometimes with an
 *    Undo), dismissed from code, or dismissed by Escape from the keyboard while
 *    it holds focus.
 *
 * Invariants, after every step:
 *  1. Inside the top modal (and the popups opened over it) everything is live;
 *     everything outside is inert, but the announcer; with no modal open,
 *     nothing but what the page made inert is;
 *  2. Focus is in the top layer (a modal's panel, a popup's panel or trigger);
 *     with no layer open it is on a control or `main`, never `<body>`, and never
 *     inside something inert;
 *  3. Escape and every close take off exactly the layer(s) the model says (each
 *     open layer is on the page, each closed one is not, and the kit's layer
 *     stack holds as many as are open);
 *  4. Inert the page wrote is there after every close;
 *  5. With no layer open, the kit holds nothing inert, and the only `inert` on
 *     the page is the page's (and a leaving toast's copy, which is always inert
 *     and hidden);
 *  6. A confirm on top holds focus on where it starts: Cancel for a danger
 *     confirm, the action for a plain one, the one button for a notice;
 *  7. The toast store holds what the model says (newest first, at most three, a
 *     key or an acknowledgement replaced), the status line says the newest toast
 *     while it is up, and a toast that held focus hands it on (the next toast's
 *     Dismiss, else `main`) when Escape dismisses it.
 *
 * Seeds: `FIXED` always, plus `RANDOM_RUNS` drawn per run (each failure names
 * its seed; rerun one with `STRATA_LAYER_SEED=<seed>`).
 */
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { ANNOUNCER } from './announce';
import { DialogHost, confirmDialog, noticeDialog } from './Dialog';
import { ToastRegion, getToasts, pushToast, dismissToast, type ToastKind } from './Toast';
import { Drawer } from './Drawer';
import { Listbox } from './Listbox';
import { Menu } from './Menu';
import { Modal } from './Modal';
import { Popover } from './Popover';
import { SearchSelect } from './SearchSelect';
import { __kitInertCount, __openOverlayCount } from './useDialogFocus';
import { __resetDialogsForTests, __resetToastsForTests } from './testing';

afterEach(() => {
  cleanup();
  __resetDialogsForTests();
  __resetToastsForTests();
  document.body.querySelector(`[${ANNOUNCER}]`)?.remove();
  document.body.innerHTML = '';
});

type Kind = 'modal' | 'drawer' | 'confirm' | 'popover' | 'menu' | 'listbox' | 'searchselect';
const MODAL_KINDS: Kind[] = ['modal', 'drawer', 'confirm'];
const POPUP_KINDS: Kind[] = ['popover', 'menu', 'listbox', 'searchselect'];
const isModal = (k: Kind) => MODAL_KINDS.includes(k);
/** Layers that hold a slot other layers open from. */
const HOSTS: Kind[] = ['modal', 'drawer', 'popover'];

type ConfirmVariant = 'danger' | 'plain' | 'notice';
interface Entry {
  id: number; kind: Kind; /** The entry whose DOM holds it; null: the page. */ dom: number | null; open: boolean;
  /** A confirm's form. */ variant?: ConfirmVariant;
}
interface ModelToast { id: number; kind: ToastKind; key?: string; message: string }

const FIXED = [1, 2, 3, 5, 8, 13, 21, 34, 55, 89, 144, 233, 377, 610, 987, 1597];
/** More with `STRATA_LAYER_RUNS=<n>` (a soak). */
const RANDOM_RUNS = Number(process.env.STRATA_LAYER_RUNS) || 24;
const STEPS = 32;

/** mulberry32: a small seeded generator. */
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const flush = () => act(async () => { await Promise.resolve(); await Promise.resolve(); });
/** A macrotask: a confirm moves focus to where it starts on a zero timeout. */
const tick = () => act(async () => { await new Promise((r) => { setTimeout(r, 0); }); });
const KIND_LABEL: Record<ToastKind, string> = { success: 'Done', failure: 'Failed', info: 'Notification', neutral: 'Done', loading: 'In progress' };

async function runSeed(seed: number) {
  const rand = rng(seed);
  const pick = <T,>(xs: T[]): T => xs[Math.floor(rand() * xs.length)];
  const entries: Entry[] = [];
  /** Open layers, innermost last. */
  const stack: number[] = [];
  /** Asides the page made inert itself. */
  const pageInert = new Set<string>();
  const log: string[] = [];
  let nextId = 1;
  let pending: (() => void) | null = null;
  /** Confirms asked while one is open, in order. */
  const queued: Entry[] = [];
  /** The toast store, as the model has it: newest first. */
  let model: ModelToast[] = [];
  let newestRaised: ModelToast | undefined;
  let toastSeq = 0;
  let bump: () => void = () => {};

  const byId = (id: number) => entries.find((e) => e.id === id)!;
  const descendants = (id: number): Entry[] => {
    const out: Entry[] = [];
    for (const e of entries) {
      let d = e.dom;
      while (d != null) { if (d === id) { out.push(e); break; } d = byId(d)?.dom ?? null; }
    }
    return out;
  };
  /** The model's close: the entry and everything rendered inside it. */
  const closeEntry = (id: number) => {
    const e = byId(id);
    if (!e) return;
    for (const d of descendants(id)) {
      const at = stack.indexOf(d.id);
      if (at >= 0) stack.splice(at, 1);
      entries.splice(entries.indexOf(d), 1);
    }
    e.open = false;
    const at = stack.indexOf(id);
    if (at >= 0) stack.splice(at, 1);
    // The host shows the next confirm asked once this one settles.
    if (e.kind === 'confirm') {
      entries.splice(entries.indexOf(e), 1);
      const next = queued.shift();
      if (next) { next.open = true; stack.push(next.id); }
    }
  };
  const ui = (id: number) => {
    closeEntry(id);
    bump();
  };

  function Content({ id }: { id: number }) {
    return (
      <div>
        <button type="button" data-open-from={id} onClick={() => { const f = pending; pending = null; f?.(); }}>Open from {id}</button>
        <input aria-label={`Field ${id}`} />
        <Slot dom={id} />
        <button type="button" data-done={id} onClick={() => ui(id)}>Done {id}</button>
      </div>
    );
  }
  function Layer({ e }: { e: Entry }) {
    const title = `L${e.id}`;
    switch (e.kind) {
      case 'modal': return <Modal open={e.open} title={title} onClose={() => ui(e.id)}><Content id={e.id} /></Modal>;
      case 'drawer': return <Drawer open={e.open} title={title} onClose={() => ui(e.id)}><Content id={e.id} /></Drawer>;
      case 'popover': return <span data-entry={e.id}><Popover label={title} onOpenChange={() => {}}>{() => <Content id={e.id} />}</Popover></span>;
      case 'menu': return <span data-entry={e.id}><Menu label={title} items={[{ label: 'One', onSelect: () => {} }, { label: 'Two', onSelect: () => {} }]} /></span>;
      case 'listbox': return <span data-entry={e.id}><Listbox ariaLabel={title} value="a" onChange={() => {}} options={[{ value: 'a', label: 'Alpha' }, { value: 'b', label: 'Beta' }]} /></span>;
      case 'searchselect': return <span data-entry={e.id}><SearchSelect ariaLabel={title} value="" onChange={() => {}} options={[{ value: 'a', label: 'Alpha' }, { value: 'b', label: 'Beta' }]} /></span>;
      default: return null;
    }
  }
  function Slot({ dom }: { dom: number | null }) {
    return <>{entries.filter((e) => e.dom === dom && e.kind !== 'confirm').map((e) => <Layer key={e.id} e={e} />)}</>;
  }
  function App() {
    const [n, setN] = useState(0);
    bump = () => setN((x) => x + 1);
    return (
      <>
        <main>
          <span>{n}</span>
          <button type="button" data-open-from={0} onClick={() => { const f = pending; pending = null; f?.(); }}>Open from the page</button>
          <aside id="side-main"><button type="button">Side in main</button></aside>
          <Slot dom={null} />
        </main>
        <ToastRegion />
        <DialogHost />
      </>
    );
  }

  render(<App />);
  const outside = document.createElement('aside');
  outside.id = 'side-body';
  outside.innerHTML = '<button type="button">Side in body</button>';
  document.body.appendChild(outside);
  (document.querySelector('[data-open-from="0"]') as HTMLElement).focus();

  /** Asks a confirm in one of its three forms (the model closes it on Escape, Cancel and OK). */
  function ask(e: Entry) {
    e.variant = pick(['danger', 'plain', 'notice'] as ConfirmVariant[]);
    if (e.variant === 'notice') void noticeDialog({ title: `L${e.id}`, dismissLabel: 'OK' });
    else void confirmDialog({ title: `L${e.id}`, confirmLabel: 'Go', tone: e.variant === 'danger' ? 'danger' : undefined });
  }
  const startButton = (e: Entry) => (e.variant === 'danger' ? 'Cancel' : e.variant === 'notice' ? 'OK' : 'Go');

  const top = () => (stack.length ? byId(stack[stack.length - 1]) : undefined);
  const topModal = () => [...stack].reverse().map(byId).find((e) => isModal(e.kind));
  const panelOf = (e: Entry): HTMLElement | null => Array.from(document.querySelectorAll<HTMLElement>('[aria-modal="true"]'))
    .find((p) => document.getElementById(p.getAttribute('aria-labelledby') ?? '')?.textContent === `L${e.id}`) ?? null;
  const trigger = (e: Entry) => document.querySelector<HTMLElement>(`[data-entry="${e.id}"] [aria-haspopup]`);
  const popupOpen = (e: Entry) => !!document.querySelector(`[data-entry="${e.id}"] [aria-expanded="true"]`);
  /** A popup's own region: its trigger and inline panel (in its span), and a portalled panel. */
  const popupRegions = (e: Entry): Element[] => {
    const span = document.querySelector(`[data-entry="${e.id}"]`);
    const ctl = span?.querySelector('[aria-expanded="true"]')?.getAttribute('aria-controls');
    const list = ctl ? document.getElementById(ctl) : null;
    // A portalled panel is the popover layer around the list; an inline one (a Listbox) is the list itself.
    const layer = list?.closest('[data-popover-layer]');
    const panel = layer && span && !layer.contains(span) ? layer : list;
    return [span, panel].filter((x): x is Element => !!x);
  };
  const where = (el: Element | null) => (el ? `${el.tagName.toLowerCase()} "${(el.getAttribute('aria-label') ?? el.textContent ?? '').trim().slice(0, 24)}"` : 'nothing');

  function check(step: number) {
    const say = (what: string) => `seed ${seed}, step ${step}: ${what}\n  ops: ${log.join(' | ')}`;
    const tm = topModal();
    // 3. Every open layer is on the page; every closed one is gone; the kit's stack holds as many.
    for (const e of entries) {
      const shown = isModal(e.kind) ? !!panelOf(e) : popupOpen(e);
      expect(shown, say(`L${e.id} (${e.kind}) is ${e.open ? 'open' : 'closed'} in the model, ${shown ? 'shown' : 'not shown'} on the page`)).toBe(e.open);
    }
    expect(__openOverlayCount(), say('the kit\'s layer stack holds every open layer and no other')).toBe(stack.length);
    // 1. Live inside the top modal and the popups over it; inert outside.
    const liveRoots: Element[] = [];
    if (tm) {
      const panel = panelOf(tm)!;
      liveRoots.push(panel.parentElement ?? panel);
      for (const id of stack.slice(stack.indexOf(tm.id) + 1)) liveRoots.push(...popupRegions(byId(id)));
      expect(panel.closest('[inert]'), say(`the top modal L${tm.id} is inert`)).toBeNull();
    }
    // A leaving toast's copy is drawn inert and hidden, on React 18 and 19 alike, and takes no part otherwise.
    for (const ghost of Array.from(document.querySelectorAll('.toast-leaving'))) {
      expect(ghost.hasAttribute('inert') && ghost.getAttribute('aria-hidden') === 'true', say('a leaving toast is live')).toBe(true);
    }
    for (const el of Array.from(document.body.querySelectorAll<HTMLElement>('button, input, [tabindex]'))) {
      if (el.closest('.toast-leaving')) continue;
      const inert = !!el.closest('[inert]');
      const pageOwned = !!el.closest('aside') && pageInert.has(el.closest('aside')!.id);
      // An ancestor of the top modal (a panel it is nested in) is not inert, or nothing in it could be live.
      const expectLive = tm ? liveRoots.some((r) => r.contains(el) || el.contains(r)) : !pageOwned;
      expect(inert, say(`${where(el)} is ${inert ? 'inert' : 'live'}${tm ? ` with L${tm.id} on top` : ' with no modal open'}`)).toBe(!expectLive);
    }
    expect(document.querySelector(`[${ANNOUNCER}]`)?.closest('[inert]') ?? null, say('the announcer is inert')).toBeNull();
    // 2. Focus.
    const a = document.activeElement;
    expect(a && a !== document.body && a !== document.documentElement, say('focus is on <body>')).toBe(true);
    expect(a!.closest('[inert]'), say(`focus is on ${where(a)}, inside something inert`)).toBeNull();
    const t = top();
    if (t) {
      const home = isModal(t.kind) ? [panelOf(t)!] : [...popupRegions(t), ...(tm ? [panelOf(tm)!] : [])];
      expect(home.some((r) => r.contains(a)), say(`focus is on ${where(a)}, outside the top layer L${t.id} (${t.kind})`)).toBe(true);
    }
    // 4. What the page made inert is inert.
    for (const id of pageInert) expect(document.getElementById(id)!.hasAttribute('inert'), say(`#${id} lost the inert the page wrote`)).toBe(true);
    // 5. Nothing of the kit's is left once every layer is closed.
    if (!stack.length) {
      expect(__kitInertCount(), say('the kit still holds elements inert with no layer open')).toBe(0);
      const inertNow = Array.from(document.querySelectorAll('[inert]')).filter((el) => !el.classList.contains('toast-leaving')).map((el) => el.id || where(el)).sort();
      expect(inertNow, say('inert left on the page')).toEqual([...pageInert].sort());
    }
    // 6. A confirm on top starts where its form says.
    if (t?.kind === 'confirm') {
      const want = Array.from(panelOf(t)!.querySelectorAll('button')).find((b) => b.textContent?.trim() === startButton(t));
      expect(a, say(`focus is on ${where(a)} in the ${t.variant} confirm L${t.id}, not on ${startButton(t)}`)).toBe(want);
    }
    // 7. The toast store and its status line.
    expect(getToasts().map((x) => x.id), say(`the toast stack is ${JSON.stringify(getToasts().map((x) => x.message))}`)).toEqual(model.map((x) => x.id));
    // A failure is said on the assertive line, the rest on the polite one; the other line is empty.
    const polite = document.querySelector('[data-toast-announce]')?.textContent ?? '';
    const assertive = document.querySelector('[data-toast-alert]')?.textContent ?? '';
    const failed = newestRaised?.kind === 'failure';
    const said = newestRaised && model.some((x) => x.id === newestRaised!.id) ? `${KIND_LABEL[newestRaised.kind]}: ${newestRaised.message}` : '';
    expect(failed ? assertive : polite, say('the toast status line')).toBe(said);
    expect(failed ? polite : assertive, say('the other toast line')).toBe('');
  }

  /** The store's rules, in the model: a key or an acknowledgement replaced, newest first, at most three. */
  function modelPush(kind: ToastKind, key: string | undefined, id: number, message: string) {
    model = model.filter((x) => !((kind === 'neutral' && x.kind === 'neutral') || (key && x.key === key)));
    const m: ModelToast = { id, kind, key, message };
    model = [m, ...model].slice(0, 3);
    newestRaised = m;
  }
  const toastEl = (id: number) => document.querySelector<HTMLElement>(`[data-toast-id="${id}"]`);

  const OPS = ['open', 'open', 'open', 'close', 'escape', 'escape', 'out-of-order', 'out-of-order', 'rerender', 'page-inert', 'queue-confirm', 'toast', 'toast', 'toast-dismiss', 'toast-escape'] as const;
  for (let step = 1; step <= STEPS; step++) {
    const t = top();
    // Only what can happen now: an open needs a layer that holds an opener; closes need something open.
    const can = OPS.filter((o) => (o === 'open' ? !t || HOSTS.includes(t.kind)
      : o === 'close' ? !!t
        : o === 'out-of-order' ? stack.slice(0, -1).some((id) => ['modal', 'drawer'].includes(byId(id).kind))
          : o === 'queue-confirm' ? t?.kind === 'confirm' && queued.length < 2
            : o === 'toast-dismiss' ? model.length > 0
              // Focus can reach a toast only with nothing open over the page.
              : o === 'toast-escape' ? model.length > 0 && !stack.length
                : true));
    // Mostly open while the stack is shallow, so runs reach three and four layers deep.
    const op = can.includes('open') && stack.length < 3 && rand() < 0.45 ? 'open' : pick([...can]);
    if (op === 'open') {
      // Opens from the top layer; a list, a menu or a confirm holds nothing to open from.
      if (t && !HOSTS.includes(t.kind)) continue;
      const confirmOpen = entries.some((e) => e.kind === 'confirm' && e.open) || queued.length > 0;
      const kind = pick((confirmOpen ? [...MODAL_KINDS.filter((k) => k !== 'confirm'), ...POPUP_KINDS] : [...MODAL_KINDS, ...POPUP_KINDS]) as Kind[]);
      const from = t?.id ?? 0;
      const sibling = (kind === 'modal' || kind === 'drawer') && !!t && rand() < 0.5;
      const e: Entry = { id: nextId++, kind, dom: kind === 'confirm' || sibling ? null : (t?.id ?? null), open: false };
      log.push(`open ${kind} L${e.id} ${kind === 'confirm' ? 'portalled' : sibling ? 'as a sibling' : 'nested'} from ${from ? `L${from}` : 'the page'}`);
      const opener = document.querySelector<HTMLElement>(`[data-open-from="${from}"]`);
      expect(opener, `seed ${seed}, step ${step}: no opener in L${from}\n  ops: ${log.join(' | ')}`).not.toBeNull();
      opener!.focus();
      if (isModal(kind)) {
        pending = () => {
          entries.push(e);
          e.open = true;
          stack.push(e.id);
          if (kind === 'confirm') ask(e);
          else bump();
        };
        fireEvent.click(opener!);
        await flush();
        if (kind === 'confirm') await tick();
      } else {
        pending = () => { entries.push(e); bump(); };
        fireEvent.click(opener!);
        await flush();
        const trig = trigger(e)!;
        trig.focus();
        if (kind === 'listbox') fireEvent.keyDown(trig, { key: 'ArrowDown' }); else fireEvent.click(trig);
        await flush();
        e.open = true;
        stack.push(e.id);
      }
    } else if (op === 'close') {
      if (!t) continue;
      log.push(`close L${t.id} (${t.kind})`);
      if (t.kind === 'confirm') {
        fireEvent.click(Array.from(panelOf(t)!.querySelectorAll('button')).find((b) => b.textContent?.trim() === (t.variant === 'notice' ? 'OK' : 'Cancel'))!);
        closeEntry(t.id);
        await flush();
        await tick();
      } else if (isModal(t.kind)) {
        fireEvent.click(panelOf(t)!.querySelector<HTMLElement>(`[data-done="${t.id}"]`)!);
      } else {
        fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' });
        closeEntry(t.id);
      }
      await flush();
    } else if (op === 'escape') {
      log.push(`Escape${t ? ` (top L${t.id} ${t.kind})` : ' (nothing open)'}`);
      if (t && isModal(t.kind) && t.kind !== 'confirm') {
        // The modal's onClose is the model's close; it runs from the key.
        fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' });
      } else {
        // With nothing open, Escape in a toast that holds focus dismisses that toast.
        const held = !t ? Number(document.activeElement?.closest('[data-toast-id]')?.getAttribute('data-toast-id') ?? 0) : 0;
        fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' });
        if (t) closeEntry(t.id);
        if (held) model = model.filter((x) => x.id !== held);
      }
      await flush();
      if (t?.kind === 'confirm') await tick();
    } else if (op === 'out-of-order') {
      const under = stack.slice(0, -1).map(byId).filter((e) => e.kind === 'modal' || e.kind === 'drawer');
      if (!under.length) continue;
      const e = pick(under);
      log.push(`close L${e.id} (${e.kind}) out of order`);
      act(() => ui(e.id));
      await flush();
    } else if (op === 'queue-confirm') {
      const e: Entry = { id: nextId++, kind: 'confirm', dom: null, open: false };
      log.push(`ask confirm L${e.id} while L${t!.id} is open (queued)`);
      entries.push(e);
      queued.push(e);
      act(() => ask(e));
      await flush();
    } else if (op === 'toast') {
      const kind = pick(['success', 'failure', 'info', 'neutral'] as ToastKind[]);
      const key = pick([undefined, undefined, 'a', 'b']);
      const message = `T${++toastSeq}`;
      const undo = rand() < 0.3 ? () => Promise.resolve() : undefined;
      log.push(`toast ${kind} ${message}${key ? ` key ${key}` : ''}${undo ? ' with Undo' : ''}`);
      // Sticky, so no six-second clock runs out in the middle of a slow run.
      let id = 0;
      act(() => { id = pushToast({ kind, message, key, undo, sticky: kind !== 'failure' }); });
      modelPush(kind, key, id, message);
      await flush();
    } else if (op === 'toast-dismiss') {
      const m = pick(model);
      log.push(`dismiss toast ${m.message} from code`);
      act(() => dismissToast(m.id));
      model = model.filter((x) => x.id !== m.id);
      await flush();
    } else if (op === 'toast-escape') {
      const at = Math.floor(rand() * model.length);
      const m = model[at];
      log.push(`Escape on toast ${m.message}`);
      const btn = toastEl(m.id)!.querySelector<HTMLElement>('[data-toast-dismiss]')!;
      btn.focus();
      expect(document.activeElement, `seed ${seed}, step ${step}: the toast's Dismiss takes focus\n  ops: ${log.join(' | ')}`).toBe(btn);
      const heir = model[at + 1] ?? model[at - 1];
      const want = heir ? toastEl(heir.id)!.querySelector('[data-toast-dismiss]') : document.querySelector('main');
      fireEvent.keyDown(btn, { key: 'Escape' });
      model = model.filter((x) => x.id !== m.id);
      await flush();
      expect(document.activeElement, `seed ${seed}, step ${step}: focus after Escape on a toast is ${where(document.activeElement)}\n  ops: ${log.join(' | ')}`).toBe(want);
    } else if (op === 'rerender') {
      log.push('re-render');
      act(() => bump());
      await flush();
    } else {
      const id = pick(['side-main', 'side-body']);
      const el = document.getElementById(id)!;
      if (pageInert.has(id)) {
        const how = pick(['removeAttribute', 'toggleAttribute']);
        log.push(`page frees #${id} (${how})`);
        if (how === 'removeAttribute') el.removeAttribute('inert'); else el.toggleAttribute('inert', false);
        pageInert.delete(id);
      } else {
        // `toggleAttribute` on an element already inert writes nothing a watch can see (documented): only when it is not.
        const hows = el.hasAttribute('inert') ? ['""', '"inert"', '"true"'] : ['""', '"inert"', '"true"', 'toggleAttribute'];
        const how = pick(hows);
        log.push(`page makes #${id} inert (${how})`);
        if (how === 'toggleAttribute') el.toggleAttribute('inert', true); else el.setAttribute('inert', JSON.parse(how));
        pageInert.add(id);
      }
      await flush();
    }
    check(step);
  }
  if (process.env.STRATA_LAYER_LOG) console.log(`seed ${seed}: ${log.join(" | ")}`);
  // Close everything, top first, then check the page is back.
  while (stack.length) {
    const t = top()!;
    log.push(`teardown Escape L${t.id}`);
    fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' });
    if (!(t.kind === 'modal' || t.kind === 'drawer')) closeEntry(t.id);
    await flush();
    if (t.kind === 'confirm') await tick();
    check(STEPS + 1);
  }
}

const envSeed = Number(process.env.STRATA_LAYER_SEED);
const seeds = Number.isFinite(envSeed) && process.env.STRATA_LAYER_SEED
  ? [envSeed]
  : [...FIXED, ...Array.from({ length: RANDOM_RUNS }, () => Math.floor(Math.random() * 2 ** 31))];

describe('the layer stack, against a model, over random sequences', () => {
  it(`holds every invariant over ${seeds.length} seeded runs of ${STEPS} steps`, async () => {
    for (const seed of seeds) {
      try {
        await runSeed(seed);
      } catch (err) {
        // The seed is in every assertion's message; this names it for a throw from the page itself.
        throw new Error(`layer model failed on seed ${seed} (rerun: STRATA_LAYER_SEED=${seed})\n${(err as Error).message}`);
      } finally {
        cleanup();
        __resetDialogsForTests();
        __resetToastsForTests();
        document.body.querySelector(`[${ANNOUNCER}]`)?.remove();
        document.body.innerHTML = '';
      }
    }
  }, process.env.STRATA_LAYER_RUNS ? 3_600_000 : 30_000);
});
