// @vitest-environment jsdom
/**
 * Shortcut hints drawn as keys. A Tooltip's `shortcut` and a menu row's
 * `shortcut` draw a `Kbd` for the viewer's platform, give the control
 * `aria-keyshortcuts`, and keep the key out of the control's name and out of the
 * tip's text as a description.
 */
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Kbd, MenuButton, MenuItem, Tooltip, parseKeys } from './index';

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

const onMac = () => vi.spyOn(window.navigator, 'platform', 'get').mockReturnValue('MacIntel');

/** The check: a control is named, and described, by exactly its words: none of the shortcut, in symbols or in words. */
function saysOnly(el: Element, name: string, description = '') {
  expect(el).toHaveAccessibleName(name);
  expect(el).toHaveAccessibleDescription(description);
}

describe('Tooltip shortcut', () => {
  it('draws the label, then the keys, and names the control by its label alone', () => {
    render(<Tooltip content="Bold" shortcut="Mod-b"><button type="button" aria-label="Bold">B</button></Tooltip>);
    const button = screen.getByRole('button', { name: 'Bold' });
    fireEvent.mouseEnter(button.parentElement!);
    const tip = screen.getByRole('tooltip');
    expect(tip.querySelector('.strata-kbd')?.getAttribute('aria-hidden')).toBe('true');
    expect(tip.textContent).toBe('BoldCtrl+B');
    expect(button.getAttribute('aria-keyshortcuts')).toBe('Control+B');
    saysOnly(button, 'Bold', 'Bold');
  });

  it('on a Mac the keys are symbols and the shortcut is Meta', () => {
    onMac();
    render(<Tooltip content="Bold" shortcut="mod+b"><button type="button" aria-label="Bold">B</button></Tooltip>);
    const button = screen.getByRole('button', { name: 'Bold' });
    fireEvent.focus(button);
    expect(screen.getByRole('tooltip').textContent).toBe('Bold⌘B');
    expect(button.getAttribute('aria-keyshortcuts')).toBe('Meta+B');
  });

  it("keeps the child's own aria-keyshortcuts", () => {
    render(<Tooltip content="Open link" shortcut="Alt-Enter" describe={false}><button type="button" aria-keyshortcuts="Alt+Enter">Open</button></Tooltip>);
    expect(screen.getByRole('button', { name: 'Open' }).getAttribute('aria-keyshortcuts')).toBe('Alt+Enter');
  });

  it('plant: a shortcut baked into the tip text leaks into the description, and a spoken Kbd into the name', () => {
    const { unmount } = render(<Tooltip content="Bold (Ctrl+B)"><button type="button" aria-label="Bold">B</button></Tooltip>);
    fireEvent.mouseEnter(screen.getByRole('button').parentElement!);
    expect(() => saysOnly(screen.getByRole('button'), 'Bold', 'Bold')).toThrow();
    expect(screen.getByRole('button')).toHaveAccessibleDescription('Bold (Ctrl+B)');
    unmount();
    render(<button type="button">Bold <Kbd keys="mod+b" platform="other" /></button>);
    expect(() => saysOnly(screen.getByRole('button'), 'Bold')).toThrow();
    expect(screen.getByRole('button')).toHaveAccessibleName('Bold Control B');
  });
});

describe('menu rows', () => {
  it('draw the shortcut with Kbd, for the platform, outside the name', () => {
    render(<MenuButton label="Edit">{() => <MenuItem shortcut="Mod-Shift-x" onSelect={() => {}}>Strikethrough</MenuItem>}</MenuButton>);
    fireEvent.click(screen.getByRole('button', { name: 'Edit' }));
    const row = screen.getByRole('menuitem', { name: 'Strikethrough' });
    const kbd = row.querySelector('.strata-kbd');
    expect(kbd?.getAttribute('aria-hidden')).toBe('true');
    expect(kbd?.textContent).toBe('Ctrl+Shift+X');
    expect(row.getAttribute('aria-keyshortcuts')).toBe('Control+Shift+X');
    saysOnly(row, 'Strikethrough');
  });

  it('on a Mac, symbols', () => {
    onMac();
    render(<MenuButton label="Edit">{() => <MenuItem shortcut="mod+shift+x" onSelect={() => {}}>Strikethrough</MenuItem>}</MenuButton>);
    fireEvent.click(screen.getByRole('button', { name: 'Edit' }));
    const row = screen.getByRole('menuitem', { name: 'Strikethrough' });
    expect(row.querySelector('.strata-kbd')?.textContent).toBe('⌘⇧X');
    expect(row.getAttribute('aria-keyshortcuts')).toBe('Meta+Shift+X');
  });
});

describe('one key format', () => {
  it("reads Kbd's form, the editor's, and drawn symbols the same", () => {
    expect(parseKeys('mod+shift+x')).toEqual([['mod', 'shift', 'x']]);
    expect(parseKeys('Mod-Shift-x')).toEqual([['mod', 'shift', 'x']]);
    expect(parseKeys('Mod-Alt-.')).toEqual([['mod', 'alt', '.']]);
    expect(parseKeys('Mod--')).toEqual([['mod', '-']]);
    expect(parseKeys('⌘⇧P')).toEqual([['cmd', 'shift', 'p']]);
    expect(parseKeys('g a')).toEqual([['g'], ['a']]);
    // Not a modifier before the dash: a key with a dash in it stays one key.
    expect(parseKeys('-')).toEqual([['-']]);
    expect(parseKeys('page-up')).toEqual([['page-up']]);
  });
});
