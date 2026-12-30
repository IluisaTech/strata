// @vitest-environment jsdom
/**
 * "toasts need some refinement". The pinned stack (newest in front, older tucked
 * behind, spread on hover or focus, a cap on what is drawn), swipe to dismiss
 * towards the edge, one toast for a promise, the hidden-window hold, and a
 * failure said assertively. Each contract has a plant that shows the check can
 * fail.
 */
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  KIT_DEFAULTS, KitProvider, MAX_TOASTS, TOAST_TIMEOUT_MS, ToastList, ToastRegion, getToasts, promiseToast, pushToast, useNotice,
} from './index';
import { __resetToastsForTests } from './testing';

afterEach(() => { cleanup(); __resetToastsForTests(); vi.useRealTimers(); });

const stackOf = (c: HTMLElement) => c.querySelector<HTMLElement>('.toast-region')!;
const cards = (c: HTMLElement) => Array.from(c.querySelectorAll<HTMLElement>('.toast-region > [data-toast-id]'));

/** The stack contract: the newest in front at the edge, the rest tucked behind it, smaller, on lower layers. */
function isStacked(list: HTMLElement[]): boolean {
  if (list.length < 2) return true;
  const [front, ...rest] = list;
  return !front.hasAttribute('data-toast-tucked')
    && front.style.getPropertyValue('--toast-y') === '0px'
    && rest.every((el, i) => el.hasAttribute('data-toast-tucked')
      && Number(el.style.getPropertyValue('--toast-s')) < 1
      && Number(el.style.zIndex) < Number((i === 0 ? front : rest[i - 1]).style.zIndex));
}

describe('the pinned stack', () => {
  it('puts the newest in front and tucks the older ones behind it, growing away from a bottom edge', () => {
    const { container } = render(<ToastRegion />);
    act(() => { pushToast({ kind: 'info', message: 'One' }); pushToast({ kind: 'info', message: 'Two' }); pushToast({ kind: 'success', message: 'Three' }); });
    const list = cards(container);
    expect(list.map((el) => el.textContent)).toEqual([expect.stringContaining('Three'), expect.stringContaining('Two'), expect.stringContaining('One')]);
    expect(stackOf(container).getAttribute('data-toast-stack')).toBe('bottom');
    expect(isStacked(list)).toBe(true);
    // Behind the front one, the older toasts sit further from the bottom edge: up the page.
    expect(list[1].style.getPropertyValue('--toast-y')).toBe('-10px');
    expect(list[2].style.getPropertyValue('--toast-y')).toBe('-20px');
  });

  it('a top placement grows down the page', () => {
    const { container } = render(<ToastRegion placement="top-center" />);
    act(() => { pushToast({ kind: 'info', message: 'One' }); pushToast({ kind: 'info', message: 'Two' }); });
    expect(stackOf(container).getAttribute('data-toast-stack')).toBe('top');
    expect(cards(container)[1].style.getPropertyValue('--toast-y')).toBe('10px');
  });

  it('plant: a plain list (no `stack`) is not stacked, so the check above can fail', () => {
    const { container } = render(<ToastList live={false} toasts={[{ id: 2, kind: 'info', message: 'B' }, { id: 1, kind: 'info', message: 'A' }]} />);
    const list = Array.from(container.querySelectorAll<HTMLElement>('[data-toast-id]'));
    expect(isStacked(list)).toBe(false);
  });

  it('spreads out under the pointer and on focus, and folds back when both go', () => {
    const { container } = render(<ToastRegion />);
    act(() => { pushToast({ kind: 'info', message: 'One' }); pushToast({ kind: 'success', message: 'Two', undo: async () => {} }); });
    const stack = stackOf(container);
    expect(stack.getAttribute('data-toast-spread')).toBe('false');
    fireEvent.pointerEnter(stack);
    expect(stack.getAttribute('data-toast-spread')).toBe('true');
    expect(cards(container).some((el) => el.hasAttribute('data-toast-tucked'))).toBe(false);
    fireEvent.pointerLeave(stack);
    expect(stack.getAttribute('data-toast-spread')).toBe('false');
    act(() => { screen.getByRole('button', { name: 'Undo' }).focus(); });
    expect(stack.getAttribute('data-toast-spread')).toBe('true');
    act(() => { (document.activeElement as HTMLElement).blur(); });
    expect(stack.getAttribute('data-toast-spread')).toBe('false');
  });

  it(`draws at most ${MAX_TOASTS}, the store keeps no more`, () => {
    const { container } = render(<ToastRegion />);
    act(() => { for (let i = 0; i < MAX_TOASTS + 2; i++) pushToast({ kind: 'info', message: `T${i}` }); });
    expect(getToasts()).toHaveLength(MAX_TOASTS);
    expect(cards(container).filter((el) => !el.hasAttribute('data-toast-over'))).toHaveLength(MAX_TOASTS);
  });
});

describe('swipe to dismiss', () => {
  // jsdom has no PointerEvent: a MouseEvent of the pointer type carries the coordinates.
  const ptr = (target: EventTarget, type: string, x: number, y: number) => target.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, button: 0, clientX: x, clientY: y }));
  function swipe(el: HTMLElement, dx: number, dy = 0) {
    ptr(el, 'pointerdown', 100, 100);
    ptr(window, 'pointermove', 100 + dx / 2, 100 + dy / 2);
    ptr(window, 'pointermove', 100 + dx, 100 + dy);
    ptr(window, 'pointerup', 100 + dx, 100 + dy);
  }

  it('a swipe towards the end edge dismisses an end-placed toast', () => {
    const { container } = render(<ToastRegion />);
    act(() => { pushToast({ kind: 'failure', message: 'Push failed' }); });
    const el = cards(container)[0];
    vi.spyOn(performance, 'now').mockReturnValueOnce(0).mockReturnValue(10_000);
    act(() => { swipe(el.querySelector('p')!, 80); });
    expect(getToasts()).toHaveLength(0);
  });

  it('plant: a short drag, or one away from the edge, springs back', () => {
    const { container } = render(<ToastRegion />);
    act(() => { pushToast({ kind: 'failure', message: 'Push failed' }); });
    const el = cards(container)[0];
    vi.spyOn(performance, 'now').mockReturnValue(0).mockReturnValueOnce(0).mockReturnValue(10_000);
    act(() => { swipe(el.querySelector('p')!, 20); });
    expect(getToasts()).toHaveLength(1);
    act(() => { swipe(el.querySelector('p')!, -120); });
    expect(getToasts()).toHaveLength(1);
    expect(el.style.getPropertyValue('--toast-swipe-x')).toBe('');
  });

  it('a press on the toast\'s own button is the button\'s, not a swipe', () => {
    const { container } = render(<ToastRegion />);
    act(() => { pushToast({ kind: 'failure', message: 'Push failed' }); });
    vi.spyOn(performance, 'now').mockReturnValueOnce(0).mockReturnValue(10_000);
    act(() => { swipe(screen.getByRole('button', { name: 'Dismiss' }), 120); });
    expect(cards(container)[0].hasAttribute('data-toast-swiping')).toBe(false);
  });

  it('a top-centre stack is swiped up', () => {
    const { container } = render(<ToastRegion placement="top-center" />);
    act(() => { pushToast({ kind: 'failure', message: 'Push failed' }); });
    vi.spyOn(performance, 'now').mockReturnValueOnce(0).mockReturnValue(10_000);
    act(() => { swipe(cards(container)[0].querySelector('p')!, 0, 90); });
    expect(getToasts()).toHaveLength(1);
    act(() => { swipe(cards(container)[0].querySelector('p')!, 0, -90); });
    expect(getToasts()).toHaveLength(0);
  });
});

describe('a toast for a promise', () => {
  it('shows loading, then turns into the success in the same place, which then times out', async () => {
    vi.useFakeTimers();
    render(<ToastRegion />);
    let done!: (v: number) => void;
    let id = 0;
    act(() => { id = promiseToast(new Promise<number>((r) => { done = r; }), { loading: 'Deploying', success: (n) => `Deployed ${n} services` }); });
    expect(getToasts()[0]).toMatchObject({ id, kind: 'loading', message: 'Deploying' });
    expect(document.querySelector('[data-kind="loading"] .strata-spin')).toBeTruthy();
    // Work under way does not time out.
    act(() => { vi.advanceTimersByTime(TOAST_TIMEOUT_MS * 2); });
    expect(getToasts()).toHaveLength(1);
    await act(async () => { done(3); await Promise.resolve(); });
    expect(getToasts()[0]).toMatchObject({ id, kind: 'success', message: 'Deployed 3 services' });
    act(() => { vi.advanceTimersByTime(TOAST_TIMEOUT_MS + 10); });
    expect(getToasts()).toHaveLength(0);
  });

  it('useNotice().promise turns a rejection into the app\'s failure, which stays', async () => {
    let api: ReturnType<typeof useNotice> | undefined;
    function Probe() { api = useNotice(); return null; }
    render(<KitProvider value={KIT_DEFAULTS}><Probe /><ToastRegion /></KitProvider>);
    let fail!: (e: unknown) => void;
    act(() => { api!.promise(new Promise((_, j) => { fail = j; }), { loading: 'Saving', success: 'Saved' }); });
    await act(async () => { fail(new Error('Quota exceeded')); await Promise.resolve(); await Promise.resolve(); });
    const t = getToasts()[0];
    expect(t.kind).toBe('failure');
    expect(t.message).toMatch(/Quota exceeded|went wrong/);
    expect(t.facts).toBeTruthy();
  });
});

describe('holds and announcements', () => {
  it('a hidden window holds the timers; showing it starts them again in full', () => {
    vi.useFakeTimers();
    let state: DocumentVisibilityState = 'visible';
    const spy = vi.spyOn(document, 'visibilityState', 'get').mockImplementation(() => state);
    try {
      render(<ToastRegion />);
      act(() => { pushToast({ kind: 'success', message: 'Saved' }); });
      state = 'hidden';
      act(() => { document.dispatchEvent(new Event('visibilitychange')); });
      act(() => { vi.advanceTimersByTime(TOAST_TIMEOUT_MS * 3); });
      expect(getToasts()).toHaveLength(1);
      state = 'visible';
      act(() => { document.dispatchEvent(new Event('visibilitychange')); });
      act(() => { vi.advanceTimersByTime(TOAST_TIMEOUT_MS - 10); });
      expect(getToasts()).toHaveLength(1);
      act(() => { vi.advanceTimersByTime(20); });
      expect(getToasts()).toHaveLength(0);
    } finally { spy.mockRestore(); }
  });

  it('a failure is said on the assertive line, the rest on the polite one; the polite line stays first', () => {
    const { container } = render(<ToastRegion />);
    const polite = () => container.querySelector('.toast-region > [data-toast-announce]')!;
    const alert = () => container.querySelector('.toast-region > [data-toast-alert]')!;
    expect(container.querySelector('.toast-region')!.firstElementChild).toBe(polite());
    expect(alert().getAttribute('role')).toBe('alert');
    expect(alert().getAttribute('aria-live')).toBe('assertive');
    act(() => { pushToast({ kind: 'success', message: 'Saved' }); });
    expect(polite().textContent).toBe('Done: Saved');
    expect(alert().textContent).toBe('');
    act(() => { pushToast({ kind: 'failure', message: 'Push failed' }); });
    expect(alert().textContent).toBe('Failed: Push failed');
    expect(polite().textContent).toBe('');
  });

  it('each kind draws its icon in its tone; loading spins', () => {
    const { container } = render(<ToastRegion />);
    act(() => { pushToast({ kind: 'info', message: 'I' }); pushToast({ kind: 'failure', message: 'F' }); pushToast({ kind: 'loading', message: 'L' }); });
    const tones = Array.from(container.querySelectorAll('.strata-toast__icon')).map((el) => el.getAttribute('data-tone'));
    expect(tones.sort()).toEqual(['failure', 'info', 'loading']);
    expect(container.querySelectorAll('.strata-toast__icon svg')).toHaveLength(3);
  });
});
