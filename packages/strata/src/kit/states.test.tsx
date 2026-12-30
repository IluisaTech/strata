// @vitest-environment jsdom
/**
 * The state vocabulary and the loading clock.
 *
 * The clock is the contract: nothing for 1 s, then the component's own
 * placeholder held at least 400 ms, Progress after 3 s, a background sentence
 * after 10 s; a refresh never shows a placeholder; reduced motion turns pulse
 * and fade off. One status and one aria-busy per region.
 */
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  AsyncRegion, DataTable, KIT_DEFAULTS, KeyValue, KeyValues, KitProvider, List, Progress, Section, StatTile, StateMessage, Surface,
} from './index';
import type { KitState } from './index';

afterEach(() => { cleanup(); vi.useRealTimers(); });

const cols = [{ key: 'name', header: 'Name', render: (r: { id: string; name: string }) => r.name }];
const rows = [{ id: 'a', name: 'alpha' }, { id: 'b', name: 'beta' }];
const now = { ...KIT_DEFAULTS, timing: { loadingDelayMs: 0, loadingMinMs: 0 } };

function setReducedMotion(on: boolean) {
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    writable: true,
    value: (q: string) => ({ matches: on && q.includes('reduce'), media: q, addEventListener: () => {}, removeEventListener: () => {} }),
  });
}

describe('the loading clock (fake timers)', () => {
  beforeEach(() => { vi.useFakeTimers(); setReducedMotion(false); });

  it('draws nothing visible for 1 s, then the placeholder; Progress at 3 s; the background sentence at 10 s', () => {
    const { container } = render(<List label="Runs" items={[]} state="loading" />);
    const part = () => container.querySelector('[data-placeholder]');
    expect(part()?.getAttribute('data-placeholder')).toBe('wait');
    expect(part()?.className).toMatch(/invisible/);
    expect(screen.queryByRole('progressbar')).toBeNull();
    act(() => { vi.advanceTimersByTime(999); });
    expect(part()?.getAttribute('data-placeholder')).toBe('wait');
    act(() => { vi.advanceTimersByTime(1); });
    expect(part()?.getAttribute('data-placeholder')).toBe('shown');
    expect(part()?.className).not.toMatch(/invisible/);
    act(() => { vi.advanceTimersByTime(2000); });
    expect(screen.getByRole('progressbar')).toBeTruthy();
    expect(screen.queryByText(/longer than usual/)).toBeNull();
    act(() => { vi.advanceTimersByTime(7000); });
    expect(screen.getByText(/longer than usual/)).toBeTruthy();
    expect(screen.getByRole('status').textContent).toMatch(/background/);
  });

  it('holds a shown placeholder at least 400 ms after the data arrives', () => {
    const { rerender, container } = render(<List label="Runs" items={[]} state="loading" />);
    act(() => { vi.advanceTimersByTime(1100); });
    rerender(<List label="Runs" items={rows.map((r) => ({ id: r.id, title: r.name }))} state="ready" />);
    expect(container.querySelector('[data-list-state="loading"]')).toBeTruthy();
    act(() => { vi.advanceTimersByTime(299); });
    expect(screen.queryByText('alpha')).toBeNull();
    act(() => { vi.advanceTimersByTime(10); });
    expect(screen.getByText('alpha')).toBeTruthy();
  });

  it('never flashes a placeholder when the data arrives inside the delay', () => {
    const { rerender, container } = render(<List label="Runs" items={[]} state="loading" />);
    act(() => { vi.advanceTimersByTime(500); });
    rerender(<List label="Runs" items={[{ id: 'a', title: 'alpha' }]} state="ready" />);
    expect(screen.getByText('alpha')).toBeTruthy();
    expect(container.querySelector('[data-placeholder]')).toBeNull();
  });

  it('a refresh shows the data and a line, never a placeholder', () => {
    const { container } = render(<List label="Runs" items={[{ id: 'a', title: 'alpha' }]} state="refreshing" />);
    act(() => { vi.advanceTimersByTime(5000); });
    expect(screen.getByText('alpha')).toBeTruthy();
    expect(container.querySelector('[data-placeholder]')).toBeNull();
    expect(container.querySelector('[data-refresh-line]')).toBeTruthy();
    expect(container.querySelector('[aria-busy="true"]')).toBeTruthy();
  });

  it('the provider can retime the clock', () => {
    const { container } = render(
      <KitProvider value={{ ...KIT_DEFAULTS, timing: { loadingDelayMs: 200 } }}><List label="Runs" items={[]} state="loading" /></KitProvider>,
    );
    act(() => { vi.advanceTimersByTime(200); });
    expect(container.querySelector('[data-placeholder]')?.getAttribute('data-placeholder')).toBe('shown');
  });
});

describe('reduced motion', () => {
  afterEach(() => setReducedMotion(false));
  it('turns pulse, fade and the indeterminate motion off', () => {
    setReducedMotion(true);
    const { container } = render(<KitProvider value={now}><List label="Runs" items={[]} state="loading" /><Progress label="Copying" /></KitProvider>);
    expect(container.querySelector('.animate-pulse')).toBeNull();
    expect(container.querySelector('.animate-fadeIn')).toBeNull();
    expect(container.querySelector('.strata-indeterminate')).toBeNull();
    expect(container.querySelectorAll('[data-skeleton-bar]').length).toBeGreaterThan(0);
  });
  it('pulses with motion allowed', () => {
    setReducedMotion(false);
    const { container } = render(<KitProvider value={now}><List label="Runs" items={[]} state="loading" /></KitProvider>);
    expect(container.querySelector('.animate-pulse')).toBeTruthy();
  });
});

describe('AsyncRegion (retimed)', () => {
  it('renders the children with the placeholder: one status, one aria-busy, inert placeholder parts', () => {
    const { container } = render(
      <KitProvider value={now}>
        <AsyncRegion resource={{ data: undefined, error: undefined, loading: true }} placeholder={[]} label="Clusters">
          {(data: { id: string; name: string }[]) => (
            <>
              <Section title="Clusters"><DataTable columns={cols} rows={data} rowKey={(r) => r.id} /></Section>
              <List label="Recent" items={data.map((r) => ({ id: r.id, title: r.name }))} />
            </>
          )}
        </AsyncRegion>
      </KitProvider>,
    );
    expect(screen.getAllByRole('status')).toHaveLength(1);
    expect(screen.getByRole('status').textContent).toBe('Clusters: Loading…');
    expect(container.querySelectorAll('[aria-busy="true"]')).toHaveLength(1);
    expect(screen.getByRole('heading', { name: 'Clusters' })).toBeTruthy();
    expect(screen.getByRole('columnheader', { name: 'Name' })).toBeTruthy();
    const parts = container.querySelectorAll('[data-placeholder]');
    expect(parts.length).toBeGreaterThanOrEqual(2);
    parts.forEach((p) => { expect(p.hasAttribute('inert')).toBe(true); expect(p.getAttribute('aria-hidden')).toBe('true'); });
  });

  it('without a placeholder draws its own placeholder rows (no children called)', () => {
    const children = vi.fn(() => <p>data</p>);
    const { container } = render(
      <KitProvider value={now}><AsyncRegion resource={{ data: undefined, error: undefined, loading: true }}>{children}</AsyncRegion></KitProvider>,
    );
    expect(children).not.toHaveBeenCalled();
    expect(container.querySelector('[data-placeholder]')).toBeTruthy();
  });

  it('a reload with data is refreshing', () => {
    const { container } = render(
      <KitProvider value={now}><AsyncRegion resource={{ data: ['x'], error: undefined, loading: true }}>{(d: string[]) => <p>{d[0]}</p>}</AsyncRegion></KitProvider>,
    );
    expect(screen.getByText('x')).toBeTruthy();
    expect(container.querySelector('[data-async-region="refreshing"]')).toBeTruthy();
    expect(container.querySelector('[data-refresh-line]')).toBeTruthy();
  });

  it('the error still draws an ErrorState with Retry', () => {
    const retry = vi.fn();
    render(<AsyncRegion resource={{ data: undefined, error: new Error('boom'), loading: false }} onRetry={retry}>{() => null}</AsyncRegion>);
    expect(screen.getByRole('button', { name: /retry/i })).toBeTruthy();
  });
});

const STATES: KitState[] = ['ready', 'loading', 'refreshing', 'empty', 'error', 'denied', 'stale'];

describe('each data-bearing component draws every state inside its frame', () => {
  for (const s of STATES) {
    it(`DataTable state=${s}`, () => {
      const { container } = render(
        <KitProvider value={now}><DataTable columns={cols} rows={s === 'empty' ? [] : rows} rowKey={(r) => r.id} state={s} error={new Error('boom')} /></KitProvider>,
      );
      expect(screen.getByRole('columnheader', { name: 'Name' })).toBeTruthy();
      if (s === 'loading') expect(container.querySelector('tbody[data-placeholder]')).toBeTruthy();
      if (s === 'error') expect(container.textContent).toMatch(/boom|went wrong|failed/i);
      if (s === 'denied') expect(container.querySelector('[data-state-message="denied"]')).toBeTruthy();
      if (s === 'ready' || s === 'refreshing' || s === 'stale') expect(screen.getByText('alpha')).toBeTruthy();
      if (s === 'stale') expect(screen.getByText(/out of date/)).toBeTruthy();
    });

    it(`List state=${s}`, () => {
      const { container } = render(
        <KitProvider value={now}><List label="Runs" items={s === 'empty' ? [] : [{ id: 'a', title: 'alpha' }]} state={s} error={new Error('boom')} /></KitProvider>,
      );
      expect(container.querySelector(`[data-list-state="${s}"]`)).toBeTruthy();
    });

    it(`KeyValues state=${s}`, () => {
      const { container } = render(
        <KitProvider value={now}><KeyValues state={s} error={new Error('boom')}><KeyValue label="Region">us-east</KeyValue></KeyValues></KitProvider>,
      );
      if (s === 'loading') { expect(screen.getByText('Region')).toBeTruthy(); expect(container.querySelector('[data-skeleton-bar]')).toBeTruthy(); }
      if (s === 'empty' || s === 'error' || s === 'denied') expect(container.querySelector('[data-state-message]')).toBeTruthy();
      if (s === 'ready') expect(screen.getByText('us-east')).toBeTruthy();
    });

    it(`Surface and Section state=${s}`, () => {
      const { container } = render(
        <KitProvider value={now}>
          <Surface title="Usage" state={s} error={new Error('boom')}><p>body</p></Surface>
          <Section title="Members" description="Who can sign in" state={s} error={new Error('boom')}><p>members</p></Section>
        </KitProvider>,
      );
      expect(screen.getByText('Usage')).toBeTruthy();
      expect(screen.getByRole('heading', { name: 'Members' })).toBeTruthy();
      if (s === 'empty' || s === 'error' || s === 'denied') {
        expect(container.querySelectorAll(`[data-state-message="${s}"]`)).toHaveLength(2);
        expect(screen.queryByText('body')).toBeNull();
      }
      if (s === 'ready') expect(screen.getByText('members')).toBeTruthy();
    });

    it(`StatTile state=${s}`, () => {
      render(<KitProvider value={now}><StatTile label="Spend" value="$12" state={s} error={new Error('boom')} /></KitProvider>);
      expect(screen.getByText('Spend')).toBeTruthy();
      if (s === 'ready') expect(screen.getByText('$12')).toBeTruthy();
    });
  }
});

describe('back-compat', () => {
  it('DataTable `loading` (no state) keeps the 0.1.0 rendering path', () => {
    const { container } = render(<DataTable columns={cols} rows={[]} rowKey={(r) => r.id} loading />);
    expect(container.querySelector('[data-table-state]')).toBeNull();
    expect(container.textContent).not.toMatch(/alpha/);
  });
});

describe('StateMessage', () => {
  it('writes the who-line per kind and offers one action', async () => {
    const clear = vi.fn();
    const { rerender } = render(<StateMessage kind="denied" />);
    expect(screen.getByText('Ask an org admin for access.')).toBeTruthy();
    rerender(<StateMessage kind="unconfigured" />);
    expect(screen.getByText('A platform administrator can turn this on.')).toBeTruthy();
    rerender(<StateMessage kind="empty-filtered" onClear={clear} />);
    const clearButton = screen.getByRole('button', { name: 'Clear filters' });
    // A link button: no side padding, so it lines up under the message.
    expect(clearButton.className).toMatch(/\bs-button-link-sm\b/);
    clearButton.click();
    expect(clear).toHaveBeenCalled();
    rerender(<StateMessage kind="off" who="a billing admin" compact />);
    expect(screen.getByText(/A billing admin can turn this on/)).toBeTruthy();
  });
  it('unconfigured with a gate keeps what and why above the needs, and says the feature sentence as documented', () => {
    const gate = { available: false, reason: 'health_off', needs: [{ what: 'A compute connection', who: 'platform admin' }] };
    const { rerender } = render(<StateMessage kind="unconfigured" gate={gate} feature="Health" />);
    expect(screen.getByText('Health is not set up yet.')).toBeTruthy();
    rerender(<StateMessage kind="unconfigured" gate={gate} feature="Health" what="Health checks are off here." why="They run on a compute connection." />);
    expect(screen.queryByText('Health is not set up yet.')).toBeNull();
    expect(screen.getByText('Health checks are off here.')).toBeTruthy();
    expect(screen.getByText('They run on a compute connection.')).toBeTruthy();
    expect(screen.getByText(/Ask a platform admin to set up a compute connection/)).toBeTruthy();
    rerender(<StateMessage kind="unconfigured" gate={gate} compact what="Health checks are off here." why="They run on a compute connection." />);
    expect(screen.getByText(/Health checks are off here\. They run on a compute connection\. Ask a platform admin/)).toBeTruthy();
  });
  it('the error kind is an alert with Retry', () => {
    render(<StateMessage kind="error" error={new Error('boom')} onRetry={() => {}} />);
    expect(screen.getByRole('alert')).toBeTruthy();
    expect(screen.getByRole('button', { name: /retry/i })).toBeTruthy();
  });
});

describe('Progress', () => {
  it('is determinate with a value and says the eta', () => {
    render(<Progress label="Copying" value={40} eta="about 2 min left" />);
    const bar = screen.getByRole('progressbar', { name: /Copying/ });
    expect(bar.getAttribute('aria-valuenow')).toBe('40');
    expect(screen.getByText(/about 2 min left/)).toBeTruthy();
  });
  it('is indeterminate without a value; spinner shape', () => {
    render(<Progress label="Waiting" shape="spinner" />);
    expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBeNull();
  });
});
