// @vitest-environment jsdom
/**
 * Three layers deep, inert by identity, and callbacks from the latest render.
 *
 *  - Three modals (siblings in the page, or two inline plus a confirm opened from the top one): closing the
 *    top one, by Escape, Cancel or its own button, leaves the one under it live, with focus in it, Tab
 *    cycling in it and its Close button reachable by a pointer; closing out of order hands focus on and
 *    never leaves a live modal inert or focus on `<body>`.
 *  - A panel that refuses focus (hidden by the app) is not taken as landed: focus goes on down, never `<body>`.
 *  - A modal rendered in a branch a modal under it made inert whole is freed; a branch the page frees
 *    under a confirm stays inert under the drawer below it; modals closed in one commit land on the opener.
 *  - Who owns an `inert` is decided by identity, not by its value: the page's `""`, `"inert"`, `"true"` and
 *    `toggleAttribute` stay after the modal closes; a page that takes the kit's inert off gets it back while
 *    the modal is open, and has it off after.
 *    The page writing inert and opening a second modal in one commit keeps the page's inert.
 *  - Escape calls the latest render's `onClose`; a Popover's `onOpenChange` and a Flyout's `onDismiss` are
 *    the latest render's; a re-render does not re-register a Popover's listeners.
 *  - The mirror joins the text nodes of a live region with spaces.
 */
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { useRef, useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ANNOUNCER, announcerText } from './announce';
import { DialogHost, confirmDialog } from './Dialog';
import { Drawer } from './Drawer';
import { Flyout } from './Flyout';
import { Modal } from './Modal';
import { Popover } from './Popover';
import { __kitInertCount, __openOverlayCount } from './useDialogFocus';
import { __resetDialogsForTests, __resetToastsForTests } from './testing';

afterEach(() => {
  cleanup();
  __resetDialogsForTests();
  __resetToastsForTests();
  document.body.querySelector(`[${ANNOUNCER}]`)?.remove();
  document.body.innerHTML = '';
});

const noop = () => {};
const flush = () => act(async () => { await new Promise((r) => setTimeout(r, 0)); });
const escape = () => fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' });
const modals = () => Array.from(document.querySelectorAll<HTMLElement>('[aria-modal="true"]'));
const modal = (title: string) => modals().find((m) => document.getElementById(m.getAttribute('aria-labelledby') ?? '')?.textContent === title) ?? null;
const button = (text: string) => Array.from(document.querySelectorAll<HTMLElement>('button')).find((b) => b.textContent?.trim() === text) ?? null;
const desc = (el: Element | null) => (el ? `${el.tagName} "${(el.getAttribute('aria-label') ?? el.textContent ?? '').trim().slice(0, 30)}"` : 'nothing');

function tab(shift = false) {
  const from = (document.activeElement as HTMLElement | null) ?? document.body;
  const sent = from.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', shiftKey: shift, bubbles: true, cancelable: true }));
  if (!sent) return;
  const stops = Array.from(document.querySelectorAll<HTMLElement>('a[href], button, input, select, textarea, [tabindex]'))
    .filter((el) => el.tabIndex >= 0 && !(el as HTMLButtonElement).disabled && !el.closest('[inert]'));
  const next = shift
    ? stops.filter((el) => el.compareDocumentPosition(from) & Node.DOCUMENT_POSITION_FOLLOWING && !el.contains(from)).pop()
    : stops.find((el) => from.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING && !el.contains(from));
  if (next) next.focus(); else from.blur();
}

/** The layer `title` is live and holds focus: not inert, Tab stays in it, its own Close is reachable. */
function expectLive(title: string, closeLabel: string) {
  const m = modal(title);
  expect(m, `${title} is open`).not.toBeNull();
  expect(m!.closest('[inert]'), `${title} is inert`).toBeNull();
  expect(m!.contains(document.activeElement), `focus is on ${desc(document.activeElement)}, not in ${title}`).toBe(true);
  for (const shift of [false, false, false, true]) {
    tab(shift);
    expect(m!.contains(document.activeElement), `Tab in ${title} went to ${desc(document.activeElement)}`).toBe(true);
  }
  const close = Array.from(m!.querySelectorAll('button')).find((b) => b.textContent?.trim() === closeLabel)!;
  expect(close.closest('[inert]'), `${title}'s ${closeLabel} is not reachable by a pointer`).toBeNull();
  return close;
}

describe('three layers', () => {
  function Three() {
    const [a, setA] = useState(false);
    const [b, setB] = useState(false);
    const [c, setC] = useState(false);
    return (
      <main>
        <button type="button" onClick={() => setA(true)}>Open A</button>
        <button type="button" data-shut-a onClick={() => setA(false)} hidden>shut A</button>
        <button type="button" data-shut-b onClick={() => setB(false)} hidden>shut B</button>
        <Modal open={a} title="A" onClose={() => setA(false)}>
          <button type="button" onClick={() => setB(true)}>Open B</button>
          <button type="button" onClick={() => setA(false)}>Close A</button>
        </Modal>
        <Modal open={b} title="B" onClose={() => setB(false)}>
          <input aria-label="Name in B" />
          <button type="button" onClick={() => setC(true)}>Open C</button>
          <button type="button" onClick={() => setB(false)}>Close B</button>
        </Modal>
        <Modal open={c} title="C" onClose={() => setC(false)}>
          <button type="button" onClick={() => setC(false)}>Close C</button>
        </Modal>
      </main>
    );
  }
  const openAll = () => {
    render(<Three />);
    for (const t of ['Open A', 'Open B', 'Open C']) { button(t)!.focus(); fireEvent.click(button(t)!); }
    expect(modal('C')!.contains(document.activeElement)).toBe(true);
    expect(modal('A')!.closest('[inert]') && modal('B')!.closest('[inert]'), 'A and B are inert under C').toBeTruthy();
  };
  const shut = (which: 'a' | 'b') => act(() => { (document.querySelector(`[data-shut-${which}]`) as HTMLElement).click(); });

  for (const how of ['Escape', 'its Close button'] as const) {
    it(`three sibling modals: closing C by ${how} leaves B live, then A`, async () => {
      openAll();
      if (how === 'Escape') escape(); else fireEvent.click(button('Close C')!);
      await flush();
      expect(modal('C')).toBeNull();
      expect(document.activeElement).toBe(button('Open C'));
      fireEvent.click(expectLive('B', 'Close B'));
      await flush();
      expect(document.activeElement).toBe(button('Open B'));
      fireEvent.click(expectLive('A', 'Close A'));
      await flush();
      expect(modals()).toHaveLength(0);
      expect(document.activeElement).toBe(button('Open A'));
      expect(document.querySelectorAll('[inert]')).toHaveLength(0);
      expect(__kitInertCount()).toBe(0);
    });
  }

  it('closing C when B\'s panel refuses focus (hidden by the app) does not stop there: never <body>', async () => {
    openAll();
    // A browser does not move focus into a hidden panel: B's elements take the call and do nothing.
    const real = HTMLElement.prototype.focus;
    const hidden = modal('B')!;
    const spy = vi.spyOn(HTMLElement.prototype, 'focus').mockImplementation(function (this: HTMLElement, options?: FocusOptions) {
      if (!hidden.contains(this)) real.call(this, options);
    });
    try {
      fireEvent.click(button('Close C')!);
      await flush();
      expect(modal('C')).toBeNull();
      expect(document.activeElement, 'focus was left on <body>').not.toBe(document.body);
      expect(document.activeElement?.isConnected).toBe(true);
    } finally {
      spy.mockRestore();
    }
  });

  it('three sibling modals, out of order: B, then C, then A', async () => {
    openAll();
    shut('b');
    await flush();
    expect(modal('B')).toBeNull();
    expect(modal('C')!.contains(document.activeElement), `focus on ${desc(document.activeElement)}`).toBe(true);
    expect(modal('A')!.closest('[inert]'), 'A is still under C').not.toBeNull();
    escape();
    await flush();
    expectLive('A', 'Close A');
    escape();
    await flush();
    expect(document.activeElement).toBe(button('Open A'));
    expect(document.querySelectorAll('[inert]')).toHaveLength(0);
  });

  it('three sibling modals, out of order: A first, then C, then B', async () => {
    openAll();
    shut('a');
    await flush();
    expect(modal('C')!.contains(document.activeElement)).toBe(true);
    escape();
    await flush();
    expectLive('B', 'Close B');
    escape();
    await flush();
    expect(modals()).toHaveLength(0);
    expect(document.activeElement, `focus on ${desc(document.activeElement)}`).not.toBe(document.body);
    expect(document.querySelectorAll('[inert]')).toHaveLength(0);
  });

  function Edit() {
    const [a, setA] = useState(false);
    const [b, setB] = useState(false);
    return (
      <>
        <main>
          <button type="button" onClick={() => setA(true)}>Open A</button>
          <button type="button" data-shut-b onClick={() => setB(false)} hidden>shut B</button>
          <Modal open={a} title="A" onClose={() => setA(false)}>
            <button type="button" onClick={() => setB(true)}>Edit</button>
            <button type="button" onClick={() => setA(false)}>Close A</button>
          </Modal>
          <Modal open={b} title="B" onClose={() => setB(false)}>
            <input aria-label="Title" />
            <button type="button" onClick={() => { void confirmDialog({ title: 'Discard changes?', confirmLabel: 'Discard' }); }}>Discard</button>
            <button type="button" onClick={() => setB(false)}>Close B</button>
          </Modal>
        </main>
        <DialogHost />
      </>
    );
  }
  const openEdit = async () => {
    render(<Edit />);
    for (const t of ['Open A', 'Edit', 'Discard']) { button(t)!.focus(); fireEvent.click(button(t)!); }
    await flush();
    expect(modal('Discard changes?')!.contains(document.activeElement)).toBe(true);
  };

  for (const how of ['Escape', 'Cancel'] as const) {
    it(`two inline modals and a confirm from the top one: ${how} on the confirm leaves B live`, async () => {
      await openEdit();
      if (how === 'Escape') escape(); else fireEvent.click(button('Cancel')!);
      await flush();
      expect(modal('Discard changes?')).toBeNull();
      expect(document.activeElement).toBe(button('Discard'));
      fireEvent.click(expectLive('B', 'Close B'));
      await flush();
      expect(document.activeElement).toBe(button('Edit'));
      fireEvent.click(expectLive('A', 'Close A'));
      await flush();
      expect(document.querySelectorAll('[inert]')).toHaveLength(0);
      expect(__openOverlayCount()).toBe(0);
    });
  }

  it('two inline modals and a confirm: B closed under the confirm, then Cancel lands in A', async () => {
    await openEdit();
    shut('b');
    await flush();
    expect(modal('Discard changes?')!.contains(document.activeElement)).toBe(true);
    fireEvent.click(button('Cancel')!);
    await flush();
    expectLive('A', 'Close A');
  });

  it('a modal rendered in the page, opened from a drawer in a popover, is live', async () => {
    function App() {
      const [d, setD] = useState(false);
      const [m, setM] = useState(false);
      return (
        <main>
          <Popover label="More" onOpenChange={noop}>{() => (
            <div>
              <button type="button" onClick={() => setD(true)}>Open the drawer</button>
              <Drawer open={d} title="Drawer" onClose={() => setD(false)}>
                <button type="button" onClick={() => setM(true)}>Open the modal</button>
              </Drawer>
            </div>
          )}</Popover>
          <Modal open={m} title="Page modal" onClose={() => setM(false)}><button type="button" onClick={() => setM(false)}>Done</button></Modal>
        </main>
      );
    }
    render(<App />);
    const more = document.querySelector<HTMLElement>('button[aria-haspopup="dialog"]')!;
    more.focus(); fireEvent.click(more);
    for (const t of ['Open the drawer', 'Open the modal']) { button(t)!.focus(); fireEvent.click(button(t)!); }
    await flush();
    expectLive('Page modal', 'Done');
    fireEvent.click(button('Done')!);
    await flush();
    expectLive('Drawer', 'Open the modal');
  });

  it('a branch the page frees under a confirm stays inert under the drawer below it', async () => {
    function App() {
      const [open, setOpen] = useState(false);
      return (
        <>
          <main>
            <button type="button" onClick={() => setOpen(true)}>Open</button>
            <aside id="side"><button type="button">Side</button></aside>
            <Drawer open={open} title="Drawer" onClose={() => setOpen(false)}>
              <button type="button" onClick={() => { void confirmDialog({ title: 'Sure?' }); }}>Ask</button>
            </Drawer>
          </main>
          <DialogHost />
        </>
      );
    }
    render(<App />);
    const side = document.getElementById('side')!;
    side.setAttribute('inert', '');
    for (const t of ['Open', 'Ask']) { button(t)!.focus(); fireEvent.click(button(t)!); }
    await flush();
    side.removeAttribute('inert');
    await flush();
    escape();
    await flush();
    expect(modal('Sure?')).toBeNull();
    expect(button('Side')!.closest('[inert]'), 'the side is inert under the drawer').not.toBeNull();
    escape();
    await flush();
    expect(document.querySelectorAll('[inert]')).toHaveLength(0);
  });

  it('two modals closed in one commit (nested in a popover) land on the opener in the popover', async () => {
    let shutA: () => void = noop;
    function App() {
      const [a, setA] = useState(false);
      const [b, setB] = useState(false);
      shutA = () => setA(false);
      return (
        <main>
          <Popover label="More" onOpenChange={noop}>{() => (
            <div>
              <button type="button" onClick={() => setA(true)}>Open A</button>
              <Modal open={a} title="A" onClose={() => setA(false)}>
                <button type="button" onClick={() => setB(true)}>Open B</button>
                <Modal open={b} title="B" onClose={() => setB(false)}><button type="button">In B</button></Modal>
              </Modal>
            </div>
          )}</Popover>
        </main>
      );
    }
    render(<App />);
    const more = document.querySelector<HTMLElement>('button[aria-haspopup="dialog"]')!;
    more.focus(); fireEvent.click(more);
    for (const t of ['Open A', 'Open B']) { button(t)!.focus(); fireEvent.click(button(t)!); }
    act(() => shutA());
    await flush();
    expect(modals()).toHaveLength(0);
    expect(document.activeElement, `focus on ${desc(document.activeElement)}`).toBe(button('Open A'));
  });

  it('closing the top of three when its opener is gone lands in the modal just under it', async () => {
    function App() {
      const [n, setN] = useState(0);
      const [c, setC] = useState(false);
      return (
        <main>
          <Modal open title="A" onClose={noop}>
            <button type="button">In A</button>
            <Modal open title="B" onClose={noop}>
              <input aria-label="In B" />
              {!c && <button type="button" onClick={() => setC(true)}>Open C</button>}
              <span>{n}</span>
              <Modal open={c} title="C" onClose={() => { setC(false); setN(n + 1); }}><button type="button">In C</button></Modal>
            </Modal>
          </Modal>
        </main>
      );
    }
    render(<App />);
    button('Open C')!.focus();
    fireEvent.click(button('Open C')!);
    await flush();
    escape();
    await flush();
    expect(modal('B')!.contains(document.activeElement), `focus on ${desc(document.activeElement)}`).toBe(true);
  });
});

describe('who owns inert is decided by identity, not by value', () => {
  function Page({ open }: { open: boolean }) {
    return (
      <>
        <nav id="sidebar"><a href="#a">Projects</a><span id="child">x</span></nav>
        <main><Modal open={open} title="Rename" onClose={noop}><input aria-label="Name" /></Modal></main>
      </>
    );
  }
  const sidebar = () => document.getElementById('sidebar')!;

  it('the page takes the kit\'s inert off: it is put back while open, and off after close', async () => {
    const { rerender } = render(<Page open={false} />);
    rerender(<Page open />);
    expect(sidebar().hasAttribute('inert')).toBe(true);
    sidebar().removeAttribute('inert');
    await flush();
    expect(sidebar().hasAttribute('inert'), 'put back behind the modal').toBe(true);
    await flush();
    rerender(<Page open={false} />);
    expect(sidebar().hasAttribute('inert'), 'the page never made it inert: live after close').toBe(false);
    expect(__kitInertCount()).toBe(0);
  });

  it('off, then on again by the page: the page\'s, inert after close', async () => {
    const { rerender } = render(<Page open={false} />);
    rerender(<Page open />);
    sidebar().removeAttribute('inert');
    await flush();
    sidebar().setAttribute('inert', '');
    await flush();
    rerender(<Page open={false} />);
    expect(sidebar().hasAttribute('inert')).toBe(true);
  });

  for (const value of ['', 'inert', 'true']) {
    it(`the page writes inert="${value}" on an element the kit marked: it stays after close`, async () => {
      const { rerender } = render(<Page open={false} />);
      rerender(<Page open />);
      sidebar().setAttribute('inert', value);
      await flush();
      rerender(<Page open={false} />);
      expect(sidebar().getAttribute('inert'), `inert="${value}" was undone`).toBe(value);
      expect(__kitInertCount()).toBe(0);
    });
  }

  it('written in the same commit the modal closes in: still the page\'s', () => {
    const { rerender } = render(<Page open={false} />);
    rerender(<Page open />);
    sidebar().setAttribute('inert', 'inert');
    rerender(<Page open={false} />);
    expect(sidebar().hasAttribute('inert')).toBe(true);
  });

  it('the page writes inert and opens a second modal in the same commit: the page\'s, after both close', async () => {
    // The branch is walked by the second modal before the first one has read the page's write.
    const side = document.createElement('nav');
    side.id = 'side';
    side.innerHTML = '<a href="#x">Side</a>';
    document.body.appendChild(side);
    function Two({ a, b }: { a: boolean; b: boolean }) {
      return (
        <main>
          <Modal open={a} title="A" onClose={noop}><button type="button">In A</button></Modal>
          <Modal open={b} title="B" onClose={noop}><button type="button">In B</button></Modal>
        </main>
      );
    }
    const { rerender } = render(<Two a b={false} />);
    await flush();
    expect(side.getAttribute('inert')).toBe('inert');
    act(() => { side.setAttribute('inert', ''); rerender(<Two a b />); });
    await flush();
    rerender(<Two a b={false} />);
    await flush();
    expect(side.getAttribute('inert'), 'the page\'s inert was undone when B closed').toBe('');
    rerender(<Two a={false} b={false} />);
    await flush();
    expect(side.getAttribute('inert'), 'the page\'s inert was undone when A closed').toBe('');
    expect(__kitInertCount()).toBe(0);
  });

  it('toggleAttribute inside a branch the kit marked stays the page\'s', async () => {
    const { rerender } = render(<Page open={false} />);
    rerender(<Page open />);
    document.getElementById('child')!.toggleAttribute('inert', true);
    await flush();
    rerender(<Page open={false} />);
    expect(document.getElementById('child')!.hasAttribute('inert')).toBe(true);
    expect(sidebar().hasAttribute('inert')).toBe(false);
  });
});

describe('callbacks are the latest render\'s', () => {
  it('Escape calls the onClose of the latest render', () => {
    const calls: number[] = [];
    function App({ n }: { n: number }) {
      return <main><button type="button">Opener</button><Modal open title="M" onClose={() => calls.push(n)}><input aria-label="Name" /></Modal></main>;
    }
    const { rerender } = render(<App n={1} />);
    rerender(<App n={2} />);
    rerender(<App n={3} />);
    escape();
    expect(calls).toEqual([3]);
  });

  it('a Popover calls the onOpenChange of the latest render', () => {
    const calls: string[] = [];
    function App({ n }: { n: number }) {
      return <main><Popover label="Notify" onOpenChange={(o) => calls.push(`${n}:${o}`)}>{() => <p>Body</p>}</Popover></main>;
    }
    const { rerender } = render(<App n={1} />);
    rerender(<App n={2} />);
    const t = document.querySelector<HTMLElement>('button[aria-haspopup="dialog"]')!;
    t.focus();
    fireEvent.click(t);
    rerender(<App n={3} />);
    escape();
    expect(calls).toEqual(['2:true', '3:false']);
  });

  it('a re-render does not register a Popover\'s listeners again', () => {
    function App({ n }: { n: number }) {
      return <main><span>{n}</span><Popover label="Notify" onOpenChange={() => {}}>{() => <p>Body</p>}</Popover></main>;
    }
    const { rerender } = render(<App n={1} />);
    const t = document.querySelector<HTMLElement>('button[aria-haspopup="dialog"]')!;
    t.focus();
    fireEvent.click(t);
    const spy = vi.spyOn(document, 'addEventListener');
    try {
      rerender(<App n={2} />);
      rerender(<App n={3} />);
      expect(spy.mock.calls.map((c) => c[0]), 'listeners added again on a re-render').toEqual([]);
    } finally {
      spy.mockRestore();
    }
  });

  it('a Flyout calls the onDismiss of the latest render', () => {
    const calls: number[] = [];
    function App({ n }: { n: number }) {
      const anchor = useRef<HTMLButtonElement>(null);
      return (
        <main>
          <button ref={anchor} type="button">Alerts</button>
          <Flyout id="f" open anchorRef={anchor} labelledBy="fh" onDismiss={() => calls.push(n)}><h2 id="fh">Alerts</h2></Flyout>
        </main>
      );
    }
    const { rerender } = render(<App n={1} />);
    rerender(<App n={2} />);
    escape();
    expect(calls).toEqual([2]);
  });
});

describe('the mirror', () => {
  it('joins the text nodes of a live region behind a modal with spaces', async () => {
    function App({ saved }: { saved: boolean }) {
      return (
        <>
          <main><p role="status">{saved && <><span>Saved</span><span>3 files</span></>}</p></main>
          <Modal open title="Rename" onClose={noop}><input aria-label="Name" /></Modal>
        </>
      );
    }
    const { rerender } = render(<App saved={false} />);
    await flush();
    rerender(<App saved />);
    await flush();
    await new Promise((r) => setTimeout(r, 80));
    expect(announcerText()).toContain('Saved 3 files');
  });
});
