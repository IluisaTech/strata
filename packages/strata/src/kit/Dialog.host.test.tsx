// @vitest-environment jsdom
/**
 * One DialogHost renders. A second (an example pasted under an app that
 * already mounts one) is inert and warns in development, so a confirm never
 * opens twice; when the first goes, the next takes over without dropping
 * what is pending, and only the last host's unmount cancels it.
 */
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DialogHost, confirmDialog } from './Dialog';
import { __resetDialogsForTests } from './testing';

afterEach(() => { cleanup(); __resetDialogsForTests(); vi.restoreAllMocks(); });

describe('DialogHost mounted twice', () => {
  it('opens one dialog, warns once, and hands over when the first unmounts', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const first = render(<DialogHost />);
    const second = render(<DialogHost />);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0][0])).toMatch(/another DialogHost is already mounted/);

    let settled: boolean | undefined;
    act(() => { void confirmDialog({ title: 'Delete payments?', confirmLabel: 'Delete service', tone: 'danger' }).then((ok) => { settled = ok; }); });
    expect(screen.getAllByRole('dialog')).toHaveLength(1);

    first.unmount();
    await act(async () => {});
    expect(screen.getAllByRole('dialog')).toHaveLength(1);
    expect(settled).toBeUndefined();

    second.unmount();
    await act(async () => {});
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(settled).toBe(false);
  });

  it('one host alone does not warn', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    render(<DialogHost />);
    expect(warn).not.toHaveBeenCalled();
  });
});
