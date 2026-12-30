// @vitest-environment jsdom
/**
 * Every modal surface tells assistive technology that it is modal: `role="dialog"`
 * with `aria-modal="true"` and a name. Without `aria-modal` a screen reader's
 * virtual cursor walks out of the panel into the page behind it.
 */
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { SidePanel } from './SidePanel';
import { Drawer } from './Drawer';
import { Dialog } from './Dialog';

afterEach(() => { cleanup(); });

describe('modal surfaces are aria-modal dialogs', () => {
  for (const side of ['right', 'left'] as const) {
    it(`SidePanel (${side})`, () => {
      render(<SidePanel open side={side} title="Add a member" onClose={() => {}}><input aria-label="Email" /></SidePanel>);
      const panel = screen.getByRole('dialog', { name: 'Add a member' });
      expect(panel.getAttribute('aria-modal')).toBe('true');
    });
  }

  it('Drawer', () => {
    render(<Drawer open title="Edit the service" onClose={() => {}}><input aria-label="Name" /></Drawer>);
    expect(screen.getByRole('dialog', { name: 'Edit the service' }).getAttribute('aria-modal')).toBe('true');
  });

  it('Dialog, form and confirm', () => {
    render(<Dialog open title="Rename" onClose={() => {}}><input aria-label="Name" /></Dialog>);
    expect(screen.getByRole('dialog', { name: 'Rename' }).getAttribute('aria-modal')).toBe('true');
    cleanup();
    render(<Dialog open kind="confirm" title="Delete rack-07?" body="It cannot be undone." onClose={() => {}} onConfirm={() => {}} />);
    expect(screen.getByRole('dialog', { name: 'Delete rack-07?' }).getAttribute('aria-modal')).toBe('true');
  });
});
