// @vitest-environment jsdom
/**
 * What a product's own toast store does that the kit's must too, so a product
 * can drop its copy (keyed replace, an address with Copy, sticky on one page, a
 * followed link that dismisses, links through the product's router, one toast
 * per thrown value, a toast across a page load, a hostname kept whole, focus
 * kept off `<body>` when a toast goes).
 */
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  KIT_DEFAULTS, KitProvider, ToastRegion, claimAnnouncement, dismissToast, getToasts, pushToast, pushToastAfterLoad,
  registerToastHost, resolveFailureToast, settleStickyToasts, useNotice, type KitLinkProps, type NoticeApi,
} from './index';
import { TOAST_AFTER_LOAD_KEY, TOAST_TIMEOUT_MS } from './index';
import { __resetToastsForTests } from './testing';

beforeEach(() => { sessionStorage.clear(); });
afterEach(() => { cleanup(); __resetToastsForTests(); vi.useRealTimers(); sessionStorage.clear(); });

const messages = () => getToasts().map((t) => t.message);

describe('the store', () => {
  it('a toast with a key replaces the earlier one with that key, whatever its kind', () => {
    pushToast({ kind: 'success', message: 'Public: anyone can read', key: 'visibility' });
    pushToast({ kind: 'info', message: 'Unrelated' });
    pushToast({ kind: 'success', message: 'Organization: members can read', key: 'visibility' });
    expect(messages()).toEqual(['Organization: members can read', 'Unrelated']);
    pushToast({ kind: 'success', message: 'Another subject', key: 'other' });
    expect(messages()).toHaveLength(3);
  });

  it('acknowledgements replace each other, but not one that carries a link out', () => {
    pushToast({ kind: 'neutral', message: 'Retry requested', action: { label: 'Open run', href: '/runs/7' } });
    pushToast({ kind: 'neutral', message: 'Dismissed' });
    pushToast({ kind: 'neutral', message: 'Muted' });
    expect(messages()).toEqual(['Muted', 'Retry requested']);
  });

  it('settleStickyToasts dismisses a sticky toast whose link is the new page, and unsticks the rest', () => {
    vi.useFakeTimers();
    pushToast({ kind: 'success', message: 'Your app is live', sticky: true, action: { label: 'Open', href: '/apps/1?tab=logs' } });
    pushToast({ kind: 'info', message: 'Elsewhere', sticky: true, action: { label: 'Open', href: '/runs/9' } });
    pushToast({ kind: 'failure', message: 'Failed', sticky: true });
    act(() => { vi.advanceTimersByTime(TOAST_TIMEOUT_MS * 2); });
    expect(messages()).toHaveLength(3);
    act(() => settleStickyToasts('/apps/1'));
    expect(messages()).toEqual(['Failed', 'Elsewhere']);
    expect(getToasts().every((t) => !t.sticky)).toBe(true);
    act(() => { vi.advanceTimersByTime(TOAST_TIMEOUT_MS); });
    // The info leaves on the usual clock; a failure still waits to be dismissed.
    expect(messages()).toEqual(['Failed']);
  });

  it('claimAnnouncement is true once per thrown value, and always for a primitive', () => {
    const err = new Error('boom');
    expect(claimAnnouncement(err)).toBe(true);
    expect(claimAnnouncement(err)).toBe(false);
    expect(claimAnnouncement(new Error('boom'))).toBe(true);
    expect(claimAnnouncement('Name is required')).toBe(true);
    expect(claimAnnouncement('Name is required')).toBe(true);
    expect(claimAnnouncement(null)).toBe(true);
  });

  it('useNotice().failure claims the value and resolveFailureToast takes its toast down', () => {
    let notice!: NoticeApi;
    function Probe() { notice = useNotice(); return null; }
    render(<Probe />);
    const err = new Error('Could not save');
    let id = 0;
    act(() => { id = notice.failure(err); });
    expect(getToasts().map((t) => t.id)).toEqual([id]);
    expect(claimAnnouncement(err), 'the toast claimed it: a second surface stays quiet').toBe(false);
    act(() => resolveFailureToast(new Error('Could not save')));
    expect(getToasts()).toHaveLength(1);
    act(() => resolveFailureToast(err));
    expect(getToasts()).toHaveLength(0);
  });

  it('useNotice success and info take a key', () => {
    let notice!: NoticeApi;
    function Probe() { notice = useNotice(); return null; }
    render(<Probe />);
    act(() => { notice.success('Saved draft', { key: 'draft' }); notice.info('Saved draft again', { key: 'draft' }); });
    expect(messages()).toEqual(['Saved draft again']);
  });
});

describe('a toast across a page load', () => {
  it('is kept in sessionStorage and raised once by the next host', () => {
    pushToastAfterLoad({ kind: 'success', message: 'Signed in', action: { label: 'Open', href: '/home' } });
    expect(getToasts()).toHaveLength(0);
    expect(sessionStorage.getItem(TOAST_AFTER_LOAD_KEY)).not.toBeNull();
    const off = registerToastHost();
    expect(getToasts().map((t) => [t.message, t.action?.href])).toEqual([['Signed in', '/home']]);
    off();
    registerToastHost()();
    expect(getToasts()).toHaveLength(1);
  });

  it('drops a stash older than a minute, a link off the app and a malformed stash', () => {
    vi.useFakeTimers();
    pushToastAfterLoad({ kind: 'info', message: 'Old' });
    vi.advanceTimersByTime(61_000);
    registerToastHost()();
    expect(getToasts()).toHaveLength(0);
    pushToastAfterLoad({ kind: 'info', message: 'Off-site link', action: { label: 'Open', href: '//evil.example/x' } });
    registerToastHost()();
    expect(getToasts().map((t) => [t.message, t.action])).toEqual([['Off-site link', undefined]]);
    sessionStorage.setItem(TOAST_AFTER_LOAD_KEY, '{not json');
    registerToastHost()();
    sessionStorage.setItem(TOAST_AFTER_LOAD_KEY, JSON.stringify({ kind: 'shout', message: 'x', at: Date.now() }));
    registerToastHost()();
    expect(getToasts()).toHaveLength(1);
  });

  it('the host unregister is idempotent and never counts below zero', () => {
    const off = registerToastHost();
    off(); off();
    const again = registerToastHost();
    render(<ToastRegion />);
    again();
    // One region still mounted: a host is present.
    expect(screen.getByRole('status')).toBeTruthy();
  });
});

describe('drawing', () => {
  function RouterLink({ to, children, ...rest }: KitLinkProps) {
    return <a href={`#router${to}`} data-router="" {...rest}>{children}</a>;
  }
  const withRouter = (ui: React.ReactNode) => <KitProvider value={{ ...KIT_DEFAULTS, Link: RouterLink }}>{ui}</KitProvider>;

  it('a path in the app goes through the product Link; another address is a plain link', () => {
    render(withRouter(<ToastRegion />));
    act(() => { pushToast({ kind: 'info', message: 'Run finished', action: { label: 'Open run', href: '/runs/7' }, also: { label: 'Status page', href: 'https://status.example.com' } }); });
    const inApp = screen.getByRole('link', { name: 'Open run' });
    expect(inApp.hasAttribute('data-router')).toBe(true);
    expect(inApp.getAttribute('href')).toBe('#router/runs/7');
    const out = screen.getByRole('link', { name: 'Status page' });
    expect(out.hasAttribute('data-router')).toBe(false);
    expect(out.getAttribute('href')).toBe('https://status.example.com');
  });

  it('following a link calls onFollow and dismisses the toast', () => {
    const onFollow = vi.fn();
    render(withRouter(<ToastRegion />));
    act(() => { pushToast({ kind: 'info', message: 'New comment', action: { label: 'Open', href: '/pr/3' }, onFollow }); });
    fireEvent.click(screen.getByRole('link', { name: 'Open' }));
    expect(onFollow).toHaveBeenCalledTimes(1);
    expect(getToasts()).toHaveLength(0);
  });

  it('an address opens in a new tab and has Copy; it takes the card, not one line', () => {
    render(<ToastRegion />);
    act(() => { pushToast({ kind: 'success', message: 'Your app is live', sticky: true, address: { url: 'https://quiet-harbor-k3f9.example.com/', shown: 'quiet-harbor-k3f9.example.com' } }); });
    const link = screen.getByRole('link', { name: 'quiet-harbor-k3f9.example.com' });
    expect(link.getAttribute('target')).toBe('_blank');
    expect(link.getAttribute('rel')).toBe('noopener noreferrer');
    expect(screen.getByRole('button', { name: 'Copy the address' })).toBeTruthy();
    expect(document.querySelector('[data-toast-compact]')).toBeNull();
  });

  it('a hostname in the sentence is kept whole', () => {
    render(<ToastRegion />);
    act(() => { pushToast({ kind: 'success', message: 'Deployed to quiet-harbor-k3f9.example.com just now' }); });
    const host = document.querySelector<HTMLElement>('[data-toast-host]');
    expect(host?.textContent).toBe('quiet-harbor-k3f9.example.com');
    expect(host?.style.overflowWrap).toBe('anywhere');
    expect(host?.closest('p')?.textContent).toBe('Deployed to quiet-harbor-k3f9.example.com just now');
    act(() => { pushToast({ kind: 'info', message: 'Saved' }); });
    expect(document.querySelectorAll('[data-toast-host]')).toHaveLength(1);
  });

  it('a pathname change settles sticky toasts; the first render does not', () => {
    const { rerender } = render(<ToastRegion pathname="/apps/1" />);
    act(() => { pushToast({ kind: 'success', message: 'Live', sticky: true, action: { label: 'Open', href: '/apps/2' } }); });
    rerender(<ToastRegion pathname="/apps/1" />);
    expect(getToasts()[0].sticky).toBe(true);
    rerender(<ToastRegion pathname="/apps/2" />);
    expect(getToasts()).toHaveLength(0);
  });

  it('a dismissed toast that held focus hands it to the next toast, then to main, never <body>', () => {
    render(<><main><button type="button">Page</button></main><ToastRegion /></>);
    let first = 0;
    act(() => { first = pushToast({ kind: 'failure', message: 'One failed' }); pushToast({ kind: 'failure', message: 'Two failed' }); });
    const dismissOf = (id: number) => document.querySelector<HTMLElement>(`[data-toast-id="${id}"] [data-toast-dismiss]`)!;
    const newest = getToasts()[0].id;
    dismissOf(newest).focus();
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
    expect(document.activeElement).toBe(dismissOf(first));
    fireEvent.click(dismissOf(first));
    expect(getToasts()).toHaveLength(0);
    expect(document.activeElement?.tagName).toBe('MAIN');
  });

  it('a toast that holds focus and leaves from code (a timer, dismissToast) hands focus on too', () => {
    render(<><main><button type="button">Page</button></main><ToastRegion /></>);
    let first = 0; let second = 0;
    act(() => { first = pushToast({ kind: 'failure', message: 'One failed' }); second = pushToast({ kind: 'failure', message: 'Two failed' }); });
    const dismissOf = (id: number) => document.querySelector<HTMLElement>(`[data-toast-id="${id}"] [data-toast-dismiss]`)!;
    act(() => dismissOf(second).focus());
    act(() => dismissToast(second));
    expect(document.activeElement).toBe(dismissOf(first));
    act(() => dismissToast(first));
    expect(document.activeElement?.tagName).toBe('MAIN');
  });

  it('dismissing a toast that does not hold focus leaves focus where it is', () => {
    render(<><main><button type="button">Page</button></main><ToastRegion /></>);
    let id = 0;
    act(() => { id = pushToast({ kind: 'failure', message: 'Failed' }); });
    screen.getByRole('button', { name: 'Page' }).focus();
    act(() => dismissToast(id));
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Page' }));
  });
});
