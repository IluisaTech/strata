// @vitest-environment jsdom
/**
 * The link form's keyboard contract. It is a non-modal dialog at the caret
 * (as in Google Docs and Word), not a modal: focus goes into it on open, Tab
 * goes Text → Link → Cancel → Apply, and Tab past either end or Escape
 * closes it back onto the text with the selection where it was. The Link
 * button says it opens a dialog and whether it is open.
 */
import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { axeCheck } from '../testing';
import { mountRich, press } from '../testutil/richShell';

async function open(how: 'button' | 'key') {
  const m = await mountRich({ initial: 'read the docs' });
  m.selectText('docs');
  const sel = { from: m.view.state.selection.from, to: m.view.state.selection.to };
  const link = screen.getByRole('button', { name: 'Link' });
  expect(link.getAttribute('aria-haspopup')).toBe('dialog');
  expect(link.getAttribute('aria-expanded')).toBe('false');
  if (how === 'button') await userEvent.click(link);
  else { m.content.focus(); press(m.content, 'Mod-k'); }
  const form = await screen.findByRole('dialog', { name: 'Add link' });
  expect(link.getAttribute('aria-expanded')).toBe('true');
  return { m, sel, form, link };
}

async function closedBack({ m, sel, form, link }: Awaited<ReturnType<typeof open>>) {
  await waitFor(() => expect(form.isConnected).toBe(false));
  expect(document.activeElement).toBe(m.content);
  expect({ from: m.view.state.selection.from, to: m.view.state.selection.to }).toEqual(sel);
  expect(link.getAttribute('aria-expanded')).toBe('false');
  expect(m.value()).toBe('read the docs');
}

describe('the link form', () => {
  for (const how of ['button', 'key'] as const) {
    it(`opened from the ${how === 'button' ? 'Link button' : 'keyboard (Mod-K)'}: focus in, Tab order, Tab past the end closes back`, async () => {
      const o = await open(how);
      const text = screen.getByRole('textbox', { name: 'Text' });
      const href = screen.getByRole('textbox', { name: 'Link' });
      expect(document.activeElement).toBe(href);
      await userEvent.tab({ shift: true });
      expect(document.activeElement).toBe(text);
      await userEvent.tab();
      expect(document.activeElement).toBe(href);
      await userEvent.tab();
      expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Cancel' }));
      await userEvent.tab();
      // Apply waits for an address, and says so; it can still take focus.
      expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Apply' }));
      await userEvent.tab();
      await closedBack(o);
    });
  }

  it('Shift+Tab before the first control closes it back onto the text', async () => {
    const o = await open('button');
    await userEvent.tab({ shift: true });
    expect(document.activeElement).toBe(screen.getByRole('textbox', { name: 'Text' }));
    await userEvent.tab({ shift: true });
    await closedBack(o);
  });

  it('Tab on the last control is handled by the form itself (it sits at the end of the page, where a browser Tab leaves the page)', async () => {
    const o = await open('button');
    const apply = screen.getByRole('button', { name: 'Apply' });
    act(() => { apply.focus(); });
    // `fireEvent` returns false when the key's default was prevented: no Tab out to the browser.
    expect(fireEvent.keyDown(apply, { key: 'Tab' })).toBe(false);
    await closedBack(o);
  });

  it('Escape closes it back onto the text', async () => {
    const o = await open('key');
    await userEvent.keyboard('{Escape}');
    await closedBack(o);
  });

  it('a pointer press outside closes it', async () => {
    const o = await open('button');
    await act(async () => { screen.getByRole('button', { name: 'After' }).focus(); });
    await waitFor(() => expect(o.form.isConnected).toBe(false));
  });

  it('passes axe while open', async () => {
    await open('button');
    expect(await axeCheck(document.body)).toEqual([]);
  });
});
