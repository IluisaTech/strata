// @vitest-environment jsdom
/**
 * The layer model around a modal, as a person meets it:
 *
 *  - a Dialog opened from a Popover keeps Tab and Shift+Tab to itself, and the
 *    popover stays open under it (so the dialog stays mounted);
 *  - Escape in a popup inside a modal (Listbox, SearchSelect, Menu, Popover)
 *    closes that popup only; the next Escape closes the modal;
 *  - everything outside an open modal is inert, live regions included, and
 *    stays so as the page changes behind it; what a live region behind it says
 *    is said through the kit's announcer, which is never inert and holds no
 *    control;
 *  - two modals mark the same element twice, and it comes back only when both
 *    have closed, in order or out of order; closing out of order hands focus
 *    on, never to `<body>`.
 *
 * `tab()` plays the browser: when the keydown is not prevented, focus moves to
 * the next element a browser would reach (tabIndex >= 0, enabled, not inert).
 */
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { useState, type ReactNode } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { ANNOUNCER, announce, announcerText } from './announce';
import { Button } from './Button';
import { Dialog, DialogHost, confirmDialog } from './Dialog';
import { ErrorState } from './ErrorState';
import { Field } from './Field';
import { Listbox } from './Listbox';
import { Menu } from './Menu';
import { Modal } from './Modal';
import { Popover } from './Popover';
import { SearchSelect } from './SearchSelect';
import { ToastRegion, pushToast } from './Toast';
import { __openOverlayCount } from './useDialogFocus';
import { __resetDialogsForTests, __resetToastsForTests } from './testing';

afterEach(() => {
  cleanup();
  __resetDialogsForTests();
  __resetToastsForTests();
  document.body.querySelector(`[${ANNOUNCER}]`)?.remove();
  document.body.innerHTML = '';
});

const noop = () => {};
/** Lets the MutationObservers deliver. */
const flush = () => act(async () => { await new Promise((r) => setTimeout(r, 0)); });

function browserStops(): HTMLElement[] {
  return Array.from(document.querySelectorAll<HTMLElement>('a[href], button, input, select, textarea, [tabindex]'))
    .filter((el) => el.tabIndex >= 0 && !(el as HTMLButtonElement).disabled && !el.closest('[inert]'));
}

function tab(shift = false) {
  const from = (document.activeElement as HTMLElement | null) ?? document.body;
  const sent = from.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', shiftKey: shift, bubbles: true, cancelable: true }));
  if (!sent) return;
  const stops = browserStops();
  const next = shift
    ? stops.filter((el) => el.compareDocumentPosition(from) & Node.DOCUMENT_POSITION_FOLLOWING && !el.contains(from)).pop()
    : stops.find((el) => from.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING && !el.contains(from));
  if (next) next.focus(); else from.blur();
}

const escape = () => fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' });
const modal = () => document.querySelector<HTMLElement>('[role="dialog"][aria-modal="true"]');
const desc = (el: Element | null) => (el ? `${el.tagName} "${(el.getAttribute('aria-label') ?? el.textContent ?? '').trim().slice(0, 30)}"` : 'nothing');

/**
 * Every element outside the open modal(s) and the announcer that a person could
 * reach: a Tab stop or a control, not under `inert`. Measured over the whole
 * document, not a few selectors.
 */
function liveOutside(keep: Element | null = modal()?.parentElement ?? null): Element[] {
  const CONTROL = 'a[href], button, input, select, textarea, summary, [tabindex], [role="button"], [role="link"], [contenteditable]';
  return Array.from(document.body.querySelectorAll(CONTROL)).filter((el) =>
    !el.closest('[inert]') && !(keep && keep.contains(el)) && !el.closest(`[${ANNOUNCER}]`));
}

describe('a Dialog opened from a Popover', () => {
  function Share() {
    const [open, setOpen] = useState(false);
    return (
      <>
        <button type="button">Before</button>
        <Popover label="Share">
          {() => (
            <div>
              <button type="button" onClick={() => setOpen(true)}>Invite people</button>
              <Dialog open={open} title="Invite" onClose={() => setOpen(false)}>
                <Field label="Email"><input /></Field>
                <Button onClick={noop}>Send</Button>
              </Dialog>
            </div>
          )}
        </Popover>
        <button type="button">After</button>
      </>
    );
  }

  it('keeps Tab and Shift+Tab in the dialog, and the popover and the typed text stay', () => {
    render(<Share />);
    fireEvent.click(document.querySelector('button[aria-haspopup]')!);
    fireEvent.click(Array.from(document.querySelectorAll('button')).find((b) => b.textContent === 'Invite people')!);
    const dialog = modal()!;
    expect(dialog, 'the dialog opened').not.toBeNull();
    const input = dialog.querySelector('input')!;
    expect(document.activeElement).toBe(input);
    fireEvent.change(input, { target: { value: 'ada@example.com' } });
    for (const shift of [false, false, false, false, true, true, true, true, true]) {
      tab(shift);
      expect(modal(), `${shift ? 'Shift+Tab' : 'Tab'} unmounted the dialog`).not.toBeNull();
      expect(modal()!.contains(document.activeElement), `${shift ? 'Shift+Tab' : 'Tab'} went to ${desc(document.activeElement)}`).toBe(true);
    }
    expect(document.querySelector('[data-popover-layer]'), 'the popover stayed open').not.toBeNull();
    expect(modal()!.querySelector('input')!.value).toBe('ada@example.com');
  });

  it('Escape closes the dialog only, and focus goes back to what opened it in the popover', () => {
    render(<Share />);
    fireEvent.click(document.querySelector('button[aria-haspopup]')!);
    const opener = Array.from(document.querySelectorAll('button')).find((b) => b.textContent === 'Invite people')!;
    opener.focus();
    fireEvent.click(opener);
    escape();
    expect(modal()).toBeNull();
    expect(document.querySelector('[data-popover-layer]'), 'the popover is still open').not.toBeNull();
    expect(document.activeElement).toBe(opener);
  });

  it('Escape in a Menu or a Popover inside that dialog closes it only: the dialog and the popover under it stay', () => {
    function Nested() {
      const [open, setOpen] = useState(false);
      return (
        <Popover label="Share">
          {() => (
            <div>
              <button type="button" onClick={() => setOpen(true)}>Invite people</button>
              <Dialog open={open} title="Invite" onClose={() => setOpen(false)}>
                <Menu label="Expiry" items={[{ label: 'Never', onSelect: noop }]} />
                <Popover label="Notify">{() => <label><input type="checkbox" /> Email them</label>}</Popover>
              </Dialog>
            </div>
          )}
        </Popover>
      );
    }
    render(<Nested />);
    fireEvent.click(document.querySelector('button[aria-haspopup]')!);
    fireEvent.click(Array.from(document.querySelectorAll('button')).find((b) => b.textContent === 'Invite people')!);
    for (const [kind, sel] of [['Menu', 'button[aria-haspopup="menu"]'], ['Popover', '[aria-modal="true"] button[aria-haspopup="dialog"]']] as const) {
      const trigger = modal()!.querySelector<HTMLElement>(sel)!;
      trigger.focus();
      fireEvent.click(trigger);
      expect(trigger.getAttribute('aria-expanded'), `${kind} opened`).toBe('true');
      const inner = document.activeElement ?? trigger;
      fireEvent.keyDown(inner, { key: 'Escape' });
      expect(modal(), `Escape in the ${kind} closed the dialog`).not.toBeNull();
      expect(document.querySelectorAll('[data-popover-layer]').length, `Escape in the ${kind} left only the outer popover`).toBe(1);
      expect(trigger.getAttribute('aria-expanded')).toBe('false');
    }
  });

  it('a Dialog opened from a Menu item keeps Tab in it', () => {
    function FromMenu() {
      const [open, setOpen] = useState(false);
      return (
        <>
          <Menu label="Actions" items={[{ label: 'Rename', onSelect: () => setOpen(true) }]} />
          <Dialog open={open} title="Rename" onClose={() => setOpen(false)}>
            <Field label="Name"><input /></Field>
            <Button onClick={noop}>Save</Button>
          </Dialog>
        </>
      );
    }
    render(<FromMenu />);
    const trigger = document.querySelector<HTMLElement>('button[aria-haspopup="menu"]')!;
    trigger.focus();
    fireEvent.click(trigger);
    fireEvent.click(document.querySelector('[role="menuitem"]')!);
    expect(modal()).not.toBeNull();
    for (const shift of [false, false, false, true, true, true]) {
      tab(shift);
      expect(modal()?.contains(document.activeElement), `went to ${desc(document.activeElement)}`).toBe(true);
    }
    escape();
    expect(modal()).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });
});

describe('Escape in a popup inside a modal closes the popup only', () => {
  function InDialog({ children }: { children: ReactNode }) {
    const [open, setOpen] = useState(true);
    return <Dialog open={open} title="Filters" onClose={() => setOpen(false)}>{children}</Dialog>;
  }
  const cases: [string, () => ReactNode, () => void, () => boolean][] = [
    ['Listbox',
      () => <Listbox ariaLabel="Region" value="eu" onChange={noop} options={[{ value: 'eu', label: 'EU' }, { value: 'us', label: 'US' }]} />,
      () => { const t = document.querySelector<HTMLElement>('button[role="combobox"]')!; t.focus(); fireEvent.keyDown(t, { key: 'ArrowDown' }); },
      () => document.querySelector('button[role="combobox"]')!.getAttribute('aria-expanded') === 'true'],
    ['SearchSelect',
      () => <SearchSelect ariaLabel="Cluster" value="" onChange={noop} options={[{ value: 'a', label: 'Alpha' }, { value: 'b', label: 'Beta' }]} />,
      () => { const t = document.querySelector<HTMLElement>('[data-search-select-trigger]')!; t.focus(); fireEvent.click(t); },
      () => !!document.querySelector('input[role="combobox"]')],
    ['Menu',
      () => <Menu label="More" items={[{ label: 'Copy', onSelect: noop }, { label: 'Move', onSelect: noop }]} />,
      () => { const t = document.querySelector<HTMLElement>('button[aria-haspopup="menu"]')!; t.focus(); fireEvent.click(t); },
      () => !!document.querySelector('[role="menu"]')],
    ['Popover',
      () => <Popover label="Columns">{() => <label><input type="checkbox" /> Owner</label>}</Popover>,
      () => { const t = document.querySelector<HTMLElement>('button[aria-haspopup="dialog"]')!; t.focus(); fireEvent.click(t); },
      () => !!document.querySelector('[data-popover-layer]')],
  ];
  for (const [name, part, openIt, isOpen] of cases) {
    it(`${name}: the first Escape closes it and focus is on its trigger; the dialog closes on the next`, () => {
      render(<InDialog>{part()}</InDialog>);
      openIt();
      expect(isOpen(), `${name} opened`).toBe(true);
      escape();
      expect(isOpen(), `${name} closed`).toBe(false);
      expect(modal(), `the dialog is still open after Escape in the ${name}`).not.toBeNull();
      expect(modal()!.contains(document.activeElement), `focus is on ${desc(document.activeElement)}`).toBe(true);
      expect(document.activeElement?.getAttribute('aria-haspopup') ?? document.activeElement?.getAttribute('role')).toBeTruthy();
      escape();
      expect(modal(), 'the second Escape closes the dialog').toBeNull();
      expect(__openOverlayCount()).toBe(0);
    });
  }
});

describe('Tab in an open SearchSelect inside a modal moves on to the next field', () => {
  function Form() {
    return (
      <Dialog open title="Invite" onClose={noop}>
        <input aria-label="Email" />
        <SearchSelect ariaLabel="Team" value="" onChange={noop} options={[{ value: 'a', label: 'Alpha' }]} />
        <input aria-label="Expiry" />
      </Dialog>
    );
  }
  for (const shift of [false, true]) {
    it(`${shift ? 'Shift+Tab' : 'Tab'} closes the list and lands on ${shift ? 'Email' : 'Expiry'}, not on the dialog's ${shift ? 'last' : 'first'} control`, () => {
      render(<Form />);
      const t = document.querySelector<HTMLElement>('[data-search-select-trigger]')!;
      t.focus();
      fireEvent.click(t);
      expect(document.activeElement?.getAttribute('role')).toBe('combobox');
      act(() => tab(shift));
      expect(document.querySelector('input[role="combobox"]'), 'the list closed').toBeNull();
      expect(document.activeElement?.getAttribute('aria-label')).toBe(shift ? 'Email' : 'Expiry');
    });
  }
});

describe('everything outside an open modal is inert; the announcer speaks for it', () => {
  it('marks live regions and the controls inside them inert too; the announcer root stays live and holds no control', () => {
    function App({ open }: { open: boolean }) {
      return (
        <div id="app">
          <nav><a href="#x">Home</a></nav>
          <ErrorState error={new Error('The list did not load')} onRetry={noop} />
          <p role="status">Saved</p>
          <section><Dialog open={open} title="Rename" onClose={noop}><input aria-label="Name" /></Dialog><button type="button">Beside</button></section>
        </div>
      );
    }
    const { rerender } = render(<App open />);
    expect(liveOutside().map(desc)).toEqual([]);
    expect(document.querySelector('[role="alert"]')!.closest('[inert]'), 'the ErrorState is inert').not.toBeNull();
    const root = document.body.querySelector(`:scope > [${ANNOUNCER}]`);
    expect(root, 'the announcer root is a child of body').not.toBeNull();
    expect(root!.closest('[inert]')).toBeNull();
    expect(root!.querySelectorAll('a, button, input, select, textarea, [tabindex]')).toHaveLength(0);
    rerender(<App open={false} />);
    expect(document.querySelectorAll('[inert]')).toHaveLength(0);
  });

  it('walks into every ancestor of the modal, main included: what sits beside it there is inert', () => {
    render(
      <div id="app">
        <header><a href="#top">Logo</a></header>
        <main>
          <h1>Members</h1>
          <button type="button" data-beside>Invite</button>
          <section><Dialog open title="Remove" onClose={noop}><Button onClick={noop}>Remove</Button></Dialog><a href="#row">Row</a></section>
        </main>
      </div>,
    );
    expect(liveOutside().map(desc)).toEqual([]);
    expect(document.querySelector('[data-beside]')!.closest('[inert]'), 'a button in main beside the modal').not.toBeNull();
    expect(document.querySelector('main')!.hasAttribute('inert'), 'main itself holds the modal').toBe(false);
  });

  it('says through the announcer what a toast, a status, an error and a log behind the modal say', async () => {
    function App({ error }: { error: boolean }) {
      const [line, setLine] = useState('');
      return (
        <div>
          <main>
            <p role="status" data-route>{line}</p>
            <div role="log" aria-live="polite" data-log><div>build started</div></div>
            {error && <ErrorState error={new Error('The upload failed')} onRetry={noop} />}
            <button type="button" data-route-change onClick={() => setLine('Checkbox page')}>go</button>
          </main>
          <ToastRegion />
          <Dialog open title="Rename" onClose={noop}><input aria-label="Name" /></Dialog>
        </div>
      );
    }
    const { rerender } = render(<App error={false} />);
    await flush();
    act(() => { pushToast({ kind: 'success', message: 'Toast during modal' }); });
    await flush();
    expect(announcerText('polite')).toContain('Toast during modal');
    act(() => { (document.querySelector('[data-route-change]') as HTMLButtonElement).click(); });
    await flush();
    expect(announcerText('polite')).toContain('Checkbox page');
    act(() => { const d = document.createElement('div'); d.textContent = 'step 2 of 3'; document.querySelector('[data-log]')!.appendChild(d); });
    await flush();
    expect(announcerText('polite')).toBe('step 2 of 3');
    rerender(<App error />);
    await flush();
    expect(announcerText('assertive')).toMatch(/upload failed/i);
    expect(liveOutside().map(desc), 'nothing behind the modal is reachable').toEqual([]);
  });

  it('keeps the page inert as it changes behind the modal: a branch added later, a route swapped, inert taken off', async () => {
    function App({ route }: { route: string }) {
      return (
        <div id="app">
          <main key={route}><h1>{route}</h1><button type="button">{`${route} action`}</button></main>
          <Dialog open title="Delete" onClose={noop}><Button onClick={noop}>Delete</Button></Dialog>
        </div>
      );
    }
    const { rerender } = render(<App route="a" />);
    rerender(<App route="b" />);
    await flush();
    expect(liveOutside().map(desc), 'the route rendered behind the modal').toEqual([]);
    act(() => { const late = document.createElement('div'); late.innerHTML = '<button>Late</button>'; document.body.appendChild(late); });
    await flush();
    expect(liveOutside().map(desc), 'a branch added to body').toEqual([]);
    act(() => { document.querySelector('main')!.closest('[inert]')!.removeAttribute('inert'); });
    await flush();
    expect(liveOutside().map(desc), 'inert taken off a marked branch').toEqual([]);
  });

  it('leaves a popover opened from the modal live, and a modal opened over it', async () => {
    render(
      <>
        <main><button type="button">Page</button></main>
        <Dialog open title="Filters" onClose={noop}><Menu label="More" items={[{ label: 'Copy', onSelect: noop }]} /></Dialog>
        <DialogHost />
      </>,
    );
    fireEvent.click(document.querySelector('button[aria-haspopup="menu"]')!);
    await flush();
    expect(document.querySelector('[data-popover-layer]')!.closest('[inert]'), 'the menu opened from the modal').toBeNull();
    let asked: Promise<boolean> | undefined;
    act(() => { asked = confirmDialog({ title: 'Copy it?' }); });
    await flush();
    const confirm = Array.from(document.querySelectorAll('[aria-modal="true"]')).find((d) => d.textContent?.includes('Copy it?'))!;
    expect(confirm.closest('[inert]'), 'the confirm over the modal').toBeNull();
    escape();
    await asked;
  });

  it('keeps the most recent announcement when a new live region is settling', async () => {
    document.querySelector(`[${ANNOUNCER}]`)?.remove();
    announce('Cleared');
    announce('Read-only');
    await new Promise((resolve) => setTimeout(resolve, 70));
    expect(announcerText('polite')).toBe('Read-only');
  });

  it('announce() says the same message twice in a row', () => {
    announce('Copied');
    return new Promise<void>((done) => setTimeout(() => {
      expect(announcerText('polite')).toBe('Copied');
      const region = document.querySelector('[data-announce-polite]')!;
      const first = region.textContent;
      announce('Copied');
      expect(region.textContent).not.toBe(first);
      expect(announcerText('polite')).toBe('Copied');
      done();
    }, 80));
  });
});

describe('stacked modals share their marks', () => {
  /** Two modals rendered side by side in one parent: both mark the same page, each counted. */
  function Two({ a, b }: { a: boolean; b: boolean }) {
    return (
      <div id="app">
        <main><button type="button" data-trigger-a>Open A</button></main>
        <Modal open={a} title="A" onClose={noop}><button type="button" data-in-a>Open B</button></Modal>
        <Modal open={b} title="B" onClose={noop}><button type="button" data-in-b>Done</button></Modal>
      </div>
    );
  }
  const main = () => document.querySelector('main')!;
  const panelOf = (t: string) => Array.from(document.querySelectorAll('[aria-modal="true"]')).find((p) => p.querySelector('h2')?.textContent === t) ?? null;

  it('closing the top one first keeps the page inert under the other, then frees it', () => {
    const { rerender } = render(<Two a={false} b={false} />);
    (document.querySelector('[data-trigger-a]') as HTMLElement).focus();
    rerender(<Two a b={false} />);
    (document.querySelector('[data-in-a]') as HTMLElement).focus();
    rerender(<Two a b />);
    expect(main().hasAttribute('inert')).toBe(true);
    expect(panelOf('A')!.closest('[inert]'), 'A is inert under B').not.toBeNull();
    rerender(<Two a b={false} />);
    expect(main().hasAttribute('inert'), 'the page is still inert under A').toBe(true);
    expect(panelOf('A')!.closest('[inert]'), 'A is live again').toBeNull();
    expect(document.activeElement?.hasAttribute('data-in-a'), `focus on ${desc(document.activeElement)}`).toBe(true);
    rerender(<Two a={false} b={false} />);
    expect(document.querySelectorAll('[inert]')).toHaveLength(0);
    expect(document.activeElement?.hasAttribute('data-trigger-a')).toBe(true);
  });

  it('closing the one underneath first keeps the page inert under the top one; closing that returns focus to the first trigger', () => {
    const { rerender } = render(<Two a={false} b={false} />);
    (document.querySelector('[data-trigger-a]') as HTMLElement).focus();
    rerender(<Two a b={false} />);
    (document.querySelector('[data-in-a]') as HTMLElement).focus();
    rerender(<Two a b />);
    rerender(<Two a={false} b />);
    expect(main().hasAttribute('inert'), 'the page is still inert under B').toBe(true);
    expect(panelOf('B')!.contains(document.activeElement), `focus stays in B (on ${desc(document.activeElement)})`).toBe(true);
    rerender(<Two a={false} b={false} />);
    expect(document.querySelectorAll('[inert]')).toHaveLength(0);
    expect(document.activeElement?.hasAttribute('data-trigger-a'), `focus on ${desc(document.activeElement)}, not A's trigger`).toBe(true);
  });

  it('closing the one underneath first, with the top one mounted from inside it, hands its opener up: focus lands on the first trigger', () => {
    // B mounts only when opened, so what it gives focus back to is the button in A that opened it.
    function Mounted({ a, b }: { a: boolean; b: boolean }) {
      return (
        <div id="app">
          <main><button type="button" data-trigger-a>Open A</button></main>
          <Modal open={a} title="A" onClose={noop}><button type="button" data-in-a>Open B</button></Modal>
          {b && <Modal open title="B" onClose={noop}><button type="button" data-in-b>Done</button></Modal>}
        </div>
      );
    }
    const { rerender } = render(<Mounted a={false} b={false} />);
    (document.querySelector('[data-trigger-a]') as HTMLElement).focus();
    rerender(<Mounted a b={false} />);
    (document.querySelector('[data-in-a]') as HTMLElement).focus();
    rerender(<Mounted a b />);
    rerender(<Mounted a={false} b />);
    expect(panelOf('B')!.contains(document.activeElement), `focus stays in B (on ${desc(document.activeElement)})`).toBe(true);
    rerender(<Mounted a={false} b={false} />);
    expect(document.querySelectorAll('[inert]')).toHaveLength(0);
    expect(document.activeElement?.hasAttribute('data-trigger-a'), `focus on ${desc(document.activeElement)}, not A's trigger`).toBe(true);
  });

  it('a confirm over a modal from the host marks the page twice and frees it after both', async () => {
    function App({ open }: { open: boolean }) {
      return (<><main><button type="button">Page</button></main><Modal open={open} title="Settings" onClose={noop}><button type="button">Save</button></Modal><DialogHost /></>);
    }
    const { rerender } = render(<App open />);
    let asked: Promise<boolean> | undefined;
    act(() => { asked = confirmDialog({ title: 'Discard changes?' }); });
    await flush();
    escape();
    await asked;
    expect(main().closest('[inert]'), 'the page is still inert under the modal').not.toBeNull();
    rerender(<App open={false} />);
    expect(document.querySelectorAll('[inert]')).toHaveLength(0);
  });
  it('a branch marked around a modal opened inside it is marked whole again once that modal closes', async () => {
    // A is portalled beside the page; B opens inside <main> over it, so A frees <main> and marks around B.
    // When B goes, <main> is inert whole again: left live around inert children, a `main` with
    // `tabindex="-1"` (where a dismissed toast hands focus) could still take focus behind A.
    function App({ b }: { b: boolean }) {
      return (
        <>
          <main tabIndex={-1}><button type="button">Page</button>{b && <Modal open title="B" onClose={noop}><button type="button">In B</button></Modal>}</main>
          <aside><Modal open title="A" onClose={noop}><button type="button">In A</button></Modal></aside>
        </>
      );
    }
    const { rerender } = render(<App b={false} />);
    await flush();
    expect(main().hasAttribute('inert'), 'the page is inert under A').toBe(true);
    rerender(<App b />);
    await flush();
    expect(main().hasAttribute('inert'), 'B lives in <main>: A marks around it').toBe(false);
    expect(panelOf('B')!.closest('[inert]')).toBeNull();
    rerender(<App b={false} />);
    await flush();
    expect(main().hasAttribute('inert'), '<main> is inert whole again under A').toBe(true);
    expect(main().querySelector('[inert]'), 'and holds no inert of its own').toBeNull();
  });
});
