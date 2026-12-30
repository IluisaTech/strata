// @vitest-environment jsdom
/**
 * `ResourceCard` (a destination with one anatomy) and `Tooltip`
 * (keyboard-reachable, Escape dismisses).
 */
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Button, ResourceCard, StatusTag, Tooltip } from './index';

afterEach(cleanup);

describe('ResourceCard', () => {
  it('is one link with a title, a where line, a status, at most four facts and footer meta', async () => {
    const onOpen = vi.fn();
    render(
      <ResourceCard title="prod" href="/app/missions/environment/env-prod" onOpen={onOpen}
        where="Shared · us-east" status={<StatusTag state="healthy" />}
        facts={[1, 2, 3, 4, 5].map((n) => ({ label: `Fact ${n}`, value: String(n) }))}
        meta="reported just now" />,
    );
    const link = screen.getByRole('link', { name: /prod/ });
    expect(link.getAttribute('href')).toBe('/app/missions/environment/env-prod');
    expect(screen.getByRole('heading', { level: 2, name: 'prod' })).toBeTruthy();
    expect(screen.getByText('Shared · us-east')).toBeTruthy();
    expect(screen.getByText('Healthy')).toBeTruthy();
    expect(screen.queryByText('Fact 5')).toBeNull();
    expect(screen.getAllByRole('term')).toHaveLength(4);
    expect(screen.getByText('reported just now')).toBeTruthy();
    await userEvent.setup().click(link);
    expect(onOpen).toHaveBeenCalled();
  });

  it('leaves a modified click to the browser', () => {
    const onOpen = vi.fn();
    render(<ResourceCard title="prod" href="/x" onOpen={onOpen} />);
    const link = screen.getByRole('link');
    // jsdom cannot navigate; stop the browser's half after the card has answered.
    window.addEventListener('click', (e) => e.preventDefault(), { once: true });
    link.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, metaKey: true }));
    expect(onOpen).not.toHaveBeenCalled();
  });
});

describe('Tooltip', () => {
  it('appears on keyboard focus, describes its control, and Escape dismisses it', async () => {
    render(<Tooltip content="Copies the address"><Button>Copy link</Button></Tooltip>);
    const user = userEvent.setup();
    await user.tab();
    const tip = screen.getByRole('tooltip');
    expect(tip.textContent).toBe('Copies the address');
    expect(screen.getByRole('button', { name: 'Copy link' }).getAttribute('aria-describedby')).toBe(tip.id);
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('tooltip')).toBeNull();
  });

  it('appears on hover and leaves with the pointer', async () => {
    render(<Tooltip content="More"><Button>Go</Button></Tooltip>);
    const user = userEvent.setup();
    await user.hover(screen.getByRole('button'));
    expect(screen.getByRole('tooltip')).toBeTruthy();
    await user.unhover(screen.getByRole('button'));
    expect(screen.queryByRole('tooltip')).toBeNull();
  });
});
