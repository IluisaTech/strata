// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { destroyAll, mk } from '../testutil/richEngine';
import { announcerRoot } from '../announce';
import { FormatBar, type LinkPick } from './FormatBar';

type Made = ReturnType<typeof mk>;

/** Selects `from`..`to` (document positions) and tells the bar, as a mouseup would. */
function select(m: Made, from: number, to: number) {
  const S = m.view.state.selection.constructor as unknown as { create(d: unknown, a: number, b: number): typeof m.view.state.selection };
  act(() => {
    m.view.dispatch(m.view.state.tr.setSelection(S.create(m.view.state.doc, from, to)));
    fireEvent.mouseUp(m.view.dom);
  });
}
const keyIn = (m: Made, key: string, o: Partial<KeyboardEventInit> = {}) => {
  const ev = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...o });
  act(() => { m.view.dom.dispatchEvent(ev); });
  return ev;
};

function setup(text = 'Secure the frontier', props: Partial<Parameters<typeof FormatBar>[0]> = {}) {
  const m = mk(text);
  vi.spyOn(m.view, 'hasFocus').mockReturnValue(true);
  render(<FormatBar view={m.view} {...props} />);
  return m;
}

beforeEach(() => { announcerRoot(); vi.useFakeTimers({ shouldAdvanceTime: true }); });
afterEach(() => { cleanup(); vi.useRealTimers(); vi.restoreAllMocks(); destroyAll(); });

describe('FormatBar', () => {
  it('is hidden with no words selected and shown over a selection', () => {
    const m = setup();
    expect(screen.queryByRole('toolbar')).toBeNull();
    select(m, 1, 7);
    const bar = screen.getByRole('toolbar', { name: 'Format' });
    expect([...bar.querySelectorAll('button')].map((b) => b.getAttribute('aria-label'))).toEqual(['Bold', 'Italic', 'Link']);
    select(m, 3, 3);
    expect(screen.queryByRole('toolbar')).toBeNull();
  });

  it('toggles bold and shows it pressed', () => {
    const m = setup();
    select(m, 1, 7);
    const bold = screen.getByRole('button', { name: 'Bold' });
    expect(bold.getAttribute('aria-pressed')).toBe('false');
    act(() => { fireEvent.click(bold); });
    expect(m.md()).toBe('**Secure** the frontier');
    expect(screen.getByRole('button', { name: 'Bold' }).getAttribute('aria-pressed')).toBe('true');
  });

  it('offers only what the text takes, and blocks the shortcut of a mark it does not', () => {
    const m = setup('Secure the frontier', { marks: ['italic'], blocks: ['paragraph', 'list'] });
    select(m, 1, 7);
    const names = [...screen.getByRole('toolbar').querySelectorAll('button')].map((b) => b.getAttribute('aria-label'));
    expect(names).toEqual(['Italic', 'Bulleted list', 'Numbered list']);
    const ev = keyIn(m, 'b', { ctrlKey: true, metaKey: true });
    expect(ev.defaultPrevented).toBe(true);
    expect(m.md()).toBe('Secure the frontier');
  });

  it('Mod-K opens the link field; pages from pickLink apply with Enter; Esc goes back to the text', async () => {
    const pickLink = vi.fn(async (q: string): Promise<LinkPick[]> => (q === 'pri' ? [{ label: 'Pricing', href: '/pricing', detail: '/pricing' }] : []));
    const m = setup('Secure the frontier', { pickLink });
    select(m, 1, 7);
    keyIn(m, 'k', { ctrlKey: true, metaKey: true });
    const field = screen.getByRole('combobox', { name: 'Search pages or paste a link' });
    fireEvent.change(field, { target: { value: 'pri' } });
    await act(async () => { await vi.advanceTimersByTimeAsync(200); });
    expect(pickLink).toHaveBeenCalledWith('pri');
    expect(screen.getByRole('option', { name: /Pricing/ })).toBeTruthy();
    fireEvent.keyDown(screen.getByRole('combobox'), { key: 'Enter' });
    expect(m.md()).toBe('[Secure](/pricing) the frontier');

    select(m, 9, 12);
    keyIn(m, 'k', { ctrlKey: true, metaKey: true });
    const again = screen.getByRole('combobox');
    fireEvent.keyDown(again, { key: 'Escape' });
    expect(screen.queryByRole('combobox')).toBeNull();
  });

  it('says why an address is refused and when nothing matches', async () => {
    const m = setup('Secure the frontier', { pickLink: async () => [] });
    select(m, 1, 7);
    keyIn(m, 'k', { ctrlKey: true, metaKey: true });
    const field = screen.getByRole('combobox');
    fireEvent.change(field, { target: { value: 'javascript:alert(1)' } });
    expect(within(screen.getByRole('toolbar')).getByRole('status').textContent).toMatch(/https or mailto/);
    fireEvent.keyDown(field, { key: 'Enter' });
    expect(m.md()).toBe('Secure the frontier');
    fireEvent.change(field, { target: { value: 'zzz' } });
    await act(async () => { await vi.advanceTimersByTimeAsync(200); });
    expect(within(screen.getByRole('toolbar')).getByRole('status').textContent).toBe('No pages match "zzz".');
  });

  it('keeps a pasted address when an earlier page search finishes', async () => {
    let finish!: (items: LinkPick[]) => void;
    const pickLink = () => new Promise<LinkPick[]>((resolve) => { finish = resolve; });
    const m = setup('Secure the frontier', { pickLink });
    select(m, 1, 7);
    keyIn(m, 'k', { ctrlKey: true, metaKey: true });
    const field = screen.getByRole('combobox');
    fireEvent.change(field, { target: { value: 'pri' } });
    await act(async () => { await vi.advanceTimersByTimeAsync(200); });
    fireEvent.change(field, { target: { value: '/docs' } });
    await act(async () => { finish([{ label: 'Pricing', href: '/pricing' }]); });
    expect(screen.queryByRole('option')).toBeNull();
    fireEvent.keyDown(field, { key: 'Enter' });
    expect(m.md()).toBe('[Secure](/docs) the frontier');
  });

  it('opens the link field inside the canvas shadow root from the keyboard', () => {
    const host = document.body.appendChild(document.createElement('div'));
    const root = host.attachShadow({ mode: 'open' });
    const parent = root.appendChild(document.createElement('div'));
    const m = mk('Page title', { parent });
    vi.spyOn(m.view, 'hasFocus').mockReturnValue(true);
    render(<FormatBar view={m.view} />);
    select(m, 1, 5);
    keyIn(m, 'k', { ctrlKey: true, metaKey: true, composed: true });
    expect(root.querySelector('[role="toolbar"] [role="combobox"]')).toBe(root.activeElement);
    expect(root.activeElement?.getAttribute('aria-label')).toBe('Link address');
  });

  it('Alt+F10 moves focus into the bar', () => {
    const m = setup();
    select(m, 1, 7);
    keyIn(m, 'F10', { altKey: true });
    act(() => { vi.advanceTimersByTime(50); });
    const bold = screen.getByRole('button', { name: 'Bold' });
    expect(document.activeElement).toBe(bold);
    fireEvent.keyDown(bold, { key: 'ArrowRight' });
    const italic = screen.getByRole('button', { name: 'Italic' });
    expect(document.activeElement).toBe(italic);
    const focusEditor = vi.spyOn(m.view, 'focus');
    fireEvent.keyDown(italic, { key: 'Escape' });
    expect(focusEditor).toHaveBeenCalled();
  });
});
