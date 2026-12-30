// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AsyncRegion } from './AsyncRegion.js';
import { KIT_DEFAULTS, KitProvider } from './KitProvider.js';
import { Skeleton } from './Surfaces.js';

const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

describe('a long load', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });
  const show = (waiting: boolean, resend = vi.fn()) => {
    render(<KitProvider value={{ ...KIT_DEFAULTS, reads: { waiting: () => waiting, resend } }}><Skeleton /><Skeleton /></KitProvider>);
    return resend;
  };

  it('offers once, after 15 s, to send the reads again', async () => {
    const resend = show(true);
    await wait(14_999);
    expect(screen.queryByText('Still loading')).toBeNull();
    await wait(1);
    expect(screen.getAllByText('Still loading')).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(resend).toHaveBeenCalledTimes(1);
  });

  it('keeps the button outside the inert placeholder of a region', async () => {
    const reads = { waiting: () => true, resend: vi.fn() };
    render(
      <KitProvider value={{ ...KIT_DEFAULTS, reads }}>
        <AsyncRegion resource={{ data: undefined, error: null, loading: true }} loadingFallback={<Skeleton />}>{() => null}</AsyncRegion>
      </KitProvider>,
    );
    await wait(16_000);
    const button = screen.getByRole('button', { name: 'Try again' });
    expect(button.closest('[data-placeholder]')).toBeNull();
    expect(screen.getAllByText('Still loading')).toHaveLength(1);
  });

  it('says nothing when no read is unanswered', async () => {
    show(false);
    await wait(20_000);
    expect(screen.queryByText('Still loading')).toBeNull();
  });
});
