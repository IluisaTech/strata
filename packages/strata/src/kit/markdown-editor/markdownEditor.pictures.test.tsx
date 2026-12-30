// @vitest-environment jsdom
/**
 * Pictures through the editor a person uses: Picture opens "Insert a picture" (an address, its words, a caption
 * and a size), an address from a place not allowed is refused in the form, a picture from elsewhere already in
 * the text is a quiet blocked box (never an `<img>`), a picture with no words is flagged to whoever can fix it.
 */
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { axeCheck } from '../testing';
import { mountRich } from '../testutil/richShell';
import type { MarkdownImageResolver } from '../markdown';

const direct: MarkdownImageResolver = ({ src }) => ({ src, ratio: 'auto' });
/** Pictures requested (ProseMirror's own src-less separator images left out). */
const imgs = (c: HTMLElement) => Array.from(c.querySelectorAll('img[src]')).map((i) => i.getAttribute('src'));

describe('Insert a picture', () => {
  it('by address, with its words, a caption and a size', async () => {
    const m = await mountRich({ initial: 'x', resolveImage: direct, imageOrigins: ['https://cdn.example.com'] });
    m.select(2);
    fireEvent.click(screen.getByRole('button', { name: 'Picture' }));
    const dlg = await screen.findByRole('dialog', { name: 'Insert a picture' });
    await userEvent.type(within(dlg).getByRole('textbox', { name: /Address/ }), 'https://cdn.example.com/r.png');
    await userEvent.type(within(dlg).getByRole('textbox', { name: /Description/ }), 'Rollout chart');
    await userEvent.type(within(dlg).getByRole('textbox', { name: /Caption/ }), 'Week one');
    fireEvent.click(within(dlg).getByRole('radio', { name: 'Small' }));
    expect(await axeCheck(dlg)).toEqual([]);
    fireEvent.click(within(dlg).getByRole('button', { name: 'Insert' }));
    await waitFor(() => expect(m.value()).toBe('x![Rollout chart](https://cdn.example.com/r.png#size=small "Week one")'));
    await waitFor(() => expect(imgs(m.container)).toEqual(['https://cdn.example.com/r.png']));
  });
  it('an address from a place not allowed is refused in the form and nothing is requested', async () => {
    const m = await mountRich({ initial: 'x', resolveImage: direct });
    fireEvent.click(screen.getByRole('button', { name: 'Picture' }));
    const dlg = await screen.findByRole('dialog', { name: 'Insert a picture' });
    for (const bad of ['https://evil.example/p.png', 'javascript:alert(1)', '//evil.example/p.png']) {
      const field = within(dlg).getByRole('textbox', { name: /Address/ });
      await userEvent.clear(field);
      await userEvent.type(field, bad);
      await userEvent.type(within(dlg).getByRole('textbox', { name: /Description/ }), 'p');
      fireEvent.click(within(dlg).getByRole('button', { name: 'Insert' }));
      await waitFor(() => expect(within(dlg).getByRole('textbox', { name: /Address/ }).getAttribute('aria-invalid')).toBe('true'));
    }
    expect(m.value()).toBe('x');
    expect(imgs(m.container)).toEqual([]);
  });
});

describe('pictures already in the text', () => {
  it('one from elsewhere is a blocked box naming its host, with the reason for editors; the value is untouched', async () => {
    const md = '![Logo](https://evil.example/l.png)\n\n![Ok](/ok.png)';
    const m = await mountRich({ initial: md, resolveImage: direct });
    await waitFor(() => expect(m.container.querySelector('.strata-md-blocked')).not.toBeNull());
    expect(imgs(m.container)).toEqual(['/ok.png']);
    const box = m.container.querySelector('.strata-md-blocked')!;
    expect(box.textContent).toContain('evil.example');
    expect(box.textContent).toContain('Images from this site are not allowed here');
    expect(m.value()).toBe(md);
    expect(await axeCheck(m.container)).toEqual([]);
  });
  it('one with no words is flagged, and Describe fixes it', async () => {
    const m = await mountRich({ initial: 'a ![](/c.png) b', resolveImage: direct });
    const flag = await screen.findByText('No description');
    fireEvent.click(within(flag.closest('.strata-md-rich-picture__flag') as HTMLElement).getByRole('button', { name: 'Describe' }));
    const dlg = await screen.findByRole('dialog', { name: 'Describe this picture' });
    await userEvent.type(within(dlg).getByRole('textbox', { name: /Description/ }), 'Chart{Enter}');
    await waitFor(() => expect(m.value()).toBe('a ![Chart](/c.png) b'));
    expect(screen.queryByText('No description')).toBeNull();
  });
  it('the arrow keys select a picture; then Edit picture changes its size', async () => {
    const m = await mountRich({ initial: 'a![Chart](/c.png)', resolveImage: direct });
    act(() => { m.content.focus(); });
    m.select(2);
    // The engine's own arrow handling selects the node (ProseMirror's selectHorizontally).
    act(() => { fireEvent.keyDown(m.content, { key: 'ArrowRight', keyCode: 39 }); });
    await waitFor(() => expect(m.view.state.selection.constructor.name).toBe('NodeSelection'));
    fireEvent.click(await screen.findByRole('button', { name: 'Edit picture' }));
    const dlg = await screen.findByRole('dialog', { name: 'Edit picture' });
    fireEvent.click(within(dlg).getByRole('radio', { name: 'Medium' }));
    fireEvent.click(within(dlg).getByRole('button', { name: 'Done' }));
    await waitFor(() => expect(m.value()).toBe('a![Chart](/c.png#size=medium)'));
  });
});
