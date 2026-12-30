// @vitest-environment jsdom
/**
 * A disabled button that says why, and the one focus frame on text controls.
 */
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Button, FormActions, Input } from './index';

afterEach(cleanup);

describe('Button disabledReason', () => {
  it('stays focusable, swallows the press and shows the reason on screen beside it', async () => {
    const onClick = vi.fn();
    const onSubmit = vi.fn((e: { preventDefault(): void }) => e.preventDefault());
    render(
      <form onSubmit={onSubmit}>
        <Button type="submit" variant="primary" disabled disabledReason="Name the environment first" onClick={onClick}>
          Create environment
        </Button>
      </form>,
    );
    const button = screen.getByRole('button', { name: 'Create environment' });
    expect(button.hasAttribute('disabled')).toBe(false);
    expect(button.getAttribute('aria-disabled')).toBe('true');
    expect(button.className).toContain('s-button-primary'); // its [aria-disabled="true"] look is the recipe's (strata.css)
    expect(button.className).not.toMatch(/(^|\s)disabled:/);
    await userEvent.tab();
    expect(document.activeElement).toBe(button);
    // Visible on screen, not only in a tooltip.
    const reason = document.querySelector('[data-button-reason]')!;
    expect(reason.textContent).toBe('Name the environment first');
    expect(button.getAttribute('aria-describedby')).toBe(reason.id);
    expect(screen.queryByRole('tooltip')).toBeNull();
    await userEvent.click(button);
    expect(onClick).not.toHaveBeenCalled();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('is an ordinary disabled button without a reason', () => {
    render(<Button disabled>Save</Button>);
    expect((screen.getByRole('button', { name: 'Save' }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.queryByRole('tooltip')).toBeNull();
  });

  // A busy button is not natively disabled any more. Native `disabled` drops
  // keyboard focus to the page mid-save; busy keeps focus (`aria-disabled`) and ignores the press, as GOV.UK's
  // prevent-double-click and Primer's loading buttons do. Native `disabled` stays for a simply unavailable action.
  it('while busy keeps focus and ignores a press: aria-disabled and a click guard, not native disabled, and no reason tooltip', async () => {
    const onClick = vi.fn();
    const onSubmit = vi.fn((e: { preventDefault: () => void }) => e.preventDefault());
    render(<form onSubmit={onSubmit}><Button type="submit" disabled busy disabledReason="x" onClick={onClick}>Saving</Button></form>);
    const saving = screen.getByRole('button', { name: 'Saving' }) as HTMLButtonElement;
    expect(saving.disabled).toBe(false);
    expect(saving.getAttribute('aria-disabled')).toBe('true');
    expect(saving.getAttribute('aria-busy')).toBe('true');
    saving.focus();
    expect(document.activeElement).toBe(saving);
    await userEvent.click(saving);
    expect(onClick).not.toHaveBeenCalled();
    expect(onSubmit).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(saving);
    expect(screen.queryByRole('tooltip')).toBeNull();
  });

  it('acts normally once enabled', async () => {
    const onClick = vi.fn();
    render(<Button disabledReason="Name it first" onClick={onClick}>Create</Button>);
    await userEvent.click(screen.getByRole('button', { name: 'Create' }));
    expect(onClick).toHaveBeenCalledOnce();
  });

  it('pairs with a FormActions note that is visible without pointing', () => {
    render(<FormActions note="Name the environment first" primary={<Button variant="primary" disabled disabledReason="Name the environment first">Create</Button>} />);
    expect(screen.getByText('Name the environment first').textContent).toBe('Name the environment first');
  });
});

describe('one focus frame', () => {
  it('a text control draws focus on its own edge', () => {
    render(<Input aria-label="Name" />);
    expect(screen.getByRole('textbox', { name: 'Name' }).className).toContain('control-focus');
  });
});
