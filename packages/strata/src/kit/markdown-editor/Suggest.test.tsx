// @vitest-environment jsdom
/** The "@" and "/" list stays on screen: over the caret where there is no room under it, in from the right edge. */
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { slashRows, SuggestList } from './Suggest';

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

function show(at: { left: number; top: number; above?: number }) {
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({ x: 0, y: 0, left: 0, top: 0, right: 288, bottom: 300, width: 288, height: 300, toJSON: () => ({}) } as DOMRect);
  const rows = slashRows('', { picture: true, mentions: true });
  render(<SuggestList id="s" label="Insert" rows={rows} active={0} status={null} at={at} onPick={() => {}} onHover={() => {}} />);
  return document.querySelector<HTMLElement>('.strata-md-suggest')!.style;
}

describe('SuggestList placement', () => {
  it('under the caret where it fits', () => {
    const s = show({ left: 100, top: 120, above: 100 });
    expect([s.left, s.top]).toEqual(['100px', '120px']);
  });
  it('over the caret at the bottom of the window, and in from the right edge', () => {
    const s = show({ left: window.innerWidth - 20, top: window.innerHeight - 40, above: window.innerHeight - 60 });
    expect(s.top).toBe(`${window.innerHeight - 60 - 300}px`);
    expect(s.left).toBe(`${window.innerWidth - 288 - 8}px`);
  });
});

describe('SuggestList scrolling', () => {
  it('moving to a row out of view scrolls the list only, never the page', () => {
    const into = vi.fn();
    (HTMLElement.prototype as unknown as { scrollIntoView: unknown }).scrollIntoView = into;
    const rows = slashRows('', { picture: true, mentions: true });
    const props = { id: 's', label: 'Insert', rows, status: null, at: { left: 0, top: 0 }, onPick: () => {}, onHover: () => {} };
    const { rerender } = render(<SuggestList {...props} active={0} />);
    const list = document.querySelector<HTMLElement>('.strata-md-suggest__list')!;
    const row = () => document.getElementById(`s-${rows.length - 1}`)!;
    vi.spyOn(list, 'getBoundingClientRect').mockReturnValue({ top: 0, bottom: 100, left: 0, right: 288, width: 288, height: 100, x: 0, y: 0, toJSON: () => ({}) } as DOMRect);
    vi.spyOn(row(), 'getBoundingClientRect').mockReturnValue({ top: 140, bottom: 172, left: 0, right: 288, width: 288, height: 32, x: 0, y: 140, toJSON: () => ({}) } as DOMRect);
    rerender(<SuggestList {...props} active={rows.length - 1} />);
    expect(list.scrollTop).toBe(72);
    expect(into).not.toHaveBeenCalled();
  });
});
