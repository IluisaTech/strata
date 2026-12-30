// @vitest-environment jsdom
import { act, cleanup, render, renderHook, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import axe from 'axe-core';
import { TransferProgress, formatTransferBytes, transferSentence, useTransferProgress } from './index';

afterEach(cleanup);

const MB = 1024 * 1024;

describe('TransferProgress', () => {
  it('says how much has gone, of how much, and how fast', () => {
    expect(
      transferSentence({ phase: 'uploading', loaded: 42.1 * MB, total: 150 * MB, bytesPerSecond: 3.2 * MB })
    ).toBe('Uploading 42.1 MB of 150.0 MB · 3.2 MB/s');
    expect(transferSentence({ phase: 'uploading', loaded: 1, total: 2048, bytesPerSecond: null }, 'a.csv')).toBe(
      'Uploading a.csv: 1 B of 2.0 KB'
    );
  });

  it('switches to "Saving to storage…" when the last byte has left', () => {
    expect(transferSentence({ phase: 'storing', loaded: 5, total: 5, bytesPerSecond: 1 })).toBe('Saving to storage…');
  });

  it('draws a determinate bar while sending and an indeterminate one while storing or without a byte count', () => {
    const { rerender } = render(
      <TransferProgress name="a.csv" state={{ phase: 'uploading', loaded: 25, total: 100, bytesPerSecond: null }} />
    );
    const bar = screen.getByLabelText('Upload of a.csv') as HTMLProgressElement;
    expect(bar.getAttribute('value')).toBe('25');
    expect(bar.getAttribute('max')).toBe('100');
    rerender(<TransferProgress name="a.csv" state={{ phase: 'storing', loaded: 100, total: 100, bytesPerSecond: null }} />);
    expect(screen.getByLabelText('Upload of a.csv').hasAttribute('value')).toBe(false);
    expect(screen.getByText('Saving a.csv to storage…')).toBeTruthy();
    expect(screen.getByRole('status').textContent).toBe('Saving to storage');
    rerender(<TransferProgress name="a.csv" state={{ phase: 'uploading', loaded: 0, total: 0, bytesPerSecond: null }} />);
    expect(screen.getByLabelText('Upload of a.csv').hasAttribute('value')).toBe(false);
    expect(screen.getByText('Uploading a.csv…')).toBeTruthy();
  });

  it('renders nothing without a state', () => {
    const { container } = render(<TransferProgress state={null} />);
    expect(container.innerHTML).toBe('');
  });

  it('has no axe violations', async () => {
    const { container } = render(
      <TransferProgress state={{ phase: 'uploading', loaded: 25, total: 100, bytesPerSecond: 10 }} />
    );
    const result = await axe.run(container, { rules: { 'color-contrast': { enabled: false } } });
    expect(result.violations).toEqual([]);
  });

  it('formats sizes the way the product already does', () => {
    expect(formatTransferBytes(512)).toBe('512 B');
    expect(formatTransferBytes(1536)).toBe('1.5 KB');
    expect(formatTransferBytes(3 * 1024 ** 3)).toBe('3.00 GB');
  });
});

describe('useTransferProgress', () => {
  it('feeds phase and bytes, measures speed from the first byte, and resets', () => {
    let t = 1000;
    const { result } = renderHook(() => useTransferProgress(() => t));
    act(() => result.current.handlers.onPhase('uploading'));
    expect(result.current.state).toEqual({ phase: 'uploading', loaded: 0, total: 0, bytesPerSecond: null });
    act(() => result.current.handlers.onProgress(0, 1000));
    t = 3000;
    act(() => result.current.handlers.onProgress(500, 1000));
    expect(result.current.state).toEqual({ phase: 'uploading', loaded: 500, total: 1000, bytesPerSecond: 250 });
    act(() => result.current.handlers.onPhase('storing'));
    expect(result.current.state?.phase).toBe('storing');
    expect(result.current.state?.loaded).toBe(500);
    act(() => result.current.reset());
    expect(result.current.state).toBeNull();
  });
});
