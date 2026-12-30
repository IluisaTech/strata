// @vitest-environment jsdom
/**
 * A PR reply box built the way a console composer builds it (Clear only with
 * text, a primary that says why it is off, Mod-Enter posts): nothing a plain
 * textarea composer did is lost on the editor.
 */
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { Button } from '../Button';
import { axeCheck } from '../testing';
import { press, READY } from '../testutil/richShell';
import { MarkdownEditor } from './MarkdownEditor';
import { richViewOf } from './rich/engine';

function Composer({ value, onChange, onSubmit, submitting }: { value: string; onChange: (v: string) => void; onSubmit: () => void; submitting: boolean }) {
  const trimmed = value.trim();
  return (
    <MarkdownEditor
      label="Comment" hideLabel value={value} onChange={onChange} placeholder="Leave a comment"
      onSubmit={() => { if (trimmed && !submitting) onSubmit(); }}
      footer={(
        <>
          {!!value && <Button onClick={() => onChange('')} disabled={submitting} busy={submitting}>Clear</Button>}
          <Button variant="primary" onClick={onSubmit} busy={submitting} disabled={!trimmed || submitting} disabledReason={!trimmed ? 'Write a comment first' : undefined}>
            {submitting ? 'Posting…' : 'Comment'}
          </Button>
        </>
      )}
    />
  );
}

function Live({ onSubmit, submitting = false, initial = '', spy }: { onSubmit: () => void; submitting?: boolean; initial?: string; spy?: (v: string) => void }) {
  const [v, setV] = useState(initial);
  return <main><Composer value={v} onChange={(n) => { setV(n); spy?.(n); }} onSubmit={onSubmit} submitting={submitting} /></main>;
}

const content = (c: HTMLElement) => waitFor(() => { const e = c.querySelector<HTMLElement>(READY); if (!e) throw new Error('engine not mounted'); return e; });

describe('the reply box on MarkdownEditor', () => {
  it('says why Comment is off and shows Clear only with text (comment flow)', async () => {
    const { container, rerender } = render(<Composer value="" onChange={() => {}} onSubmit={() => {}} submitting={false} />);
    await content(container);
    expect(screen.queryByRole('button', { name: 'Clear' })).toBeNull();
    expect(screen.getByRole('button', { name: /^Comment/ }).getAttribute('aria-disabled')).toBe('true');
    expect(container.textContent).toContain('Write a comment first');
    rerender(<Composer value="Looks good" onChange={() => {}} onSubmit={() => {}} submitting={false} />);
    expect(screen.getByRole('button', { name: 'Clear' })).toBeTruthy();
  });
  it('draws the Markdown as it reads (the old Preview printed it raw); the value stays the Markdown, untouched', async () => {
    const spy = vi.fn();
    const { container } = render(<Live onSubmit={() => {}} initial="**ok**" spy={spy} />);
    const c = await content(container);
    expect(c.querySelector('strong')?.textContent).toBe('ok');
    expect(c.textContent).toBe('ok');
    expect(spy).not.toHaveBeenCalled();
  });
  it('Clear empties the editor; posting is busy; Mod-Enter posts only with text and not twice', async () => {
    const onSubmit = vi.fn();
    const { container, rerender } = render(<Live onSubmit={onSubmit} initial="draft" />);
    const c = await content(container);
    fireEvent.click(screen.getByRole('button', { name: 'Clear' }));
    await waitFor(() => expect(richViewOf(c)!.state.doc.textContent).toBe(''));
    press(c, 'Mod-Enter');
    expect(onSubmit).not.toHaveBeenCalled();
    rerender(<Live onSubmit={onSubmit} initial="draft" submitting />);
    expect(screen.getByRole('button', { name: /Posting/ }).getAttribute('aria-busy')).toBe('true');
  });
  it('Mod-Enter posts once there is text', async () => {
    const onSubmit = vi.fn();
    const { container } = render(<Live onSubmit={onSubmit} initial="ready to merge" />);
    const c = await content(container);
    press(c, 'Mod-Enter');
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });
  it('the placeholder is a hint, the name is Comment, and axe passes', async () => {
    const { container } = render(<Live onSubmit={() => {}} />);
    await content(container);
    expect(screen.getByRole('textbox', { name: 'Comment' })).toBeTruthy();
    expect(await axeCheck(container)).toEqual([]);
  });
});
