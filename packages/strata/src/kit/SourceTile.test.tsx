// @vitest-environment jsdom
/**
 * SourceTile: one source in the Add data picker; every state says what a pick
 * does next.
 */
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Mail, UploadCloud } from 'lucide-react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SourceTile, SourceTileGrid, type SourceTileState } from './SourceTile';
import { axeCheck } from './testing';

afterEach(cleanup);

const STATES: [SourceTileState, string][] = [
  ['ready', ''], ['connected', 'Connected'], ['connect', 'Connect'], ['sign-in', 'Sign in'], ['ask-admin', 'Ask your admin'],
  ['set-up', 'Set up for your org'], ['coming-soon', 'Coming soon'], ['checking', 'Checking…'], ['error', 'Could not check. Try again'],
];

describe('SourceTile', () => {
  it('draws every state in a named group, axe-clean', async () => {
    const { container } = render(
      <SourceTileGrid label="From where?">
        {STATES.map(([s]) => <SourceTile key={s} name={`Source ${s}`} icon={<Mail />} state={s} onSelect={() => {}} />)}
      </SourceTileGrid>,
    );
    const group = screen.getByRole('group', { name: 'From where?' });
    expect(within(group).getAllByRole('button')).toHaveLength(STATES.length);
    for (const [s, words] of STATES) {
      const tile = screen.getByRole('button', { name: new RegExp(`^Source ${s}( |$)`) });
      expect(tile.getAttribute('data-state')).toBe(s);
      if (words) expect(tile.textContent).toContain(words);
    }
    expect(await axeCheck(container)).toEqual([]);
  });

  it('picks on click and Enter; a status label replaces the state words', async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    render(<SourceTile name="Outlook mail" state="connected" statusLabel="Connected as dana@example.com" meta="2 mailboxes" onSelect={onSelect} />);
    const tile = screen.getByRole('button', { name: /Outlook mail/ });
    expect(tile.textContent).toContain('Connected as dana@example.com');
    expect(tile.textContent).toContain('2 mailboxes');
    await user.click(tile);
    tile.focus();
    await user.keyboard('{Enter}');
    expect(onSelect).toHaveBeenCalledTimes(2);
  });

  it('coming soon and checking stay focusable, say why, and do nothing', async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    render(<>
      <SourceTile name="Google Drive" state="coming-soon" onSelect={onSelect} />
      <SourceTile name="Gmail" state="checking" reason="Checking your access" onSelect={onSelect} />
    </>);
    const soon = screen.getByRole('button', { name: /Google Drive/ });
    expect(soon.getAttribute('aria-disabled')).toBe('true');
    expect(soon).toHaveProperty('disabled', false);
    expect(document.getElementById(soon.getAttribute('aria-describedby')!)?.textContent).toBe('Not available yet');
    const checking = screen.getByRole('button', { name: /Gmail/ });
    expect(checking.getAttribute('aria-busy')).toBe('true');
    expect(document.getElementById(checking.getAttribute('aria-describedby')!)?.textContent).toBe('Checking your access');
    await user.click(soon);
    await user.click(checking);
    expect(onSelect).not.toHaveBeenCalled();
  });

  it('marks the picked tile with aria-pressed only when asked', () => {
    render(<>
      <SourceTile name="Upload files" icon={<UploadCloud />} selected onSelect={() => {}} />
      <SourceTile name="Outlook mail" selected={false} onSelect={() => {}} />
      <SourceTile name="Plain" onSelect={() => {}} />
    </>);
    expect(screen.getByRole('button', { name: /Upload files/, pressed: true })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Outlook mail/, pressed: false })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Plain/ }).hasAttribute('aria-pressed')).toBe(false);
  });
});
