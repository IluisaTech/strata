// @vitest-environment jsdom
/**
 * Tab and Shift+Tab stay inside every modal surface, including one with
 * nothing focusable in it.
 *
 * jsdom does not move focus on Tab, so `tab()` plays the browser: it sends the
 * keydown and, when nothing prevented it, moves focus to the next (or previous)
 * focusable element in the document, exactly where a real browser would go.
 * A button before and after each dialog is the page behind the scrim; focus
 * reaching either one is the escape this guards.
 */
import { cleanup, render } from '@testing-library/react';
import type { ReactElement } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { Dialog } from './Dialog';
import { Drawer } from './Drawer';
import { Modal } from './Modal';
import { Sheet } from './Sheet';
import { SidePanel } from './SidePanel';
import { TypedConfirm } from './TypedConfirm';
import { FOCUSABLE } from './useDialogFocus';

afterEach(() => { cleanup(); });

function reachable(): HTMLElement[] {
  return Array.from(document.querySelectorAll<HTMLElement>(FOCUSABLE))
    .filter((el) => !el.closest('[inert]') && el.getAttribute('aria-hidden') !== 'true');
}

function tab(shift = false) {
  const from = (document.activeElement as HTMLElement | null) ?? document.body;
  const sent = from.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', shiftKey: shift, bubbles: true, cancelable: true }));
  if (!sent) return;
  const all = reachable();
  const next = shift
    ? all.filter((el) => el.compareDocumentPosition(from) & Node.DOCUMENT_POSITION_FOLLOWING && !el.contains(from)).pop()
    : all.find((el) => from.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING);
  if (next) next.focus(); else from.blur();
}

function page(dialog: ReactElement) {
  return render(<div><button type="button">Behind, before</button>{dialog}<button type="button">Behind, after</button></div>);
}

function staysInside(name: string) {
  const panel = document.querySelector<HTMLElement>('[role="dialog"], [role="alertdialog"]');
  expect(panel, `${name}: a dialog is open`).not.toBeNull();
  expect(panel!.contains(document.activeElement), `${name}: focus starts inside`).toBe(true);
  const seen = new Set<Element | null>();
  for (const shift of [false, true]) {
    for (let i = 0; i < 6; i++) {
      tab(shift);
      seen.add(document.activeElement);
      expect(panel!.contains(document.activeElement), `${name}: ${shift ? 'Shift+Tab' : 'Tab'} ${i + 1} stays inside`).toBe(true);
    }
  }
  return seen;
}

const noop = () => {};

describe('Tab and Shift+Tab cycle inside every modal surface', () => {
  const cases: [string, ReactElement][] = [
    ['Dialog form', <Dialog open title="Rename" onClose={noop} footer={<button type="button">Save</button>}><input aria-label="Name" /></Dialog>],
    ['Modal', <Modal open title="Rename" onClose={noop}><input aria-label="Name" /><button type="button">Save</button></Modal>],
    ['Dialog confirm', <Dialog open kind="confirm" title="Restart web?" body="It restarts now." onClose={noop} onConfirm={noop} />],
    ['Dialog danger confirm', <Dialog open kind="confirm" tone="danger" title="Delete rack-07?" body="It cannot be undone." onClose={noop} onConfirm={noop} />],
    ['Dialog typed confirm', <Dialog open kind="confirm" tone="danger" requireText="rack-07" title="Delete rack-07?" body="It cannot be undone." onClose={noop} onConfirm={noop} />],
    ['TypedConfirm', <TypedConfirm open title="Delete rack-07?" name="rack-07" confirmLabel="Delete" onConfirm={noop} onCancel={noop} />],
    ['SidePanel', <SidePanel open title="Add a member" onClose={noop}><input aria-label="Email" /></SidePanel>],
    ['Drawer', <Drawer open title="Edit the service" onClose={noop}><input aria-label="Name" /></Drawer>],
    ['Sheet', <Sheet open title="Actions" onClose={noop}><button type="button">Copy</button></Sheet>],
  ];
  for (const [name, el] of cases) {
    it(name, () => {
      page(el);
      const seen = staysInside(name);
      // It cycles: with more than one stop, Tab visits more than one of them.
      if (reachable().filter((x) => x.closest('[role="dialog"]')).length > 1) expect(seen.size).toBeGreaterThan(1);
    });
  }

  it('a dialog with nothing focusable keeps focus on its panel', () => {
    page(<Dialog open size="lg" title="Release 0.1.220" onClose={noop}><p>Shipped on Monday.</p></Dialog>);
    const panel = document.querySelector<HTMLElement>('[role="dialog"]')!;
    expect(document.activeElement).toBe(panel);
    staysInside('empty Dialog');
    expect(document.activeElement).toBe(panel);
  });

  it('an empty Modal keeps focus on its panel', () => {
    page(<Modal open title="Notes" onClose={noop}><p>Nothing to do here.</p></Modal>);
    staysInside('empty Modal');
    expect(document.activeElement).toBe(document.querySelector('[role="dialog"]'));
  });

  it('Shift+Tab from the panel itself does not leave', () => {
    page(<Dialog open title="Rename" onClose={noop}><p>Text first.</p><input aria-label="Name" /></Dialog>);
    const panel = document.querySelector<HTMLElement>('[role="dialog"]')!;
    panel.focus();
    tab(true);
    expect(panel.contains(document.activeElement)).toBe(true);
  });
});
