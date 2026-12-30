// @vitest-environment jsdom
/**
 * When the rich engine cannot load, the labelled `<textarea>` stands in for
 * good: the same value (CRLF too), name and description; Mod+Enter still
 * submits; no toolbar is offered for an engine that is not there.
 */
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { axeCheck } from '../testing';
import { MarkdownEditor, type MarkdownEditorProps } from './MarkdownEditor';

vi.mock('./rich/engine', () => ({ createRichEngine: () => { throw new Error('engine unavailable'); } }));
vi.mock('./engine', () => ({ createEngine: () => { throw new Error('engine unavailable'); } }));

afterEach(() => { cleanup(); });

function Harness(p: Partial<MarkdownEditorProps> & { initial?: string; spy?: (v: string) => void }) {
  const [value, setValue] = useState(p.initial ?? '');
  return <main><MarkdownEditor label="Notes" {...p} value={value} onChange={(v) => { setValue(v); p.spy?.(v); }} /></main>;
}
const area = () => screen.findByRole('textbox', { name: 'Notes' }) as Promise<HTMLTextAreaElement>;

describe('the textarea fallback', () => {
  it('stands in, named and described, with the same value and no onChange', async () => {
    const spy = vi.fn();
    render(<Harness initial={'# Title\r\n\r\n- one'} description="What changed." onSubmit={() => {}} spy={spy} />);
    const a = await area();
    expect(a.tagName).toBe('TEXTAREA');
    expect(a.value).toBe('# Title\n\n- one');
    const described = (a.getAttribute('aria-describedby') ?? '').split(' ').map((id) => document.getElementById(id)?.textContent).join(' | ');
    expect(described).toBe('What changed. | Ctrl+Enter submits.');
    expect(screen.queryByRole('toolbar')).toBeNull();
    expect(spy).not.toHaveBeenCalled();
  });
  it('edits keep CRLF; Mod+Enter submits', async () => {
    const spy = vi.fn();
    const onSubmit = vi.fn();
    render(<Harness initial={'a\r\nb'} spy={spy} onSubmit={onSubmit} />);
    const a = await area();
    fireEvent.change(a, { target: { value: 'a\nb!' } });
    expect(spy).toHaveBeenLastCalledWith('a\r\nb!');
    fireEvent.keyDown(a, { key: 'Enter', ctrlKey: true });
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });
  it('read-only and disabled carry over', async () => {
    render(<Harness initial="x" readOnly />);
    expect((await area()).readOnly).toBe(true);
    cleanup();
    render(<Harness initial="x" disabled disabledReason="Locked." />);
    expect((await area()).disabled).toBe(true);
  });
  it('passes axe', async () => {
    render(<Harness initial="x" description="Help." />);
    await area();
    expect(await axeCheck(document.body)).toEqual([]);
  });
});
