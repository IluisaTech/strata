// @vitest-environment jsdom
/**
 * Focus marks that must stay visible and inside their box: a menu row's
 * keyboard focus is its fill (no ring past the panel's rounded edge), and a
 * table is a tab stop only while it scrolls, with a ring its frame draws.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Checkbox, DataTable, Radio, SegmentedControl, Switch, ToggleChips } from './index';
import { Menu } from './Menu';
import { MenuItem, MenuSeparator } from './Popover';
import { resolvedValue, tailwindFor } from './testutil/tailwindCascade';

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

const css = readFileSync(resolve(__dirname, '../../css/strata.css'), 'utf8');

describe('a keyboard-focused menu row', () => {
  it('draws no outline: its rounded fill, inset in a padded panel, is the mark', async () => {
    render(
      <Menu label="Actions">
        <MenuItem onSelect={() => {}}>Restart</MenuItem>
        <MenuSeparator />
        <MenuItem tone="danger" onSelect={() => {}}>Delete</MenuItem>
        <MenuItem disabled reason="Only an owner can archive." onSelect={() => {}}>Archive</MenuItem>
      </Menu>,
    );
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: /Actions/ })); });
    const menu = screen.getByRole('menu');
    expect(menu.className.split(/\s+/)).toContain('p-1');
    const rows = screen.getAllByRole('menuitem');
    expect(rows).toHaveLength(3);
    const rules = await tailwindFor(document.body.innerHTML);
    for (const row of rows) {
      row.focus();
      expect(row.className.split(/\s+/)).toContain('s-corner-control');
      // `focus:outline-none` beats the base `:where(button):focus-visible` ring (0,1,0) on specificity.
      expect(resolvedValue(rules, row, 'outline', 1280)).toBe('2px solid transparent');
    }
  });

  it('keeps an outline in forced colours, inside the row', () => {
    const block = /@media \(forced-colors: active\) \{\s*\[data-popover-layer\] \[role\^="menuitem"\]:focus-visible \{([^}]*)\}/.exec(css);
    expect(block?.[1]).toMatch(/outline: 2px solid Highlight;\s*outline-offset: -2px;/);
  });
});

type Row = { id: string };
const ROWS: Row[] = [{ id: 'payments' }, { id: 'search' }];
const COLS = [{ key: 'id', header: 'Service', flex: true, render: (r: Row) => r.id }];

describe('a table scroller', () => {
  it('is not a tab stop when nothing overflows', () => {
    render(<DataTable caption="Services" columns={COLS} rows={ROWS} rowKey={(r) => r.id} />);
    const region = screen.getByRole('region', { name: 'Services' });
    expect(region.hasAttribute('tabindex')).toBe(false);
  });

  it('is a tab stop while it scrolls sideways or down, and drops it when it fits again', () => {
    const wide = vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockReturnValue(900);
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(390);
    render(<DataTable caption="Services" columns={COLS} rows={ROWS} rowKey={(r) => r.id} />);
    const region = screen.getByRole('region', { name: 'Services' });
    expect(region.getAttribute('tabindex')).toBe('0');
    wide.mockReturnValue(390);
    const tall = vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockReturnValue(800);
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(300);
    act(() => { window.dispatchEvent(new Event('resize')); });
    expect(region.getAttribute('tabindex')).toBe('0');
    tall.mockReturnValue(300);
    act(() => { window.dispatchEvent(new Event('resize')); });
    expect(region.hasAttribute('tabindex')).toBe(false);
  });

  it('draws its ring inside the clipping frame', () => {
    expect(css).toContain('.table-scroll:focus-visible { outline: 2px solid var(--accent); outline-offset: -2px; }');
    expect(css).toContain('.dt:has(> .table-scroll:focus-visible) { outline: 2px solid var(--accent); outline-offset: -2px; }');
  });
});

describe('a two-line name cell', () => {
  it('keeps 6 px above and below the pair, so the row is 48 px; one line stays 36 px', async () => {
    const { NameCell } = await import('./index');
    render(<DataTable caption="Services" columns={[{ key: 'n', header: 'Service', flex: true, render: (r: { id: string; sub?: string }) => <NameCell name={r.id} sub={r.sub} /> }]} rows={[{ id: 'payments', sub: 'svc-1' }, { id: 'search' }]} rowKey={(r) => r.id} />);
    const two = document.querySelector('[data-name-cell="two-line"]') as HTMLElement;
    const rules = await tailwindFor(document.body.innerHTML);
    expect(resolvedValue(rules, two, 'padding-top', 1280)).toBe('0.375rem');
    expect(resolvedValue(rules, two, 'padding-bottom', 1280)).toBe('0.375rem');
    expect(document.querySelectorAll('[data-name-cell="two-line"]')).toHaveLength(1);
  });
});

describe('a focused, filled control keeps a visible mark', () => {
  // `panel` is `--bg-surface` in the preset.
  it('a checked Checkbox: its ring stands off the fill by a panel-coloured gap', async () => {
    render(<Checkbox label="Sleep after 30 minutes idle" checked onChange={() => {}} />);
    const box = screen.getByRole('checkbox');
    const cls = box.className.split(/\s+/);
    expect(cls).toEqual(expect.arrayContaining(['focus-visible:ring-2', 'focus-visible:ring-offset-2', 'focus-visible:ring-offset-panel']));
    const rules = await tailwindFor(document.body.innerHTML);
    box.focus();
    // The offset layer is a 2 px panel-coloured shadow under the 4 px (2 + 2) accent ring.
    expect(resolvedValue(rules, box, 'box-shadow', 1280)).toMatch(/^var\(--tw-ring-offset-shadow\), var\(--tw-ring-shadow\)/);
    expect(resolvedValue(rules, box, '--tw-ring-offset-shadow', 1280)).toMatch(/0 0 0 var\(--tw-ring-offset-width\) var\(--tw-ring-offset-color\)/);
    expect(resolvedValue(rules, box, '--tw-ring-offset-width', 1280)).toBe('2px');
    expect(resolvedValue(rules, box, '--tw-ring-offset-color', 1280)).toMatch(/var\(--bg-surface\)/);
  });

  it('Radio, Switch, SegmentedControl and ToggleChips take the base outline, 2 px off their edge', () => {
    render(
      <>
        <Radio name="plan" label="Pro" checked onChange={() => {}} />
        <Switch label="Autoscale" checked onChange={() => {}} />
        <SegmentedControl label="Range" value="7d" onChange={() => {}} segments={[{ value: '7d', label: '7 days' }, { value: '30d', label: '30 days' }]} />
        <ToggleChips label="Regions" value={['eu']} onChange={() => {}} options={[{ value: 'eu', label: 'Europe' }, { value: 'us', label: 'Americas' }]} />
      </>,
    );
    const filled = [
      screen.getByRole('radio', { name: 'Pro' }),
      screen.getByRole('switch'),
      screen.getByRole('radio', { name: /7 days/ }),
      screen.getByRole('button', { name: /Europe/ }),
    ];
    for (const el of filled) {
      // No local `outline-none`: the base rule's offset outline is the mark, clear of the fill.
      expect(el.className).not.toMatch(/(^|\s)(focus|focus-visible):outline-none(\s|$)/);
      expect(el.matches('button, input')).toBe(true);
    }
    expect(css).toMatch(/:where\(button, a, input, select, textarea, summary, \[tabindex\]\):focus-visible \{\s*outline: 2px solid var\(--accent\);\s*outline-offset: 2px;/);
  });
});

describe('a row link', () => {
  it('keeps 4 px between its ring and the name, without moving the name', () => {
    render(<DataTable caption="Services" rows={[{ id: 'a', name: 'payments' }]} rowKey={(r) => r.id} rowHref={(r) => `#/s/${r.id}`} onRowClick={() => {}}
      columns={[{ key: 'name', header: 'Name', flex: true, render: (r: { name: string }) => r.name }]} />);
    const link = screen.getByRole('link', { name: 'payments' });
    expect(link.className.split(/\s+/)).toEqual(expect.arrayContaining(['row-link', 'px-1', '-mx-1', 'focus-visible:ring-2']));
  });
});
