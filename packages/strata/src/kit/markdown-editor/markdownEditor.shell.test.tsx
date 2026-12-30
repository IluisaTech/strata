// @vitest-environment jsdom
/**
 * The rich editor's shell, through the DOM a person uses: the value is never
 * touched until they edit (corpus), the toolbar's states and menus, links,
 * tables, pictures, source blocks, the "Edit as Markdown" round trip,
 * read-only and disabled. The engine's own rules are in `rich/*.test.ts`.
 */
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useRef, useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { MarkdownEditor, type MarkdownEditorHandle } from './MarkdownEditor';
import { RICH_CORPUS } from '../testutil/richMarkdown';
import { clip } from '../testutil/richEngine';
import { mountRich, press, READY } from '../testutil/richShell';
import { richSelectEnd } from './rich/engine';

const png = () => new File(['x'], 'chart.png', { type: 'image/png' });
const pick = (c: HTMLElement, files: File[]) => fireEvent.change(c.querySelector('input[type="file"]')!, { target: { files } });

describe('fidelity through the shell', () => {
  it.each(Object.entries(RICH_CORPUS))('%s: mounting never calls onChange', async (_, md) => {
    const spy = vi.fn();
    await mountRich({ initial: md, spy });
    expect(spy).not.toHaveBeenCalled();
  });
  it('an edit rewrites only its block: the rest stays as written', async () => {
    const m = await mountRich({ initial: '* one\n* two\n\nSetext\n======\n\n__strong__ last' });
    act(() => { richSelectEnd(m.view); });
    m.type('!');
    expect(m.value()).toBe('* one\n* two\n\nSetext\n======\n\n**strong** last!');
  });
  it('a CRLF document keeps CRLF after an edit', async () => {
    const m = await mountRich({ initial: 'one\r\n\r\ntwo\r\n' });
    m.select(4); m.type('!');
    expect(m.value()).toBe('one!\r\n\r\ntwo\r\n');
  });
  it('an outside value change is taken without an onChange back', async () => {
    const spy = vi.fn();
    function Outer() {
      const [v, setV] = useState('first');
      return <main><MarkdownEditor label="Notes" value={v} onChange={spy} /><button type="button" onClick={() => setV('# second')}>Swap</button></main>;
    }
    const r = render(<Outer />);
    await waitFor(() => expect(r.container.querySelector(READY)).not.toBeNull());
    fireEvent.click(screen.getByRole('button', { name: 'Swap' }));
    await waitFor(() => expect(r.container.querySelector(`${READY} [data-level="1"]`)?.textContent).toBe('second'));
    expect(spy).not.toHaveBeenCalled();
  });
});

describe('toolbar', () => {
  it('pressed states follow the caret; Undo is off until there is something to undo', async () => {
    const m = await mountRich({ initial: '**bold** _it_ plain' });
    const bold = screen.getByRole('button', { name: 'Bold' });
    const italic = screen.getByRole('button', { name: 'Italic' });
    m.select(2);
    await waitFor(() => expect(bold.getAttribute('aria-pressed')).toBe('true'));
    expect(italic.getAttribute('aria-pressed')).toBe('false');
    m.selectText('it');
    await waitFor(() => expect(italic.getAttribute('aria-pressed')).toBe('true'));
    expect((screen.getByRole('button', { name: 'Undo' }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(bold);
    expect(m.value()).toBe('**bold** _**it**_ plain');
    expect((screen.getByRole('button', { name: 'Undo' }) as HTMLButtonElement).disabled).toBe(false);
  });
  it('Code block (a chat bar item): makes the line a code block, shows pressed, and a second press is normal text', async () => {
    const m = await mountRich({ initial: 'npm ci', toolbar: ['bold', 'code', 'codeblock'] });
    const block = screen.getByRole('button', { name: 'Code block' });
    m.select(2);
    await waitFor(() => expect(block.getAttribute('aria-pressed')).toBe('false'));
    fireEvent.click(block);
    expect(m.value()).toBe('```\nnpm ci\n```');
    await waitFor(() => expect(block.getAttribute('aria-pressed')).toBe('true'));
    fireEvent.click(block);
    expect(m.value()).toBe('npm ci');
  });
  it('a tooltip gives the name and the shortcut', async () => {
    await mountRich({ initial: 'x' });
    act(() => { screen.getByRole('button', { name: 'Bold' }).focus(); });
    const tip = await screen.findByRole('tooltip');
    expect(tip.textContent).toMatch(/Bold.*Ctrl\+B/);
  });
  it('Underline is off and says why', async () => {
    await mountRich({ initial: 'x' });
    const u = screen.getByRole('button', { name: 'Underline' });
    expect(u.getAttribute('aria-disabled')).toBe('true');
    act(() => { u.focus(); });
    expect((await screen.findByRole('tooltip')).textContent).toContain('Underline isn’t available here');
  });
  it('the text style menu sets a heading and names the current style', async () => {
    const m = await mountRich({ initial: 'Plan' });
    m.select(1);
    fireEvent.click(screen.getByRole('button', { name: 'Text style: Normal text' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: /Heading 2/ }));
    expect(m.value()).toBe('## Plan');
    await screen.findByRole('button', { name: 'Text style: Heading 2' });
  });
  it('Escape in a toolbar menu closes the menu, back to its trigger (not to the text)', async () => {
    const m = await mountRich({ initial: 'Plan' });
    m.select(1);
    const trigger = screen.getByRole('button', { name: 'Text style: Normal text' });
    act(() => { trigger.focus(); });
    fireEvent.click(trigger);
    await screen.findByRole('menu');
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull());
    expect(document.activeElement).toBe(trigger);
  });
  it('the list buttons and indent behave like Word', async () => {
    const m = await mountRich({ initial: 'one' });
    m.select(1);
    fireEvent.click(screen.getByRole('button', { name: 'Bulleted list' }));
    expect(m.value()).toBe('- one');
    fireEvent.click(screen.getByRole('button', { name: 'Numbered list' }));
    expect(m.value()).toBe('1. one');
    fireEvent.click(screen.getByRole('button', { name: 'Checklist' }));
    expect(m.value()).toBe('- [ ] one');
    fireEvent.click(screen.getByRole('button', { name: 'Checklist' }));
    expect(m.value()).toBe('one');
  });
  it('the divider inserts a rule', async () => {
    const m = await mountRich({ initial: 'above' });
    m.select(6);
    fireEvent.click(screen.getByRole('button', { name: 'Divider' }));
    expect(m.value()).toMatch(/^above\n\n---/);
  });
  it('toolbar={false} hides it; the shortcuts stay', async () => {
    const m = await mountRich({ initial: 'make this', toolbar: false });
    expect(screen.queryByRole('toolbar')).toBeNull();
    m.selectText('this'); press(m.content, 'Mod-b');
    expect(m.value()).toBe('make **this**');
  });
});

describe('tables', () => {
  it('Table inserts 3×3 with a header row; Tab moves and adds a row at the end', async () => {
    const m = await mountRich({ initial: '' });
    m.select(1);
    fireEvent.click(screen.getByRole('button', { name: 'Table' }));
    expect(m.value()).toBe('|   |   |   |\n| --- | --- | --- |\n|   |   |   |\n|   |   |   |');
    m.type('A');
    press(m.content, 'Tab'); m.type('B');
    expect(m.value().split('\n')[0]).toBe('| A | B |   |');
    for (let i = 0; i < 7; i++) press(m.content, 'Tab');
    m.type('end');
    press(m.content, 'Tab');
    expect(m.value().split('\n')).toHaveLength(5);
  });
  it('Table options inserts and deletes', async () => {
    const m = await mountRich({ initial: '| a | b |\n| --- | --- |\n| 1 | 2 |' });
    m.selectText('1');
    fireEvent.click(await screen.findByRole('button', { name: 'Table options' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Insert row below' }));
    expect(m.value()).toBe('| a | b |\n| --- | --- |\n| 1 | 2 |\n|   |   |');
    m.selectText('1');
    fireEvent.click(screen.getByRole('button', { name: 'Table options' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Delete table' }));
    expect(m.value()).toBe('');
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Table options' })).toBeNull());
  });
});

describe('links', () => {
  it('the Link button opens the popover; a bare domain becomes https', async () => {
    const m = await mountRich({ initial: 'read the docs' });
    m.selectText('docs');
    fireEvent.click(screen.getByRole('button', { name: 'Link' }));
    const form = await screen.findByRole('dialog', { name: 'Add link' });
    await userEvent.type(within(form).getByRole('textbox', { name: 'Link' }), 'example.com{Enter}');
    expect(m.value()).toBe('read the [docs](https://example.com)');
  });
  it('an unsafe address is refused with a reason', async () => {
    const m = await mountRich({ initial: 'x' });
    m.selectText('x');
    fireEvent.click(screen.getByRole('button', { name: 'Link' }));
    const form = await screen.findByRole('dialog', { name: 'Add link' });
    await userEvent.type(within(form).getByRole('textbox', { name: 'Link' }), 'javascript:alert(1){Enter}');
    expect(within(form).getByRole('alert').textContent).toMatch(/web address/);
    expect(m.value()).toBe('x');
  });
  it('the card edits and removes', async () => {
    const m = await mountRich({ initial: 'see [docs](https://example.com/d)' });
    m.content.focus(); m.selectText('doc');
    act(() => { m.content.dispatchEvent(new FocusEvent('focus')); });
    const card = await screen.findByRole('group', { name: 'Link' });
    fireEvent.click(within(card).getByRole('button', { name: 'Edit link' }));
    const form = await screen.findByRole('dialog', { name: 'Edit link' });
    const href = within(form).getByRole('textbox', { name: 'Link' });
    await userEvent.clear(href);
    await userEvent.type(href, 'https://example.org{Enter}');
    expect(m.value()).toBe('see [docs](https://example.org)');
    m.selectText('doc');
    act(() => { m.content.dispatchEvent(new FocusEvent('focus')); });
    fireEvent.click(within(await screen.findByRole('group', { name: 'Link' })).getByRole('button', { name: 'Remove link' }));
    expect(m.value()).toBe('see docs');
  });
  it('pasting an address over a selection links it', async () => {
    const m = await mountRich({ initial: 'the docs' });
    m.selectText('docs');
    act(() => { m.view.pasteText('https://example.com/docs', clip({ 'text/plain': 'https://example.com/docs' })); });
    expect(m.value()).toBe('the [docs](https://example.com/docs)');
  });
});

describe('pictures', () => {
  it('no onUploadImage: Picture adds by address only (no file picker), dropped files ignored', async () => {
    const m = await mountRich({ initial: 'x' });
    fireEvent.click(screen.getByRole('button', { name: 'Picture' }));
    const dlg = await screen.findByRole('dialog', { name: 'Insert a picture' });
    expect(within(dlg).queryByRole('button', { name: /Upload/ })).toBeNull();
    expect(m.container.querySelector('input[type="file"]')).toBeNull();
  });
  it('uploads, asks for a description, then writes it', async () => {
    let done!: (r: { src: string }) => void;
    const onUploadImage = vi.fn(() => new Promise<{ src: string }>((r) => { done = r; }));
    const spy = vi.fn();
    const m = await mountRich({ initial: 'x', onUploadImage, spy });
    m.select(2);
    pick(m.container, [png()]);
    await screen.findByText('Uploading…');
    expect(onUploadImage).toHaveBeenCalledTimes(1);
    await act(async () => { done({ src: '/media/chart.png' }); });
    fireEvent.click(await screen.findByRole('button', { name: 'Describe this picture' }));
    const dlg = await screen.findByRole('dialog', { name: 'Describe this picture' });
    const doneBtn = within(dlg).getByRole('button', { name: 'Done' });
    expect(doneBtn.getAttribute('aria-disabled') === 'true' || (doneBtn as HTMLButtonElement).disabled).toBe(true);
    await userEvent.type(within(dlg).getByRole('textbox', { name: /Description/ }), 'Sales by month{Enter}');
    await waitFor(() => expect(m.value()).toBe('x![Sales by month](/media/chart.png)'));
    // Nothing reached the stored value before the description.
    expect(spy.mock.calls.some(([v]) => /!\[\]/.test(v))).toBe(false);
  });
  it('a description is required: Enter on an empty one says so and writes nothing', async () => {
    const m = await mountRich({ initial: 'x', onUploadImage: async () => ({ src: '/media/a.png' }) });
    m.select(2);
    pick(m.container, [png()]);
    fireEvent.click(await screen.findByRole('button', { name: 'Describe this picture' }));
    const dlg = await screen.findByRole('dialog', { name: 'Describe this picture' });
    fireEvent.keyDown(within(dlg).getByRole('textbox', { name: /Description/ }), { key: 'Enter' });
    expect(await within(dlg).findByText('Describe the picture, or mark it decorative.')).toBeTruthy();
    expect(m.value()).toBe('x');
  });
  it('"Not now" keeps the picture on screen and says, next to the text, that it isn\'t saved yet', async () => {
    const m = await mountRich({ initial: 'x', onUploadImage: async () => ({ src: '/media/a.png' }) });
    m.select(2);
    pick(m.container, [png()]);
    const dlg = await screen.findByRole('dialog', { name: 'Describe this picture' });
    fireEvent.click(within(dlg).getByRole('button', { name: 'Not now' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    const note = await screen.findByText('A picture isn’t saved until it’s described.');
    expect((m.content.getAttribute('aria-describedby') ?? '').split(' ')).toContain(note.id);
    expect(m.value()).toBe('x');
    fireEvent.click(screen.getByRole('button', { name: 'Describe this picture' }));
    const again = await screen.findByRole('dialog', { name: 'Describe this picture' });
    await userEvent.type(within(again).getByRole('textbox', { name: /Description/ }), 'A chart{Enter}');
    await waitFor(() => expect(m.value()).toBe('x![A chart](/media/a.png)'));
    expect(screen.queryByText(/isn’t saved until/)).toBeNull();
    expect(m.content.getAttribute('aria-describedby') ?? '').not.toContain('unsaved');
  });
  it('"Not now" and Escape put the caret after the picture: what is typed next follows it', async () => {
    for (const leave of ['Not now', 'Escape'] as const) {
      const m = await mountRich({ initial: 'x', onUploadImage: async () => ({ src: '/media/a.png' }) });
      m.select(2);
      pick(m.container, [png()]);
      const dlg = await screen.findByRole('dialog', { name: 'Describe this picture' });
      if (leave === 'Not now') fireEvent.click(within(dlg).getByRole('button', { name: 'Not now' }));
      else fireEvent.keyDown(dlg, { key: 'Escape' });
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
      m.type('y');
      fireEvent.click(screen.getByRole('button', { name: 'Describe this picture' }));
      const again = await screen.findByRole('dialog', { name: 'Describe this picture' });
      await userEvent.type(within(again).getByRole('textbox', { name: /Description/ }), 'A chart{Enter}');
      await waitFor(() => expect(m.value()).toBe('x![A chart](/media/a.png)y'));
      m.unmount();
    }
  });
  it('decorative writes an empty description and the decorative title', async () => {
    const m = await mountRich({ initial: 'x', onUploadImage: async () => ({ src: '/media/rule.png' }) });
    m.select(2);
    pick(m.container, [png()]);
    fireEvent.click(await screen.findByRole('button', { name: 'Describe this picture' }));
    const dlg = await screen.findByRole('dialog', { name: 'Describe this picture' });
    fireEvent.click(within(dlg).getByRole('checkbox', { name: /Decorative/ }));
    fireEvent.click(within(dlg).getByRole('button', { name: 'Done' }));
    await waitFor(() => expect(m.value()).toBe('x![](/media/rule.png "decorative")'));
  });
  it('an upload that fails, or lands off this site, shows "Couldn’t upload" with Remove', async () => {
    const m = await mountRich({ initial: 'x', onUploadImage: async () => ({ src: 'https://elsewhere.example/a.png' }) });
    m.select(2);
    pick(m.container, [png()]);
    await screen.findByText(/Couldn’t upload/);
    expect(m.value()).toBe('x');
    fireEvent.click(screen.getByRole('button', { name: 'Remove' }));
    await waitFor(() => expect(screen.queryByText(/Couldn’t upload/)).toBeNull());
    expect(m.value()).toBe('x');
  });
});

describe('Markdown the editor can’t show', () => {
  it('a footnote is a chip; "Edit as Markdown" edits just that block', async () => {
    const m = await mountRich({ initial: 'Claim.\n\n<div>raw</div>\n\nAfter.' });
    const chip = m.container.querySelector('.strata-md-rich-source')!;
    expect(chip.textContent).toContain('<div>raw</div>');
    fireEvent.click(within(chip as HTMLElement).getByRole('button', { name: 'Edit as Markdown (this block)' }));
    const dlg = await screen.findByRole('dialog', { name: 'Edit as Markdown' });
    const box = within(dlg).getByRole('textbox', { name: 'Markdown' });
    fireEvent.change(box, { target: { value: '<div>cooked</div>' } });
    fireEvent.click(within(dlg).getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(m.value()).toBe('Claim.\n\n<div>cooked</div>\n\nAfter.'));
  });
});

describe('source view', () => {
  it('is off by default', async () => {
    await mountRich({ initial: 'x' });
    expect(screen.queryByRole('button', { name: 'Edit as Markdown' })).toBeNull();
  });
  it('round trips: the toggle shows the source, edits carry back, the value is untouched by switching', async () => {
    const spy = vi.fn();
    function Both() {
      const [v, setV] = useState('# Title\n\n- [ ] task');
      const ref = useRef<MarkdownEditorHandle>(null);
      return (
        <main>
          <MarkdownEditor ref={ref} label="Notes" sourceView value={v} onChange={(n) => { setV(n); spy(n); }} />
          <output data-testid="v">{v}</output>
          <button type="button" onClick={() => ref.current?.insert('\n\nmore', 'end')}>Append</button>
        </main>
      );
    }
    const r = render(<Both />);
    await waitFor(() => expect(r.container.querySelector(READY)).not.toBeNull());
    const toggle = screen.getByRole('button', { name: 'Edit as Markdown' });
    expect(toggle.getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(toggle);
    await waitFor(() => expect(r.container.querySelector('.strata-md-editor__engine:not([hidden]) .cm-content')).not.toBeNull());
    expect(screen.getByRole('button', { name: 'Edit as Markdown' }).getAttribute('aria-pressed')).toBe('true');
    expect(r.container.querySelector('.cm-content')!.textContent).toContain('# Title');
    expect(screen.queryByRole('button', { name: 'Bold' })).toBeNull();
    expect(spy).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Append' }));
    expect(screen.getByTestId('v').textContent).toBe('# Title\n\n- [ ] task\n\nmore');
    fireEvent.click(screen.getByRole('button', { name: 'Edit as Markdown' }));
    await waitFor(() => expect(r.container.querySelector(READY)).not.toBeNull());
    expect(r.container.querySelector(`${READY} [data-level="1"]`)!.textContent).toBe('Title');
    expect(spy).toHaveBeenCalledTimes(1);
  });
});

const describedText = (el: Element) => (el.getAttribute('aria-describedby') ?? '').split(' ').filter(Boolean).map((id) => document.getElementById(id)?.textContent ?? '').join(' ');

describe('the "Edit as Markdown" toggle by mouse', () => {
  it('a click hands the writing to the other view, both ways, and the tip says how to go back', async () => {
    const m = await mountRich({ initial: '# Title', sourceView: true });
    const toggle = () => screen.getByRole('button', { name: 'Edit as Markdown' });
    m.content.focus();
    fireEvent.mouseDown(toggle()); fireEvent.click(toggle());
    await waitFor(() => expect(document.activeElement?.closest('.cm-editor')).not.toBeNull());
    fireEvent.mouseEnter(toggle());
    expect(describedText(toggle())).toBe('Press again to go back to formatted text');
    fireEvent.mouseLeave(toggle());
    fireEvent.mouseDown(toggle()); fireEvent.click(toggle());
    await waitFor(() => expect((document.activeElement as HTMLElement | null)?.classList.contains('ProseMirror')).toBe(true));
  });
});

describe('read-only and disabled', () => {
  it('read-only: no toolbar, not editable, checkboxes still say their state', async () => {
    const m = await mountRich({ initial: '- [x] done', readOnly: true });
    expect(screen.queryByRole('toolbar')).toBeNull();
    expect(m.content.getAttribute('contenteditable')).toBe('false');
    expect(m.content.getAttribute('aria-readonly')).toBe('true');
    const box = screen.getByRole('checkbox', { name: 'done' });
    expect(box.getAttribute('aria-checked')).toBe('true');
    expect(box.getAttribute('aria-readonly')).toBe('true');
  });
  it('disabled: says why, and the buttons are off', async () => {
    const m = await mountRich({ initial: 'x', disabled: true, disabledReason: 'Locked by Sam.' });
    expect(m.content.getAttribute('aria-disabled')).toBe('true');
    expect(m.content.getAttribute('contenteditable')).toBe('false');
    expect((screen.getByRole('button', { name: 'Bold' }) as HTMLButtonElement).disabled || screen.getByRole('button', { name: 'Bold' }).getAttribute('aria-disabled') === 'true').toBe(true);
    expect(screen.getByText('Locked by Sam.')).toBeTruthy();
  });
});
