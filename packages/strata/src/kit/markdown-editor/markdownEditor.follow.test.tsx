// @vitest-environment jsdom
/**
 * Following someone through the text: `scrollAnchor` brings a block to the top
 * without moving the caret or the focus, and `onViewportChange` reports the
 * block at the top, telling the person's own scrolling (`user`) from a scroll to
 * `scrollAnchor` (`program`).
 */
import { act, fireEvent, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mountRich, RichHarness } from '../testutil/richShell';
import { MOTION_ATTR } from '../motion';

const TEXT = '# One\n\nFirst part.\n\n# Two\n\nSecond part.';

const own = Element.prototype.scrollIntoView;
afterEach(() => { document.documentElement.removeAttribute(MOTION_ATTR); Element.prototype.scrollIntoView = own; });

/** jsdom has no layout: each top-level block is 100px tall, the text scrolled by `at.y`. */
function lay(content: HTMLElement, at: { y: number }) {
  Array.from(content.children).forEach((el, i) => {
    Object.defineProperty(el, 'getBoundingClientRect', { configurable: true, value: () => new DOMRect(0, i * 100 - at.y, 600, 100) });
  });
}

describe('MarkdownEditor follow', () => {
  it('scrollAnchor brings that block to the top, leaving the caret and the focus; reduced motion jumps', async () => {
    document.documentElement.setAttribute(MOTION_ATTR, 'reduce');
    const into = vi.fn();
    Element.prototype.scrollIntoView = into;
    const m = await mountRich({ initial: TEXT });
    const caret = m.view.state.selection.from;
    m.rerender(<RichHarness initial={TEXT} scrollAnchor="block:2" />);
    await waitFor(() => expect(into).toHaveBeenCalledWith({ block: 'start', behavior: 'auto' }));
    expect(into.mock.instances.at(-1)).toBe(m.content.children[2]);
    expect(m.content.contains(document.activeElement)).toBe(false);
    expect(m.view.state.selection.from).toBe(caret);
    // With motion on, the next one scrolls smoothly.
    document.documentElement.removeAttribute(MOTION_ATTR);
    m.rerender(<RichHarness initial={TEXT} scrollAnchor="block:3" />);
    await waitFor(() => expect(into).toHaveBeenLastCalledWith({ block: 'start', behavior: 'smooth' }));
    expect(into.mock.instances.at(-1)).toBe(m.content.children[3]);
    // Not a place this document has: nothing moves.
    into.mockClear();
    m.rerender(<RichHarness initial={TEXT} scrollAnchor="block:40" />);
    m.rerender(<RichHarness initial={TEXT} scrollAnchor="elsewhere" />);
    expect(into).not.toHaveBeenCalled();
  });

  it('onViewportChange reports the block at the top: the person\'s scrolling as user, a scroll to scrollAnchor as program', async () => {
    Element.prototype.scrollIntoView = vi.fn();
    const onViewportChange = vi.fn();
    const at = { y: 0 };
    const m = await mountRich({ initial: TEXT, onViewportChange });
    lay(m.content, at);
    at.y = 150;
    act(() => { fireEvent.wheel(window); fireEvent.scroll(m.content); });
    await waitFor(() => expect(onViewportChange).toHaveBeenLastCalledWith('block:1', 'user'));
    // The same block again is not reported.
    act(() => { fireEvent.scroll(m.content); });
    await act(async () => { await new Promise((r) => setTimeout(r, 30)); });
    expect(onViewportChange).toHaveBeenCalledTimes(1);
    // Following: the app passes the presenter's place; the scroll that follows is the program's.
    m.rerender(<RichHarness initial={TEXT} onViewportChange={onViewportChange} scrollAnchor="block:3" />);
    lay(m.content, at);
    at.y = 300;
    act(() => { fireEvent.scroll(m.content); });
    await waitFor(() => expect(onViewportChange).toHaveBeenLastCalledWith('block:3', 'program'));
    // The person scrolls on their own: user again, so the app can stop following.
    at.y = 0;
    act(() => { fireEvent.wheel(window); fireEvent.scroll(m.content); });
    await waitFor(() => expect(onViewportChange).toHaveBeenLastCalledWith('block:0', 'user'));
  });
});
