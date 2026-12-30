// @vitest-environment jsdom
/** A toast is never timed out while the pointer or focus is on the stack (WCAG 2.2.1). */
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ToastRegion, getToasts, pushToast, TOAST_TIMEOUT_MS } from './Toast';
import { __resetToastsForTests } from './testing';

afterEach(() => { cleanup(); __resetToastsForTests(); vi.useRealTimers(); });

describe('toast hold', () => {
  it('planted regression: hover holds the timer; leaving starts it again in full', () => {
    vi.useFakeTimers();
    render(<ToastRegion />);
    act(() => { pushToast({ kind: 'success', message: 'Key deleted', undo: async () => {} }); });
    const stack = screen.getByText('Key deleted').closest('[data-toast-id]')!.parentElement!;
    fireEvent.pointerEnter(stack);
    act(() => { vi.advanceTimersByTime(TOAST_TIMEOUT_MS * 2); });
    expect(getToasts()).toHaveLength(1);
    fireEvent.pointerLeave(stack);
    act(() => { vi.advanceTimersByTime(TOAST_TIMEOUT_MS - 10); });
    expect(getToasts()).toHaveLength(1);
    act(() => { vi.advanceTimersByTime(20); });
    expect(getToasts()).toHaveLength(0);
  });

  it('focus on Undo holds the timer', () => {
    vi.useFakeTimers();
    render(<ToastRegion />);
    act(() => { pushToast({ kind: 'success', message: 'Key deleted', undo: async () => {} }); });
    act(() => { screen.getByRole('button', { name: 'Undo' }).focus(); });
    act(() => { vi.advanceTimersByTime(TOAST_TIMEOUT_MS * 2); });
    expect(getToasts()).toHaveLength(1);
  });
});
