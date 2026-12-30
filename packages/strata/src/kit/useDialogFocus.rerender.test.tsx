// @vitest-environment jsdom
/**
 * Layers stay put when the page re-renders, and inert the page writes is the page's.
 *
 *  - A modal's parent re-renders while a layer is open over it, with inline
 *    handlers (`onClose={() => setOpen(false)}`, a new function each render):
 *    the modal is not pushed back on top of the layer stack. Escape in a popup
 *    inside a dialog closes the popup; stacked modals in one component give
 *    focus back to the right triggers; a confirm over a Drawer keeps Tab, and
 *    Escape closes only the confirm.
 *  - Inert the page writes on an element while a modal is open is the page's:
 *    the modal leaves it inert when it closes (one modal or two). Inert the page
 *    takes off while a modal is open is put back, and freed on close.
 *  - What a live region behind a modal says is mirrored without the labels of
 *    its controls; a modal opened with focus on `<body>` closes into `main`.
 *  - The assertive region of the announcer is `role="alert"`; Escape in a
 *    popover opened over a context menu closes only the popover.
 */
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { useEffect, useState, type ReactNode } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { ANNOUNCER, announcerRoot, announcerText } from './announce';
import { Button } from './Button';
import { Dialog, DialogHost, confirmDialog } from './Dialog';
import { Drawer } from './Drawer';
import { ErrorState } from './ErrorState';
import { Listbox } from './Listbox';
import { Menu } from './Menu';
import { Modal } from './Modal';
import { Popover } from './Popover';
import { SearchSelect } from './SearchSelect';
import { __openOverlayCount } from './useDialogFocus';
import { __resetDialogsForTests, __resetToastsForTests } from './testing';
import { inertProps } from './testutil/inertProps';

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
const modal = (title?: string) => (title ? modals().find((m) => m.querySelector('h2')?.textContent === title) : modals()[0]) ?? null;
const button = (text: string) => Array.from(document.querySelectorAll<HTMLElement>('button')).find((b) => b.textContent?.trim() === text)!;
const desc = (el: Element | null) => (el ? `${el.tagName} "${(el.getAttribute('aria-label') ?? el.textContent ?? '').trim().slice(0, 30)}"` : 'nothing');

/** Re-renders whatever holds it, with a new inline handler each time. */
let tick: () => void = noop;
function Ticking({ children }: { children: (n: number) => ReactNode }) {
  const [n, setN] = useState(0);
  useEffect(() => { tick = () => act(() => setN((x) => x + 1)); return () => { tick = noop; }; }, []);
  return <>{children(n)}</>;
}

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

describe('a parent that re-renders while a layer is open over its modal', () => {
  const popups: [string, () => ReactNode, () => void, () => boolean][] = [
    ['Listbox',
      () => <Listbox ariaLabel="Role" value="viewer" onChange={() => tick()} options={[{ value: 'viewer', label: 'Viewer' }, { value: 'editor', label: 'Editor' }]} />,
      () => { const t = document.querySelector<HTMLElement>('button[role="combobox"]')!; t.focus(); fireEvent.keyDown(t, { key: 'ArrowDown' }); },
      () => document.querySelector('button[role="combobox"]')!.getAttribute('aria-expanded') === 'true'],
    ['SearchSelect',
      () => <SearchSelect ariaLabel="Team" value="" onChange={() => tick()} options={[{ value: 'a', label: 'Alpha' }, { value: 'b', label: 'Beta' }]} />,
      () => { const t = document.querySelector<HTMLElement>('[data-search-select-trigger]')!; t.focus(); fireEvent.click(t); },
      () => !!document.querySelector('input[role="combobox"]')],
    ['Menu',
      () => <Menu label="Expiry" items={[{ label: 'Never', onSelect: () => tick() }]} />,
      () => { const t = document.querySelector<HTMLElement>('button[aria-haspopup="menu"]')!; t.focus(); fireEvent.click(t); },
      () => !!document.querySelector('[role="menu"]')],
    ['Popover',
      () => <Popover label="Notify" onOpenChange={() => {}}>{() => <label><input type="checkbox" onChange={() => tick()} /> Email them a link</label>}</Popover>,
      () => { const t = document.querySelector<HTMLElement>('[aria-modal="true"] button[aria-haspopup="dialog"]')!; t.focus(); fireEvent.click(t); },
      () => !!document.querySelector('[data-popover-layer]')],
  ];
  for (const [name, part, openIt, isOpen] of popups) {
    it(`${name} in a dialog: Escape after a re-render closes the ${name} only`, () => {
      function App() {
        const [open, setOpen] = useState(false);
        return (
          <Ticking>{(n) => (
            <main>
              <span>{n}</span>
              <button type="button" onClick={() => setOpen(true)}>Pick role</button>
              <Dialog open={open} title="Pick role" onClose={() => setOpen(false)}>{part()}</Dialog>
            </main>
          )}</Ticking>
        );
      }
      render(<App />);
      button('Pick role').focus();
      fireEvent.click(button('Pick role'));
      openIt();
      expect(isOpen(), `${name} opened`).toBe(true);
      const depth = __openOverlayCount();
      tick(); tick();
      expect(__openOverlayCount(), 'a re-render changes nothing on the layer stack').toBe(depth);
      escape();
      expect(isOpen(), `${name} closed`).toBe(false);
      expect(modal(), `Escape in the ${name} closed the dialog`).not.toBeNull();
      expect(modal()!.contains(document.activeElement), `focus is on ${desc(document.activeElement)}`).toBe(true);
      tick();
      escape();
      expect(modal(), 'the next Escape closes the dialog').toBeNull();
      expect(document.activeElement).toBe(button('Pick role'));
      expect(__openOverlayCount()).toBe(0);
    });
  }

  it('the popup\'s own change re-renders the dialog\'s parent (ticking "Email them a link"): Escape closes the popover only', () => {
    function Invite() {
      const [open, setOpen] = useState(false);
      const [notify, setNotify] = useState(false);
      return (
        <main>
          <button type="button" onClick={() => setOpen(true)}>Invite people</button>
          <Dialog open={open} title="Invite" onClose={() => setOpen(false)}>
            <Popover label="Notify">{() => <label><input type="checkbox" checked={notify} onChange={(e) => setNotify(e.target.checked)} /> Email them a link</label>}</Popover>
          </Dialog>
        </main>
      );
    }
    render(<Invite />);
    fireEvent.click(button('Invite people'));
    const notify = modal()!.querySelector<HTMLElement>('button[aria-haspopup="dialog"]')!;
    notify.focus();
    fireEvent.click(notify);
    const box = document.querySelector<HTMLInputElement>('[data-popover-layer] input[type="checkbox"]')!;
    box.focus();
    fireEvent.click(box);
    expect(box.checked).toBe(true);
    escape();
    expect(document.querySelector('[data-popover-layer]'), 'Notify closed').toBeNull();
    expect(modal(), 'Invite is still open').not.toBeNull();
    expect(document.activeElement).toBe(notify);
  });

  it('stacked modals in one component: closing the inner then the outer lands on each one\'s trigger', () => {
    function Stacked() {
      const [a, setA] = useState(false);
      const [b, setB] = useState(false);
      return (
        <Ticking>{() => (
          <main>
            <button type="button" onClick={() => setA(true)}>Open A</button>
            <Modal open={a} title="A" onClose={() => setA(false)}><button type="button" onClick={() => setB(true)}>Open B from A</button></Modal>
            <Modal open={b} title="B" onClose={() => setB(false)}><button type="button" onClick={() => setB(false)}>Done</button></Modal>
          </main>
        )}</Ticking>
      );
    }
    render(<Stacked />);
    button('Open A').focus();
    fireEvent.click(button('Open A'));
    button('Open B from A').focus();
    fireEvent.click(button('Open B from A'));
    expect(modal('B')!.contains(document.activeElement)).toBe(true);
    tick(); tick();
    expect(modal('A')!.closest('[inert]'), 'A is still under B').not.toBeNull();
    escape();
    expect(modal('B'), 'Escape closed B').toBeNull();
    expect(modal('A'), 'Escape left A').not.toBeNull();
    expect(document.activeElement, `focus on ${desc(document.activeElement)}`).toBe(button('Open B from A'));
    // B's own button, after another re-render.
    fireEvent.click(button('Open B from A'));
    tick();
    fireEvent.click(button('Done'));
    expect(document.activeElement, `focus on ${desc(document.activeElement)}`).toBe(button('Open B from A'));
    tick();
    escape();
    expect(modals()).toHaveLength(0);
    expect(document.activeElement, `focus on ${desc(document.activeElement)}`).toBe(button('Open A'));
    expect(document.querySelectorAll('[inert]')).toHaveLength(0);
  });

  it('a confirm over a Drawer: Tab stays in the confirm and Escape closes only the confirm', async () => {
    function Service() {
      const [open, setOpen] = useState(false);
      return (
        <Ticking>{() => (
          <>
            <main><button type="button" onClick={() => setOpen(true)}>Open the service</button></main>
            <Drawer open={open} title="Service" onClose={() => setOpen(false)}>
              <Button onClick={() => { void confirmDialog({ title: 'Disable it?', confirmLabel: 'Disable' }); }}>Disable the service</Button>
            </Drawer>
          </>
        )}</Ticking>
      );
    }
    // The host sits outside what re-renders: only the drawer's parent does, as in the drawer example.
    render(<><Service /><DialogHost /></>);
    button('Open the service').focus();
    fireEvent.click(button('Open the service'));
    button('Disable the service').focus();
    fireEvent.click(button('Disable the service'));
    await flush();
    const confirm = () => modals().find((m) => m.textContent?.includes('Disable it?')) ?? null;
    expect(confirm()).not.toBeNull();
    tick(); tick();
    for (const shift of [false, false, false, true, true]) {
      const before = document.activeElement;
      tab(shift);
      expect(confirm()!.contains(document.activeElement), `Tab went to ${desc(document.activeElement)}`).toBe(true);
      if (confirm()!.querySelectorAll('button').length > 1) expect(document.activeElement, 'Tab moves').not.toBe(before);
    }
    escape();
    await flush();
    expect(confirm(), 'Escape closed the confirm').toBeNull();
    expect(modal('Service'), 'the drawer under it stays').not.toBeNull();
    expect(document.activeElement).toBe(button('Disable the service'));
    expect(document.querySelector('main')!.closest('[inert]'), 'the page is still inert under the drawer').not.toBeNull();
    tick();
    escape();
    expect(modals()).toHaveLength(0);
    expect(document.activeElement).toBe(button('Open the service'));
    expect(document.querySelectorAll('[inert]')).toHaveLength(0);
  });
});

describe('inert the page writes while a modal is open is the page\'s', () => {
  function Shell({ open, collapsed }: { open: boolean; collapsed: boolean }) {
    return (
      <>
        <nav id="sidebar" {...(collapsed ? inertProps : {})}><a href="#a">Projects</a></nav>
        <main><Modal open={open} title="Rename" onClose={noop}><input aria-label="Name" /></Modal></main>
      </>
    );
  }
  const sidebar = () => document.getElementById('sidebar')!;

  it('inert added during the modal stays after it closes', async () => {
    const { rerender } = render(<Shell open={false} collapsed={false} />);
    rerender(<Shell open collapsed={false} />);
    expect(sidebar().hasAttribute('inert'), 'the modal marks the sidebar').toBe(true);
    rerender(<Shell open collapsed />);
    await flush();
    rerender(<Shell open={false} collapsed />);
    expect(sidebar().hasAttribute('inert'), 'the page collapsed it: it stays inert').toBe(true);
  });

  it('inert taken off during the modal is put back, and the page has it off after close', async () => {
    const { rerender } = render(<Shell open={false} collapsed />);
    rerender(<Shell open collapsed />);
    rerender(<Shell open collapsed={false} />);
    await flush();
    expect(sidebar().hasAttribute('inert'), 'still inert behind the modal').toBe(true);
    rerender(<Shell open={false} collapsed={false} />);
    expect(sidebar().hasAttribute('inert'), 'the page expanded it: live after close').toBe(false);
  });

  it('two modals: inert the page adds under both stays after both close, in either order', async () => {
    function Two({ a, b, collapsed }: { a: boolean; b: boolean; collapsed: boolean }) {
      return (
        <>
          <nav id="sidebar" {...(collapsed ? inertProps : {})}><a href="#a">Projects</a></nav>
          <main>
            <Modal open={a} title="A" onClose={noop}><button type="button">In A</button></Modal>
            <Modal open={b} title="B" onClose={noop}><button type="button">In B</button></Modal>
          </main>
        </>
      );
    }
    for (const order of ['top first', 'under first'] as const) {
      const { rerender, unmount } = render(<Two a={false} b={false} collapsed={false} />);
      rerender(<Two a b={false} collapsed={false} />);
      rerender(<Two a b collapsed={false} />);
      rerender(<Two a b collapsed />);
      await flush();
      rerender(order === 'top first' ? <Two a b={false} collapsed /> : <Two a={false} b collapsed />);
      expect(sidebar().hasAttribute('inert'), `${order}: inert under the one still open`).toBe(true);
      rerender(<Two a={false} b={false} collapsed />);
      expect(sidebar().hasAttribute('inert'), `${order}: the page's inert stays after both close`).toBe(true);
      expect(document.querySelectorAll('[inert]'), `${order}: nothing else is left inert`).toHaveLength(1);
      unmount();
    }
  });
});

describe('what is mirrored and where focus lands', () => {
  it('a live region behind a modal is said without its controls\' labels', async () => {
    function App({ failed }: { failed: boolean }) {
      return (
        <>
          <main>{failed && <ErrorState error={new Error('The list failed to load')} onRetry={noop} />}</main>
          <Modal open title="Rename" onClose={noop}><input aria-label="Name" /></Modal>
        </>
      );
    }
    const { rerender } = render(<App failed={false} />);
    await flush();
    rerender(<App failed />);
    await flush();
    await new Promise((r) => setTimeout(r, 80));
    const said = announcerText();
    expect(said).toContain('The list failed to load');
    expect(said, `said "${said}"`).not.toMatch(/Retry|loadRetry/);
  });

  it('a confirm opened with focus on <body> closes into main, not <body>', async () => {
    render(<><main><p>Page</p></main><DialogHost /></>);
    (document.activeElement as HTMLElement | null)?.blur();
    expect(document.activeElement).toBe(document.body);
    let asked: Promise<boolean> | undefined;
    act(() => { asked = confirmDialog({ title: 'Sign out?' }); });
    await flush();
    escape();
    await asked;
    await flush();
    expect(document.activeElement, `focus on ${desc(document.activeElement)}`).toBe(document.querySelector('main'));
  });

  it('the announcer\'s assertive region is an alert', () => {
    const root = announcerRoot()!;
    expect(root.querySelector('[data-announce-assertive]')!.getAttribute('role')).toBe('alert');
    expect(root.querySelector('[data-announce-polite]')!.getAttribute('role')).toBe('status');
  });

  it('Escape in a popover opened over a context menu closes only the popover', () => {
    function App() {
      const [tip, setTip] = useState(false);
      return (
        <>
          <Menu trigger="context" label="Row" items={[{ label: 'Copy', onSelect: noop }]}><p>Row</p></Menu>
          <button type="button" data-show-tip onClick={() => setTip(true)}>Show tip</button>
          <Popover label="Tip" open={tip} onOpenChange={setTip}>{() => <p>Right-click a row for more.</p>}</Popover>
        </>
      );
    }
    render(<App />);
    const target = document.querySelector<HTMLElement>('[data-context-menu-target]')!;
    fireEvent.contextMenu(target, { clientX: 10, clientY: 10 });
    expect(document.querySelector('[role="menu"]'), 'the context menu opened').not.toBeNull();
    // Opened from code (a timer, a tour), not by a press: the context menu stays open under it.
    act(() => { (document.querySelector('[data-show-tip]') as HTMLElement).click(); });
    const tipPanel = () => document.querySelector('[data-popover-layer]:not([data-context-menu])');
    expect(document.querySelector('[role="menu"]'), 'the context menu is still open').not.toBeNull();
    expect(tipPanel(), 'the popover opened').not.toBeNull();
    fireEvent.keyDown(tipPanel()!, { key: 'Escape' });
    expect(tipPanel(), 'Escape closed the popover').toBeNull();
    expect(document.querySelector('[role="menu"]'), 'Escape in the popover left the context menu open').not.toBeNull();
  });
});
