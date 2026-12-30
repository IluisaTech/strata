// @vitest-environment jsdom
/**
 * The kit menu's keyboard contract, for every MenuButton and ActionMenu. Open
 * with Enter puts focus on the first enabled item; the arrows wrap, Home/End
 * jump; Escape and a pick return focus to the trigger.
 */
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom/vitest';
import { afterEach, expect, it, vi } from 'vitest';
import { useEffect, useState } from 'react';
import { MenuButton, MenuItem, Popover } from './Popover';
import { ActionMenu, ActionMenuButton } from './ActionMenu';

afterEach(cleanup);

const menu = (onSelect = vi.fn()) => render(
  <MenuButton label="Actions">{close => <>
    <MenuItem disabled onSelect={onSelect}>Archive</MenuItem>
    <MenuItem onSelect={() => { onSelect('rename'); close(); }}>Rename</MenuItem>
    <MenuItem onSelect={() => { onSelect('copy'); close(); }}>Copy</MenuItem>
    <MenuItem tone="danger" onSelect={() => { onSelect('delete'); close(); }}>Delete</MenuItem>
  </>}</MenuButton>,
);

it('opens with Enter onto the first enabled item, reaches the last by keyboard, and Escape returns to the trigger', async () => {
  menu();
  const trigger = screen.getByRole('button', { name: 'Actions' });
  trigger.focus();
  await userEvent.keyboard('{Enter}');
  await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('menuitem', { name: 'Rename' })));
  await userEvent.keyboard('{ArrowDown}{ArrowDown}');
  expect(document.activeElement).toBe(screen.getByRole('menuitem', { name: 'Delete' }));
  await userEvent.keyboard('{ArrowDown}');
  expect(document.activeElement).toBe(screen.getByRole('menuitem', { name: 'Rename' }));
  await userEvent.keyboard('{ArrowUp}');
  expect(document.activeElement).toBe(screen.getByRole('menuitem', { name: 'Delete' }));
  await userEvent.keyboard('{Home}');
  expect(document.activeElement).toBe(screen.getByRole('menuitem', { name: 'Rename' }));
  await userEvent.keyboard('{End}');
  expect(document.activeElement).toBe(screen.getByRole('menuitem', { name: 'Delete' }));
  await userEvent.keyboard('{Escape}');
  expect(screen.queryByRole('menu')).toBeNull();
  expect(document.activeElement).toBe(trigger);
});

it('a pick by keyboard runs the item and returns focus to the trigger', async () => {
  const onSelect = vi.fn();
  menu(onSelect);
  const trigger = screen.getByRole('button', { name: 'Actions' });
  trigger.focus();
  await userEvent.keyboard('{Enter}');
  await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('menuitem', { name: 'Rename' })));
  await userEvent.keyboard('{ArrowDown}{Enter}');
  expect(onSelect).toHaveBeenCalledWith('copy');
  expect(document.activeElement).toBe(trigger);
});

it('an ActionMenu waits for its portalled rows and focuses the first', async () => {
  render(<ActionMenu label="More actions for brief.pdf">
    <ActionMenuButton onClick={() => {}}>Ask about file</ActionMenuButton>
    <ActionMenuButton onClick={() => {}}>Download</ActionMenuButton>
  </ActionMenu>);
  fireEvent.click(screen.getByRole('button', { name: 'More actions for brief.pdf' }));
  await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('menuitem', { name: 'Ask about file' })));
  await userEvent.keyboard('{End}');
  expect(document.activeElement).toBe(screen.getByRole('menuitem', { name: 'Download' }));
});

it('a hand-built menu popover (haspopup="menu", its own groups) gets the same keys across groups', async () => {
  render(<Popover label="Account" haspopup="menu">{() => <>
    <div role="menu" aria-label="Your account"><MenuItem onSelect={() => {}}>Profile</MenuItem><MenuItem onSelect={() => {}}>Security</MenuItem></div>
    <div role="menu" aria-label="Session"><MenuItem onSelect={() => {}}>Sign out</MenuItem></div>
  </>}</Popover>);
  const trigger = screen.getByRole('button', { name: 'Account' });
  trigger.focus();
  await userEvent.keyboard('{Enter}');
  await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('menuitem', { name: 'Profile' })));
  await userEvent.keyboard('{End}');
  expect(document.activeElement).toBe(screen.getByRole('menuitem', { name: 'Sign out' }));
  await userEvent.keyboard('{ArrowDown}');
  expect(document.activeElement).toBe(screen.getByRole('menuitem', { name: 'Profile' }));
  await userEvent.keyboard('{Escape}');
  expect(document.activeElement).toBe(trigger);
});

it('a radio/checkbox item counts, and an item enabled later is picked up', async () => {
  const { rerender } = render(<MenuButton label="View">{() => <>
    <button type="button" role="menuitemradio" aria-checked="true" disabled>List</button>
  </>}</MenuButton>);
  fireEvent.click(screen.getByRole('button', { name: 'View' }));
  expect(document.activeElement).not.toBe(screen.getByRole('menuitemradio', { name: 'List' }));
  rerender(<MenuButton label="View">{() => <>
    <button type="button" role="menuitemradio" aria-checked="true">List</button>
  </>}</MenuButton>);
  await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('menuitemradio', { name: 'List' })));
});

// A row that cannot be chosen, with its reason, is in the arrow order (aria-disabled, read with
// the reason) and never activates; a plain [disabled] row stays out; focus still opens on the first enabled row.
it('reaches a row that cannot be chosen by the arrows, reads its reason, and never activates it', async () => {
  const onSelect = vi.fn();
  render(
    <MenuButton label="Actions">{() => <>
      <MenuItem onSelect={() => onSelect('rename')}>Rename</MenuItem>
      <MenuItem disabled reason="Scaling is paused while a rollout runs." onSelect={() => onSelect('scale')}>Scale</MenuItem>
      <MenuItem disabled onSelect={() => onSelect('archive')}>Archive</MenuItem>
      <MenuItem onSelect={() => onSelect('copy')}>Copy</MenuItem>
    </>}</MenuButton>,
  );
  screen.getByRole('button', { name: 'Actions' }).focus();
  await userEvent.keyboard('{Enter}');
  const rename = screen.getByRole('menuitem', { name: 'Rename' });
  await waitFor(() => expect(document.activeElement).toBe(rename));
  await userEvent.keyboard('{ArrowDown}');
  const scale = screen.getByRole('menuitem', { name: /Scale/ });
  expect(document.activeElement).toBe(scale);
  expect(scale.getAttribute('aria-disabled')).toBe('true');
  expect(document.getElementById(scale.getAttribute('aria-describedby')!)?.textContent).toBe('Scaling is paused while a rollout runs.');
  await userEvent.keyboard('{Enter}');
  fireEvent.click(scale);
  expect(onSelect).not.toHaveBeenCalled();
  // The plain disabled row is passed over.
  await userEvent.keyboard('{ArrowDown}');
  expect(document.activeElement).toBe(screen.getByRole('menuitem', { name: 'Copy' }));
  await userEvent.keyboard('{ArrowUp}');
  expect(document.activeElement).toBe(scale);
});

it('a shortcut is shown at the row end and announced as aria-keyshortcuts, not in the name', async () => {
  render(<MenuButton label="Account">{() => <MenuItem shortcut="C" onSelect={() => {}}>Help &amp; feedback</MenuItem>}</MenuButton>);
  fireEvent.click(screen.getByRole('button', { name: 'Account' }));
  const row = await screen.findByRole('menuitem', { name: 'Help & feedback' });
  expect(row.getAttribute('aria-keyshortcuts')).toBe('C');
  expect(row.querySelector('kbd')?.textContent).toBe('C');
});

// The reason is read once, as the description; the name is the label alone.
it('an unavailable row is named by its label and described by its reason, each once', async () => {
  render(
    <MenuButton label="Actions">{() => <>
      <MenuItem onSelect={() => {}}>Rename</MenuItem>
      <MenuItem disabled reason="Scaling is paused while a rollout runs." onSelect={() => {}}>Scale</MenuItem>
    </>}</MenuButton>,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Actions' }));
  const scale = await screen.findByRole('menuitem', { name: 'Scale' });
  expect(scale).toHaveAccessibleName('Scale');
  expect(scale).toHaveAccessibleDescription('Scaling is paused while a rollout runs.');
});

// A menu with no row that can be chosen still takes focus, on its first row, and the arrows work.
it('a menu whose only row is unavailable focuses it on open', async () => {
  render(
    <MenuButton label="Saved queries">{() => <MenuItem disabled reason="Save a query to reuse it here." onSelect={() => {}}>None saved yet</MenuItem>}</MenuButton>,
  );
  screen.getByRole('button', { name: 'Saved queries' }).focus();
  await userEvent.keyboard('{Enter}');
  const row = screen.getByRole('menuitem', { name: 'None saved yet' });
  await waitFor(() => expect(document.activeElement).toBe(row));
  await userEvent.keyboard('{ArrowDown}');
  expect(document.activeElement).toBe(row);
});

it('an enabled row that replaces a provisional unavailable one takes focus', async () => {
  const Late = () => {
    const [ready, setReady] = useState(false);
    useEffect(() => { const t = setTimeout(() => setReady(true), 20); return () => clearTimeout(t); }, []);
    return ready
      ? <><MenuItem onSelect={() => {}}>Weekly spend</MenuItem><MenuItem onSelect={() => {}}>Top users</MenuItem></>
      : <MenuItem disabled reason="Reading saved queries." onSelect={() => {}}>Reading…</MenuItem>;
  };
  render(<MenuButton label="Saved queries">{() => <Late />}</MenuButton>);
  screen.getByRole('button', { name: 'Saved queries' }).focus();
  await userEvent.keyboard('{Enter}');
  await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('menuitem', { name: 'Weekly spend' })));
});

// WAI-ARIA menu button: Tab from any row, not only the last, leaves the menu and closes it.
// The Tab is not cancelled: focus is on the trigger when the browser's own Tab runs, so it moves on to
// the element after the trigger (jsdom has no default Tab action; tools/menu-proof.mjs proves the move in Chromium).
it('Tab from a middle row closes the menu, focus on the trigger, and the Tab is not cancelled', async () => {
  menu();
  const trigger = screen.getByRole('button', { name: 'Actions' });
  trigger.focus();
  await userEvent.keyboard('{Enter}');
  await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('menuitem', { name: 'Rename' })));
  await userEvent.keyboard('{ArrowDown}');
  expect(document.activeElement).toBe(screen.getByRole('menuitem', { name: 'Copy' }));
  const notCancelled = fireEvent.keyDown(document.activeElement!, { key: 'Tab' });
  expect(notCancelled).toBe(true);
  expect(screen.queryByRole('menu')).toBeNull();
  expect(document.activeElement).toBe(trigger);
});

// The provisional row hands focus on to an enabled row that arrives beside it (the row stays).
it('an enabled row arriving beside a provisional unavailable row takes focus', async () => {
  const Late = () => {
    const [ready, setReady] = useState(false);
    useEffect(() => { const t = setTimeout(() => setReady(true), 20); return () => clearTimeout(t); }, []);
    return <>
      <MenuItem disabled reason="Refreshing saved queries." onSelect={() => {}}>Refreshing…</MenuItem>
      {ready && <MenuItem onSelect={() => {}}>Weekly spend</MenuItem>}
    </>;
  };
  render(<MenuButton label="Saved queries">{() => <Late />}</MenuButton>);
  screen.getByRole('button', { name: 'Saved queries' }).focus();
  await userEvent.keyboard('{Enter}');
  await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('menuitem', { name: 'Refreshing…' })));
  await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('menuitem', { name: 'Weekly spend' })));
});

// Once focus leaves an all-unavailable menu, the watch settles and never pulls focus back.
it('focus that leaves an all-unavailable menu is not pulled back', async () => {
  const Late = () => {
    const [n, setN] = useState(0);
    useEffect(() => { const t = setTimeout(() => setN(1), 30); return () => clearTimeout(t); }, []);
    return <MenuItem disabled reason={n ? 'Still nothing saved.' : 'Save a query to reuse it here.'} onSelect={() => {}}>None saved yet</MenuItem>;
  };
  render(<><MenuButton label="Saved queries">{() => <Late />}</MenuButton><input aria-label="Elsewhere" /></>);
  screen.getByRole('button', { name: 'Saved queries' }).focus();
  await userEvent.keyboard('{Enter}');
  await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('menuitem', { name: 'None saved yet' })));
  const elsewhere = screen.getByRole('textbox', { name: 'Elsewhere' });
  elsewhere.focus();
  // Focus that leaves closes the menu (as an outside press does), so the late row never
  // re-renders into it, and focus is not pulled back.
  await waitFor(() => expect(screen.queryByRole('menuitem', { name: 'None saved yet' })).toBeNull());
  expect(document.activeElement).toBe(elsewhere);
});
