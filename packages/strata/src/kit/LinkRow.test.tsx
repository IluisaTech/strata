// @vitest-environment jsdom
/**
 * LinkRow (STRATA_GAPS L1-2, L3-7): one target for the icon, title and facts; a plain click with `onOpen` opens
 * in place while a modified click follows `href`; remove is a sibling of the target, never inside it.
 */
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LinkRow } from './LinkRow';
import { axeCheck } from './testing';

afterEach(cleanup);

describe('LinkRow', () => {
  it('draws the parts in order and drops empty facts', async () => {
    const { container } = render(
      <ul><li><LinkRow href="/app/kanban?task=42" icon={<svg data-testid="icon" />} title="Ship the importer" meta={['Task', '', null, 'Due Fri']}
        status={{ state: 'running', label: 'In progress' }} onRemove={() => {}} /></li></ul>,
    );
    const link = screen.getByRole('link', { name: 'Ship the importer Task · Due Fri' });
    expect(link.getAttribute('href')).toBe('/app/kanban?task=42');
    expect(link.contains(screen.getByTestId('icon'))).toBe(true);
    expect(container.textContent).toContain('In progress');
    expect(await axeCheck(container)).toEqual([]);
  });

  it('opens in place on a plain click and keeps the address for a new tab', async () => {
    const user = userEvent.setup();
    const onOpen = vi.fn();
    render(<LinkRow href="/app/kanban?task=7" onOpen={onOpen} title="Write the brief" />);
    const link = screen.getByRole('link', { name: 'Write the brief' });
    const followed = vi.fn((e: MouseEvent) => e.defaultPrevented);
    // Read after React's handler (at the root) has run.
    const listen = (e: MouseEvent) => { if (e.target instanceof Node && link.contains(e.target)) followed(e); };
    document.addEventListener('click', listen);
    await user.click(link);
    expect(onOpen).toHaveBeenCalledTimes(1);
    expect(followed.mock.results[0].value).toBe(true);
    await user.keyboard('{Control>}');
    await user.click(link);
    await user.keyboard('{/Control}');
    expect(onOpen).toHaveBeenCalledTimes(1);
    expect(followed.mock.results[1].value).toBe(false);
    document.removeEventListener('click', listen);
  });

  it('is a button with only onOpen, and text with neither', async () => {
    const user = userEvent.setup();
    const onOpen = vi.fn();
    const { rerender } = render(<LinkRow onOpen={onOpen} title="Sub-task" />);
    await user.click(screen.getByRole('button', { name: 'Sub-task' }));
    expect(onOpen).toHaveBeenCalled();
    rerender(<LinkRow title="Gone" muted />);
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.queryByRole('link')).toBeNull();
    expect(screen.getByText('Gone')).toBeTruthy();
  });

  it('removes without opening, from its own button', async () => {
    const user = userEvent.setup();
    const onOpen = vi.fn();
    const onRemove = vi.fn();
    render(<LinkRow onOpen={onOpen} onRemove={onRemove} title="Blocker" />);
    const remove = screen.getByRole('button', { name: 'Remove Blocker' });
    expect(screen.getByRole('button', { name: 'Blocker' }).contains(remove)).toBe(false);
    await user.tab();
    await user.tab();
    expect(document.activeElement).toBe(remove);
    await user.keyboard('{Enter}');
    expect(onRemove).toHaveBeenCalledTimes(1);
    expect(onOpen).not.toHaveBeenCalled();
  });
});
