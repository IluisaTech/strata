// @vitest-environment jsdom
/**
 * useUrlState: the address is the state. A default is left out; unreadable
 * text shows the default without rewriting the address; filters replace and
 * navigation pushes; Back restores; several setters in one event make one
 * entry; a router adapter is used when given; a server render shows defaults.
 */
import { act, cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { KitProvider, KIT_DEFAULTS } from '../KitProvider';
import type { KitRouter } from './adapters';
import { url } from './codecs';
import { useUrlState, useUrlStates } from './useUrlState';

const TABS = ['overview', 'runs', 'settings'] as const;

function Screen() {
  const [q, setQ] = useUrlState('q', url.string, '');
  const [tab, setTab] = useUrlState('tab', url.enum(TABS), 'overview', { history: 'push' });
  const [status, setStatus] = useUrlState('status', url.array(url.string), [] as string[]);
  return (
    <div>
      <input aria-label="Search" value={q} onChange={(e) => setQ(e.target.value)} />
      <output data-testid="tab">{tab}</output>
      <output data-testid="status">{status.join('|')}</output>
      <button type="button" onClick={() => setTab('runs')}>Runs</button>
      <button type="button" onClick={() => setTab('overview')}>Overview</button>
      <button type="button" onClick={() => setStatus((s) => [...s, 'open'])}>Open</button>
      <button type="button" onClick={() => { setStatus(['failed']); setTab('settings'); }}>Both</button>
    </div>
  );
}

const go = (path: string) => window.history.replaceState(null, '', path);
const back = async () => {
  await act(async () => {
    window.history.back();
    await new Promise((r) => window.addEventListener('popstate', r, { once: true }));
  });
};

beforeEach(() => go('/list'));
afterEach(() => { cleanup(); vi.restoreAllMocks(); go('/'); });

describe('useUrlState', () => {
  it('reads the address and leaves defaults out of it', async () => {
    go('/list?tab=runs&keep=1#frag');
    render(<Screen />);
    expect(screen.getByTestId('tab').textContent).toBe('runs');
    await userEvent.click(screen.getByRole('button', { name: 'Overview' }));
    expect(window.location.search).toBe('?keep=1');
    expect(window.location.hash).toBe('#frag');
  });

  it('unreadable text shows the default and the address is not rewritten', () => {
    go('/list?tab=bogus');
    const spy = vi.spyOn(window.history, 'replaceState');
    render(<Screen />);
    expect(screen.getByTestId('tab').textContent).toBe('overview');
    expect(window.location.search).toBe('?tab=bogus');
    expect(spy).not.toHaveBeenCalled();
  });

  it('typing replaces (Back leaves, not a letter at a time); a tab pushes', async () => {
    const push = vi.spyOn(window.history, 'pushState');
    render(<Screen />);
    await userEvent.type(screen.getByRole('textbox', { name: 'Search' }), 'api');
    expect(window.location.search).toBe('?q=api');
    expect(push).not.toHaveBeenCalled();
    expect((screen.getByRole('textbox') as HTMLInputElement).value).toBe('api');
    await userEvent.click(screen.getByRole('button', { name: 'Runs' }));
    expect(push).toHaveBeenCalledTimes(1);
    expect(window.location.search).toBe('?q=api&tab=runs');
  });

  it('Back restores the view', async () => {
    render(<Screen />);
    await userEvent.click(screen.getByRole('button', { name: 'Runs' }));
    expect(screen.getByTestId('tab').textContent).toBe('runs');
    await back();
    expect(screen.getByTestId('tab').textContent).toBe('overview');
    expect(window.location.search).toBe('');
  });

  it('two setters in one event compose into one entry', async () => {
    const push = vi.spyOn(window.history, 'pushState');
    const replace = vi.spyOn(window.history, 'replaceState');
    render(<Screen />);
    await userEvent.click(screen.getByRole('button', { name: 'Both' }));
    expect(window.location.search).toBe('?status=failed&tab=settings');
    // The filter replaced (no entry), then the tab pushed one: one new entry.
    expect(push).toHaveBeenCalledTimes(1);
    expect(replace).toHaveBeenCalledTimes(1);
  });

  it('functional updates read the latest value', async () => {
    render(<Screen />);
    await userEvent.click(screen.getByRole('button', { name: 'Open' }));
    await userEvent.click(screen.getByRole('button', { name: 'Open' }));
    expect(screen.getByTestId('status').textContent).toBe('open|open');
  });

  it('uses the KitProvider router when given', async () => {
    let search = '?tab=settings';
    const setSearch = vi.fn((s: string) => { search = s; });
    const router: KitRouter = { useSearch: () => ({ search, setSearch }) };
    render(<KitProvider value={{ ...KIT_DEFAULTS, router }}><Screen /></KitProvider>);
    expect(screen.getByTestId('tab').textContent).toBe('settings');
    await userEvent.click(screen.getByRole('button', { name: 'Runs' }));
    expect(setSearch).toHaveBeenCalledWith('?tab=runs', 'push');
    expect(window.location.search).toBe('');
  });

  it('a server render shows the defaults', () => {
    go('/list?tab=runs');
    const html = renderToString(<Screen />);
    expect(html).toContain('overview');
    expect(html).not.toContain('>runs<');
  });

  it('planted regression: a setter that wrote the default would dirty the link', async () => {
    // The guard: the default's written text is compared, so an equal array default is left out.
    function Arr() {
      const [v, set] = useUrlState('s', url.array(url.string), ['a']);
      return <button type="button" onClick={() => set(['a'])}>{v.join()}</button>;
    }
    render(<Arr />);
    await userEvent.click(screen.getByRole('button'));
    expect(window.location.search).toBe('');
  });

  it('useUrlStates: prefixed keys, one entry for several fields', async () => {
    const push = vi.spyOn(window.history, 'pushState');
    function Two() {
      const [v, set] = useUrlStates({
        q: { codec: url.string, default: '' },
        page: { codec: url.page, default: 1, history: 'push' },
      }, { prefix: 'runs.' });
      return <button type="button" onClick={() => set({ q: 'x', page: 2 })}>{`${v.q}:${v.page}`}</button>;
    }
    render(<Two />);
    await userEvent.click(screen.getByRole('button'));
    expect(window.location.search).toBe('?runs.q=x&runs.page=2');
    expect(push).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button').textContent).toBe('x:2');
  });
});
