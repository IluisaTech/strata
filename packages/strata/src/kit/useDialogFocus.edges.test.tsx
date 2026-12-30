// @vitest-environment jsdom
/**
 * The trap holds at a dialog's edges when the edge is a roving-tabindex widget
 * or a radio group: a Toolbar (one stop, the item used last), a
 * SegmentedControl (one stop, the selected segment) and native radios (one
 * stop per group, the checked radio). In each of these the element Tab leaves
 * from is not the first focusable element in it, which is what let focus out
 * before.
 *
 * `tab()` plays the browser with its own model of the Tab order (tabIndex ≥ 0,
 * not disabled, a radio group's checked radio), independent of the kit's
 * `tabStops`: when the keydown is not prevented, focus moves where a browser
 * would move it. Buttons before and after the dialog are the page behind it.
 */
import { cleanup, fireEvent, render } from '@testing-library/react';
import { useState, type ReactElement, type ReactNode } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { Dialog, DialogHost, confirmDialog } from './Dialog';
import { Drawer } from './Drawer';
import { FormSection, Radio } from './Field';
import { Modal } from './Modal';
import { SegmentedControl } from './SegmentedControl';
import { Sheet } from './Sheet';
import { SidePanel } from './SidePanel';
import { Toolbar } from './Toolbar';
import { __resetDialogsForTests } from './testing';
import { inertProps } from './testutil/inertProps';

afterEach(() => { cleanup(); __resetDialogsForTests(); });

/** The browser's Tab order, written out independently of the kit. */
function browserStops(): HTMLElement[] {
  const all = Array.from(document.querySelectorAll<HTMLElement>('a[href], button, input, select, textarea, [tabindex]'))
    .filter((el) => el.tabIndex >= 0 && !(el as HTMLButtonElement).disabled && !el.closest('[inert]'));
  return all.filter((el) => {
    if (!(el instanceof HTMLInputElement) || el.type !== 'radio' || !el.name) return true;
    const group = all.filter((r) => r instanceof HTMLInputElement && r.type === 'radio' && r.name === el.name) as HTMLInputElement[];
    return el === (group.find((r) => r.checked) ?? group[0]);
  });
}

function tab(shift = false) {
  const from = (document.activeElement as HTMLElement | null) ?? document.body;
  const sent = from.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', shiftKey: shift, bubbles: true, cancelable: true }));
  if (!sent) return;
  const stops = browserStops();
  const next = shift
    ? stops.filter((el) => el.compareDocumentPosition(from) & Node.DOCUMENT_POSITION_FOLLOWING && !el.contains(from)).pop()
    : stops.find((el) => from.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING && !el.contains(from)
      && !(from instanceof HTMLInputElement && from.type === 'radio' && el instanceof HTMLInputElement && el.name === from.name));
  if (next) next.focus(); else from.blur();
}

const noop = () => {};
const panel = () => document.querySelector<HTMLElement>('[role="dialog"][aria-modal="true"]')!;
const inside = () => panel().contains(document.activeElement);
const desc = (el: Element | null) => (el ? `${el.tagName} "${(el.getAttribute('aria-label') ?? el.textContent ?? '').trim().slice(0, 30)}"` : 'nothing');

function ToolbarEdge() {
  return <Toolbar label="Bucket" actions={[{ label: 'Import', onSelect: noop }, { label: 'Export', onSelect: noop }, { label: 'Lifecycle rules', onSelect: noop }]} />;
}
function SegmentedEdge() {
  const [v, setV] = useState('map');
  return (
    <SegmentedControl label="View" value={v} onChange={setV}
      segments={[{ value: 'list', label: 'List' }, { value: 'map', label: 'Map' }, { value: 'grid', label: 'Grid' }]} />
  );
}
function RadiosEdge() {
  const [v, setV] = useState('internal');
  return (
    <FormSection title="Visibility">
      {['private', 'internal', 'public'].map((k) => <Radio key={k} label={k} checked={v === k} onChange={() => setV(k)} />)}
    </FormSection>
  );
}
const field = <input aria-label="Name" />;

/** Each widget, alone (a radio-only form), at the first edge, at the last, and a mixed form with one at each edge. */
const contents: [string, ReactNode][] = [
  ['Toolbar first', <><ToolbarEdge />{field}</>],
  ['Toolbar last', <>{field}<ToolbarEdge /></>],
  ['SegmentedControl first', <><SegmentedEdge />{field}</>],
  ['SegmentedControl last', <>{field}<SegmentedEdge /></>],
  ['radio-only form', <RadiosEdge />],
  ['radios first', <><RadiosEdge />{field}</>],
  ['radios last', <>{field}<RadiosEdge /></>],
  ['mixed: SegmentedControl first, radios, Toolbar last', <><SegmentedEdge />{field}<RadiosEdge /><ToolbarEdge /></>],
  ['mixed: radios first, SegmentedControl last', <><RadiosEdge />{field}<SegmentedEdge /></>],
];

const surfaces: [string, (c: ReactNode) => ReactElement][] = [
  ['Dialog form', (c) => <Dialog open title="Bucket settings" onClose={noop}>{c}</Dialog>],
  ['Dialog form with a footer', (c) => <Dialog open title="Bucket settings" onClose={noop} footer={<button type="button">Save</button>}>{c}</Dialog>],
  ['Modal', (c) => <Modal open title="Bucket settings" onClose={noop}>{c}</Modal>],
  ['SidePanel', (c) => <SidePanel open title="Bucket settings" onClose={noop}>{c}</SidePanel>],
  ['Drawer', (c) => <Drawer open title="Bucket settings" onClose={noop}>{c}</Drawer>],
  ['Sheet', (c) => <Sheet open title="Bucket settings" onClose={noop}>{c}</Sheet>],
];

function page(dialog: ReactElement) {
  return render(<div><button type="button">Behind, before</button>{dialog}<button type="button">Behind, after</button></div>);
}

/** Tab (or Shift+Tab) through the whole cycle and two more: focus never leaves, and every stop is reached. */
function cycle(name: string, shift: boolean) {
  const stops = browserStops().filter((el) => panel().contains(el));
  const seen = new Set<Element | null>([document.activeElement]);
  for (let i = 0; i < stops.length + 2; i++) {
    const from = desc(document.activeElement);
    tab(shift);
    expect(inside(), `${name}: ${shift ? 'Shift+Tab' : 'Tab'} ${i + 1} from ${from} went to ${desc(document.activeElement)}`).toBe(true);
    seen.add(document.activeElement);
  }
  for (const s of stops) expect(seen.has(s), `${name}: ${desc(s)} is never reached by ${shift ? 'Shift+Tab' : 'Tab'}`).toBe(true);
}

describe('the trap holds with a Toolbar, a SegmentedControl or radios at an edge', () => {
  for (const [sname, surface] of surfaces) {
    for (const [cname, content] of contents) {
      const name = `${sname}, ${cname}`;
      it(name, () => {
        page(surface(content));
        // Initial focus is a real Tab stop: never an item the Tab order skips.
        const first = document.activeElement as HTMLElement;
        expect(inside(), `${name}: focus starts inside`).toBe(true);
        expect(first.tabIndex, `${name}: initial focus ${desc(first)} is not a Tab stop`).toBeGreaterThanOrEqual(0);
        if (cname.startsWith('SegmentedControl first') || cname.startsWith('mixed: Segmented')) expect(first.textContent).toBe('Map');
        if (cname === 'radio-only form' || cname === 'radios first' || cname.startsWith('mixed: radios')) expect((first as HTMLInputElement).checked, `${name}: opens on the checked radio`).toBe(true);
        if (cname === 'Toolbar first') expect(first.textContent).toBe('Import');
        cycle(name, false);
        cycle(name, true);
      });
    }
  }

  it('holds from a toolbar item reached with the arrows, both ways', () => {
    page(<Dialog open title="Bucket" onClose={noop}><ToolbarEdge /></Dialog>);
    // ← from Import wraps to "Lifecycle rules": the stop moves with focus, and neither Tab leaves from there.
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowLeft' });
    expect(document.activeElement?.textContent).toBe('Lifecycle rules');
    tab(true);
    expect(inside(), `Shift+Tab from the arrowed item went to ${desc(document.activeElement)}`).toBe(true);
    fireEvent.keyDown(document.activeElement!, { key: 'End' });
    tab();
    expect(inside(), `Tab from the arrowed item went to ${desc(document.activeElement)}`).toBe(true);
  });

  it('holds from an unchecked radio focused by a click, both ways', () => {
    page(<Dialog open title="Visibility" onClose={noop}><RadiosEdge /></Dialog>);
    const radios = Array.from(panel().querySelectorAll<HTMLInputElement>('input[type="radio"]'));
    for (const r of radios) {
      for (const shift of [false, true]) {
        r.focus();
        tab(shift);
        expect(inside(), `${shift ? 'Shift+Tab' : 'Tab'} from radio ${desc(r)} went to ${desc(document.activeElement)}`).toBe(true);
      }
    }
  });

  it('opens a Toolbar on its current stop and a SegmentedControl on the selected segment', () => {
    page(<Dialog open title="Map settings" onClose={noop}><SegmentedEdge /><ToolbarEdge /></Dialog>);
    expect(document.activeElement?.getAttribute('aria-checked')).toBe('true');
    expect(document.activeElement?.textContent).toBe('Map');
  });
});

describe('the page behind a modal is inert while it is open', () => {
  it('marks what is outside the overlay inert, live regions included (the announcer speaks for them), and undoes it on close', () => {
    function App({ open }: { open: boolean }) {
      return (
        <div id="app">
          <nav><a href="#x">Home</a></nav>
          <p role="status" data-live>Saved</p>
          <section><Dialog open={open} title="Rename" onClose={noop}>{field}</Dialog><button type="button">Beside</button></section>
        </div>
      );
    }
    const { rerender } = render(<App open />);
    expect(document.querySelector('nav')!.hasAttribute('inert')).toBe(true);
    expect(document.querySelector('section > button')!.hasAttribute('inert')).toBe(true);
    expect(document.querySelector('[data-live]')!.closest('[inert]'), 'a live region behind the modal is inert too').not.toBeNull();
    expect(document.querySelector('[data-strata-announcer]')!.closest('[inert]'), 'the announcer stays live').toBeNull();
    expect(panel().closest('[inert]')).toBeNull();
    rerender(<App open={false} />);
    expect(document.querySelectorAll('[inert]')).toHaveLength(0);
  });

  it('a confirm over a drawer keeps the drawer inert until the confirm closes, then the page until the drawer closes', async () => {
    function App({ drawer }: { drawer: boolean }) {
      return (
        <>
          <main><button type="button">Page</button></main>
          <Drawer open={drawer} title="Service" onClose={noop}><button type="button">Disable</button></Drawer>
          <DialogHost />
        </>
      );
    }
    const { rerender } = render(<App drawer />);
    const pageButton = document.querySelector('main')!;
    expect(pageButton.closest('[inert]')).not.toBeNull();
    let answered = false;
    const asked = confirmDialog({ title: 'Disable the service?' }).then(() => { answered = true; });
    await Promise.resolve();
    await new Promise((r) => setTimeout(r, 0));
    const drawerPanel = document.querySelector('[aria-labelledby^="side-panel-title"]')!;
    expect(drawerPanel.closest('[inert]'), 'the drawer behind the confirm is inert').not.toBeNull();
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
    await asked;
    expect(answered).toBe(true);
    expect(drawerPanel.closest('[inert]'), 'the drawer is live again').toBeNull();
    expect(pageButton.closest('[inert]'), 'the page stays inert under the drawer').not.toBeNull();
    rerender(<App drawer={false} />);
    expect(document.querySelectorAll('[inert]')).toHaveLength(0);
  });

  it('leaves an element the page made inert itself as it was', () => {
    const { rerender } = render(<div><div {...inertProps} data-own>held</div><Dialog open title="Rename" onClose={noop}>{field}</Dialog></div>);
    rerender(<div><div {...inertProps} data-own>held</div><Dialog open={false} title="Rename" onClose={noop}>{field}</Dialog></div>);
    expect(document.querySelector('[data-own]')!.hasAttribute('inert')).toBe(true);
  });
});
