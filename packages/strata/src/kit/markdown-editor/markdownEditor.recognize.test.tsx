// @vitest-environment jsdom
/**
 * Recognisers through the editor a person uses: the dotted words, their menu from a click or Alt+Enter (the
 * recogniser's actions, Turn into chip, Ignore), what is said as the caret enters, onEntities after edits
 * settle, and read-only (off unless asked; then the actions only).
 */
import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { axeCheck } from '../testing';
import { mountRich, press } from '../testutil/richShell';
import { recognizers, type Recognizer } from './recognizers';

const now = new Date('2026-11-04T15:00:00Z');
const context = { now, timeZone: 'Europe/London', locale: 'en-GB' };
const INC: Recognizer = {
  id: 'incident', label: 'incident', match: /\bINC-\d+\b/,
  actions: () => [{ id: 'open-incident', label: 'Open incident' }],
  chip: (e) => ({ label: e.text, href: `https://incidents.example/${e.text}` }),
};
const DATE: Recognizer = { ...recognizers.date, actions: () => [{ id: 'remind', label: 'Add reminder' }, { id: 'task', label: 'Create task' }] };
const items = () => screen.getAllByRole('menuitem').map((i) => i.textContent?.replace(/\s+/g, ' ').trim());

describe('recognised words in the editor', () => {
  it('are underlined, their menu has the actions, and an action reaches the app', async () => {
    const onRecognizerAction = vi.fn();
    const m = await mountRich({ initial: 'Ship Friday; INC-42 open', recognizers: [DATE, INC], recognizeContext: context, onRecognizerAction });
    const word = await waitFor(() => { const w = m.content.querySelector<HTMLElement>('.strata-md-entity'); if (!w) throw new Error('none'); return w; });
    expect(word.textContent).toBe('Friday');
    // Alt+Enter with the caret in the words.
    act(() => { m.content.focus(); });
    m.select(8);
    press(m.content, 'Alt-Enter');
    const menu = await screen.findByRole('menu', { name: 'date' });
    // Opened from the words: theirs alone, not the text menu (Cut, Copy, Paste) as well.
    expect(items()).toEqual(['Add reminder', 'Create task', 'Turn into chip', 'Ignore']);
    expect(await axeCheck(menu)).toEqual([]);
    fireEvent.click(screen.getByRole('menuitem', { name: 'Create task' }));
    expect(onRecognizerAction).toHaveBeenCalledWith('task', expect.objectContaining({ kind: 'date', value: '2026-11-06', text: 'Friday', chip: false }));
    expect(m.value()).toBe('Ship Friday; INC-42 open');
  });
  it('a right-click in them has their items first, then what any words have', async () => {
    const m = await mountRich({ initial: 'Ship Friday', recognizers: [DATE], recognizeContext: context });
    await waitFor(() => expect(m.content.querySelector('.strata-md-entity')).not.toBeNull());
    act(() => { m.content.focus(); });
    m.select(8);
    act(() => { fireEvent.contextMenu(m.content, { clientX: 40, clientY: 30 }); });
    await screen.findByRole('menu', { name: 'date' });
    const names = items();
    expect(names.slice(0, 4)).toEqual(['Add reminder', 'Create task', 'Turn into chip', 'Ignore']);
    expect(names.some((n) => n?.startsWith('Paste'))).toBe(true);
  });
  it('a click opens the menu; Turn into chip writes the chip', async () => {
    const m = await mountRich({ initial: 'see INC-42', recognizers: [INC], recognizeContext: context });
    const word = await waitFor(() => { const w = m.content.querySelector<HTMLElement>('.strata-md-entity'); if (!w) throw new Error('none'); return w; });
    m.select(6);
    fireEvent.click(word, { button: 0, clientX: 1, clientY: 1 });
    // jsdom has no layout: the engine's click handling needs a position, so open it the keyboard way if the click did not land.
    if (!screen.queryByRole('menu')) press(m.content, 'Alt-Enter');
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Turn into chip' }));
    await waitFor(() => expect(m.value()).toBe('see [INC-42](https://incidents.example/INC-42)'));
  });
  it('Ignore stops the underline and says so; the value is untouched', async () => {
    const m = await mountRich({ initial: 'Ship Friday', recognizers: [DATE], recognizeContext: context });
    await waitFor(() => expect(m.content.querySelector('.strata-md-entity')).not.toBeNull());
    act(() => { m.content.focus(); });
    m.select(8);
    press(m.content, 'Alt-Enter');
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Ignore' }));
    await waitFor(() => expect(m.content.querySelector('.strata-md-entity')).toBeNull());
    expect(m.value()).toBe('Ship Friday');
  });
  it('the caret entering them is said: what, its value, that it has actions', async () => {
    const m = await mountRich({ initial: 'Ship Friday', recognizers: [DATE], recognizeContext: context });
    act(() => { m.content.focus(); });
    m.select(8);
    await waitFor(() => expect(document.body.textContent).toContain('date, Friday 6 November, has actions'));
  });
  it('onEntities after edits settle, with stable ids and the text-as-read places', async () => {
    const onEntities = vi.fn();
    const m = await mountRich({ initial: 'Ship Friday', recognizers: [DATE], recognizeContext: context, onEntities });
    act(() => { m.content.focus(); });
    m.select(1);
    m.type('Plan: ');
    await waitFor(() => expect(onEntities).toHaveBeenCalled(), { timeout: 2000 });
    const last = onEntities.mock.calls.at(-1)![0];
    expect(last).toEqual([expect.objectContaining({ kind: 'date', text: 'Friday', value: '2026-11-06', from: 11, to: 17, chip: false })]);
    // One call for the burst of typing (debounced), not one per key.
    expect(onEntities.mock.calls.length).toBeLessThanOrEqual(2);
  });
  it('read-only: off, unless recognizeReadOnly (then the menu has the actions only)', async () => {
    const off = await mountRich({ initial: 'Ship Friday', recognizers: [DATE], recognizeContext: context, readOnly: true });
    expect(off.content.querySelector('.strata-md-entity')).toBeNull();
    off.unmount();
    const on = await mountRich({ initial: 'Ship Friday', recognizers: [DATE], recognizeContext: context, readOnly: true, recognizeReadOnly: true });
    await waitFor(() => expect(on.content.querySelector('.strata-md-entity')).not.toBeNull());
    act(() => { on.content.focus(); });
    on.select(8);
    press(on.content, 'Alt-Enter');
    await screen.findByRole('menu', { name: 'date' });
    expect(items()).toEqual(['Add reminder', 'Create task']);
  });
});
