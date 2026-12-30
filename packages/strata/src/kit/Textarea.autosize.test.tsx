// @vitest-environment jsdom
/**
 * Textarea autosize: grows with its text from minRows to maxRows, then
 * scrolls; never past maxRows. jsdom lays nothing out, so the content height
 * is modelled from the line count (20 px a line, no padding or border).
 */
import { useState } from 'react';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { Field, Textarea, fitTextarea } from './Field';
import { axeCheck } from './testing';

const LINE = 20;
const STYLE = { lineHeight: `${LINE}px`, fontSize: '14px', padding: '0px', borderWidth: '0px' };
let restore: PropertyDescriptor | undefined;
beforeAll(() => {
  restore = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'scrollHeight');
  Object.defineProperty(HTMLTextAreaElement.prototype, 'scrollHeight', {
    configurable: true,
    get(this: HTMLTextAreaElement) { return Math.max(1, this.value.split('\n').length) * LINE; },
  });
});
afterAll(() => { if (restore) Object.defineProperty(HTMLTextAreaElement.prototype, 'scrollHeight', restore); else delete (HTMLTextAreaElement.prototype as { scrollHeight?: number }).scrollHeight; });
afterEach(cleanup);

const lines = (n: number) => Array.from({ length: n }, (_, i) => `line ${i + 1}`).join('\n');
const px = (el: HTMLElement) => Number.parseFloat(el.style.height);

function Controlled({ start = '', min = 2, max = 5 }: { start?: string; min?: number; max?: number }) {
  const [v, setV] = useState(start);
  return <Field label="Notes"><Textarea autosize minRows={min} maxRows={max} value={v} onChange={(e) => setV(e.target.value)} style={STYLE} /></Field>;
}

describe('Textarea autosize', () => {
  it('starts at minRows, grows with the text, stops at maxRows and scrolls', async () => {
    const user = userEvent.setup();
    render(<Controlled />);
    const ta = screen.getByRole('textbox', { name: 'Notes' }) as HTMLTextAreaElement;
    expect(px(ta)).toBe(2 * LINE);
    expect(ta.style.resize).toBe('none');
    await user.type(ta, 'a{Enter}b{Enter}c');
    expect(px(ta)).toBe(3 * LINE);
    expect(ta.style.overflowY).toBe('hidden');
    await user.type(ta, '{Enter}d{Enter}e{Enter}f{Enter}g');
    expect(px(ta)).toBe(5 * LINE);
    expect(ta.style.overflowY).toBe('auto');
  });
  it('shrinks back when text is removed', async () => {
    const user = userEvent.setup();
    render(<Controlled start={lines(4)} />);
    const ta = screen.getByRole('textbox') as HTMLTextAreaElement;
    expect(px(ta)).toBe(4 * LINE);
    await user.clear(ta);
    expect(px(ta)).toBe(2 * LINE);
  });
  it('fits an uncontrolled textarea on input', async () => {
    const user = userEvent.setup();
    render(<Textarea aria-label="Body" autosize minRows={1} maxRows={3} style={STYLE} />);
    const ta = screen.getByRole('textbox', { name: 'Body' }) as HTMLTextAreaElement;
    expect(px(ta)).toBe(LINE);
    await user.type(ta, 'a{Enter}b');
    expect(px(ta)).toBe(2 * LINE);
  });
  it('without autosize nothing changes: rows, resize handle, no inline height', async () => {
    const { container } = render(<Field label="Plain"><Textarea /></Field>);
    const ta = container.querySelector('textarea')!;
    expect(ta.getAttribute('rows')).toBe('4');
    expect(ta.style.height).toBe('');
    expect(ta.className).toContain('resize-y');
    expect(await axeCheck(container)).toEqual([]);
  });
  it('forwards its ref', () => {
    let got: HTMLTextAreaElement | null = null;
    render(<Textarea aria-label="R" autosize ref={(el) => { got = el; }} />);
    expect(got).toBeInstanceOf(HTMLTextAreaElement);
  });
});

describe('planted regression: growth past maxRows', () => {
  /** The check: an autosizing textarea is never taller than maxRows lines. */
  const withinMax = (el: HTMLTextAreaElement, maxRows: number) => px(el) <= maxRows * LINE;
  it('is caught', () => {
    render(<Controlled start={lines(9)} max={5} />);
    const ta = screen.getByRole('textbox') as HTMLTextAreaElement;
    expect(withinMax(ta, 5)).toBe(true);
    fitTextarea(ta, 2, 50); // the plant: a fit that ignores the cap
    expect(withinMax(ta, 5)).toBe(false);
  });
});
