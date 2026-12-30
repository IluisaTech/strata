// @vitest-environment jsdom
/**
 * The app's hooks into the editor's chips (STRATA_GAPS L1-1, L1-3): pasted text read by the app (a console
 * address becomes a chip, with no listener on the page), the app's own chip drawn in the text, and a reference
 * into a resource (`#pr=42`) kept as a chip with its anchor and written without "@".
 */
import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { mentionOf } from '../markdownSafe';
import { axeCheck } from '../testing';
import { mountRich, press } from '../testutil/richShell';

const paste = (el: HTMLElement, text: string, html = '') => act(() => {
  fireEvent.paste(el, { clipboardData: { getData: (t: string) => (t === 'text/plain' ? text : t === 'text/html' ? html : ''), types: html ? ['text/html', 'text/plain'] : ['text/plain'], files: [] } });
});
const CONSOLE = /^https:\/\/console\.example\/app\/repo\/([a-z0-9]+)\/pull\/(\d+)$/;
const toChip = (text: string) => {
  const m = CONSOLE.exec(text.trim());
  return m ? `[PR ${m[2]}](iluisa:resource/ri.repo.${m[1]}#pr=${m[2]})` : null;
};

describe('mentionOf with anchors', () => {
  it('keeps a resource anchor only when asked, and only for a resource', () => {
    expect(mentionOf('iluisa:resource/ri.repo.r1#pr=42')).toBeNull();
    expect(mentionOf('iluisa:resource/ri.repo.r1#pr=42', { anchors: true })).toEqual({ kind: 'resource', id: 'ri.repo.r1', anchor: 'pr=42' });
    expect(mentionOf('iluisa:resource/ri.repo.r1', { anchors: true })).toEqual({ kind: 'resource', id: 'ri.repo.r1' });
    for (const bad of ['iluisa:person/p1#pr=1', 'iluisa:resource/r1#<x>', 'iluisa:resource/r1#', 'iluisa:resource/r1#pr']) {
      expect(mentionOf(bad, { anchors: true })).toBeNull();
    }
  });
});

describe('onPasteText', () => {
  it('turns a pasted console address into a chip, and leaves other text alone', async () => {
    const onPasteText = vi.fn(toChip);
    const m = await mountRich({ initial: 'See .', onPasteText });
    m.select(5);
    paste(m.content, 'https://console.example/app/repo/r1/pull/42');
    expect(onPasteText).toHaveBeenCalledWith('https://console.example/app/repo/r1/pull/42');
    await waitFor(() => expect(m.value()).toBe('See [PR 42](iluisa:resource/ri.repo.r1#pr=42).'));
    // Drawn as a chip (one atom), not a link.
    const chip = m.content.querySelector<HTMLElement>('.strata-md-rich-mention');
    expect(chip?.textContent).toBe('PR 42');
    expect(chip?.getAttribute('data-mention')).toBe('resource/ri.repo.r1#pr=42');
    paste(m.content, ' plain words');
    await waitFor(() => expect(m.value()).toBe('See [PR 42](iluisa:resource/ri.repo.r1#pr=42) plain words.'));
  });
  it('is not asked for Mod+Shift+V (paste without formatting)', async () => {
    const onPasteText = vi.fn(toChip);
    const m = await mountRich({ initial: 'x', onPasteText });
    m.select(m.view.state.doc.content.size - 1);
    press(m.content, 'Mod-Shift-v');
    paste(m.content, 'https://console.example/app/repo/r1/pull/42');
    expect(onPasteText).not.toHaveBeenCalled();
    expect(m.value()).toContain('https://console.example/app/repo/r1/pull/42');
    expect(m.value()).not.toContain('iluisa:');
  });
});

describe('renderMention', () => {
  it('draws the app chip in the text, keeps the atom, and keeps the source', async () => {
    const renderMention = vi.fn((ref: { kind: string; id: string; label: string; anchor?: string }) => (ref.kind === 'resource'
      ? <span data-testid="app-chip"><svg aria-hidden="true" /><span>Pull request {ref.anchor?.replace('pr=', '#')}</span></span>
      : null));
    const initial = 'Review [PR 42](iluisa:resource/ri.repo.r1#pr=42) with [@Ada](iluisa:person/p1)';
    const m = await mountRich({ initial, renderMention });
    const chip = await screen.findByTestId('app-chip');
    expect(chip.textContent).toBe('Pull request #42');
    expect(renderMention).toHaveBeenCalledWith(expect.objectContaining({ kind: 'resource', id: 'ri.repo.r1', anchor: 'pr=42', label: 'PR 42', selected: false }));
    // A person the app does not draw keeps the kit's chip.
    const person = m.content.querySelector<HTMLElement>('[data-kind="person"]');
    expect(person?.textContent).toBe('Ada');
    expect(person?.querySelector('.strata-md-rich-mention__app')).toBeNull();
    expect(chip.closest('[contenteditable="false"]')).not.toBeNull();
    // Typing elsewhere writes the anchored reference back without "@", the person with it.
    m.select(1);
    m.type('A ');
    await waitFor(() => expect(m.value()).toBe('A Review [PR 42](iluisa:resource/ri.repo.r1#pr=42) with [@Ada](iluisa:person/p1)'));
    expect(await axeCheck(m.container)).toEqual([]);
  });
  it('without it, an anchored reference is a kit chip, not an underlined link', async () => {
    const m = await mountRich({ initial: 'See [PR 42](iluisa:resource/ri.repo.r1#pr=42)' });
    const chip = m.content.querySelector<HTMLElement>('.strata-md-rich-mention');
    expect(chip?.getAttribute('data-kind')).toBe('resource');
    expect(m.content.querySelector('a')).toBeNull();
  });
});
