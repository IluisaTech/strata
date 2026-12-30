// @vitest-environment jsdom
/** Copy inside the command block's corner (`copy="corner"`) and wrapping at spaces only (`wrap="words"`). */
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CommandBlock } from './CommandBlock';

afterEach(cleanup);

function stubClipboard() {
  const writeText = vi.fn().mockResolvedValue(undefined);
  Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
  return writeText;
}

describe('CommandBlock copy="corner"', () => {
  it.each([['wrapped', true], ['one scrolling line', false], ['wrapped at words', 'words']] as const)('%s: one Copy glyph inside the dark pane, named, and it copies', async (_n, wrap) => {
    const writeText = stubClipboard();
    const { container } = render(<CommandBlock label="Clone it" command="git clone https://git.example.com/acme/app.git" copy="corner" copyWhat="the clone command" wrap={wrap} />);
    const pane = container.querySelector('[data-command-console]') as HTMLElement;
    expect(pane.className).toMatch(/\bbg-console\b/);
    // The text never runs under the button.
    expect(pane.className).toContain('pr-10');
    const button = within(pane).getByRole('button', { name: 'Copy the clone command' });
    expect(button.className).toContain('text-console-dim');
    expect(button.className).toContain('hover:bg-console-fg/10');
    expect(button.className).toContain('focus-visible:outline-console-fg');
    // Only one Copy, and no row below for it.
    expect(screen.getAllByRole('button')).toHaveLength(1);
    expect(container.querySelector('[data-command-block] > div.flex')).toBeNull();
    await act(async () => { fireEvent.click(button); });
    expect(writeText).toHaveBeenCalledWith('git clone https://git.example.com/acme/app.git');
    expect(screen.getByRole('status').textContent).toBe('Copied');
    expect(within(pane).getByRole('button', { name: 'Copied' })).toBeTruthy();
  });

  it('names the button from copyLabel and the default copyWhat', () => {
    render(<CommandBlock command="acme login" copy="corner" />);
    expect(screen.getByRole('button', { name: 'Copy the command' })).toBeTruthy();
    cleanup();
    render(<CommandBlock command="acme login" copy="corner" copyLabel="Copy" copyWhat="the sign-in command" />);
    expect(screen.getByRole('button', { name: 'Copy the sign-in command' })).toBeTruthy();
  });

  it('keeps download and note on the row below, without a second Copy', () => {
    render(<CommandBlock command="helm install x" copy="corner" download={{ label: 'Download join file', href: '#', filename: 'join.yaml' }} note="Works once." />);
    expect(screen.getAllByRole('button', { name: /Copy/ })).toHaveLength(1);
    expect(screen.getByRole('link', { name: /Download join file/ })).toBeTruthy();
    expect(screen.getByText('Works once.')).toBeTruthy();
  });

  it('leaves a DNS record as it was', () => {
    render(<CommandBlock record={{ type: 'CNAME', name: 'shop', value: 's-7f3a.edge' }} copy="corner" />);
    expect(screen.getByRole('button', { name: 'Copy the name' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Copy the value' })).toBeTruthy();
    expect(document.querySelector('[data-command-copy]')).toBeNull();
  });
});

describe('CommandBlock wrap="words"', () => {
  it('wraps at spaces only, so a long token scrolls instead of breaking', () => {
    const { container } = render(<CommandBlock command="acme deploy --url https://very-long.example.com/a/b/c" wrap="words" />);
    const pre = container.querySelector('pre')!;
    expect(pre.className).toContain('whitespace-pre-wrap');
    expect(pre.className).toContain('overflow-x-auto');
    expect(pre.className).not.toContain('overflow-wrap:anywhere');
    expect(pre.getAttribute('data-wrap')).toBe('words');
  });
});

describe('CommandBlock defaults', () => {
  it('puts Copy in the corner, named by what it copies', () => {
    const { rerender } = render(<CommandBlock command="helm install x" />);
    expect(screen.getByRole('button', { name: 'Copy the command' }).getAttribute('data-command-copy')).toBe('corner');
    rerender(<CommandBlock command="x" copyLabel="Copy script" />);
    expect(screen.getByRole('button', { name: 'Copy script' })).toBeTruthy();
    rerender(<CommandBlock command="x" copyLabel="Copy" copyWhat="the address" />);
    expect(screen.getByRole('button', { name: 'Copy the address' })).toBeTruthy();
  });
  it('copy={true}: wraps anywhere and puts a labelled Copy on the row below the pane', () => {
    const { container } = render(<CommandBlock label="Run this" command="helm install x" copy />);
    const pre = container.querySelector('pre')!;
    expect(pre.hasAttribute('data-command-console')).toBe(true);
    expect(pre.className).toContain('[overflow-wrap:anywhere]');
    expect(pre.hasAttribute('data-wrap')).toBe(false);
    const copy = screen.getByRole('button', { name: 'Copy command: the command' });
    expect(pre.contains(copy)).toBe(false);
    expect(copy.textContent).toContain('Copy command');
    expect(document.querySelector('[data-command-copy]')).toBeNull();
  });
});
