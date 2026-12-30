// @vitest-environment jsdom
/**
 *  - `Tabs collapse`: below `md` a long tab row is one `Select`.
 *  - `Select compact`: a 28 px control for a row of small actions (a Kanban
 *    card's status menu).
 */
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Select, Tabs } from './index';

afterEach(cleanup);

describe('Tabs collapse', () => {
  const tabs = [
    { value: 'code', label: 'Code' },
    { value: 'pulls', label: 'Pull requests', count: 2 },
    { value: 'actions', label: 'Actions' },
  ];

  it('renders a select, named like the tab list, that changes the tab', () => {
    const onChange = vi.fn();
    render(<Tabs label="Repository sections" value="code" onChange={onChange} tabs={tabs} collapse />);
    // Named like the tab list, then the shown tab (the label-in-name rule a select-only combobox follows).
    const select = screen.getByRole('combobox', { name: 'Repository sections Code' });
    fireEvent.click(select);
    expect(screen.getByRole('option', { name: 'Pull requests · 2' })).toBeTruthy();
    fireEvent.click(screen.getByRole('option', { name: 'Actions' }));
    expect(onChange).toHaveBeenCalledWith('actions');
    // The tab list is still there for `md` and up, hidden below it by CSS.
    expect(screen.getByRole('tablist', { name: 'Repository sections' })).toBeTruthy();
  });

  it('draws no select without the prop', () => {
    render(<Tabs label="Sections" value="code" onChange={() => undefined} tabs={tabs} />);
    expect(screen.queryByRole('combobox')).toBeNull();
  });
});

describe('Select compact', () => {
  it('is the 28 px control', () => {
    render(<Select aria-label="Status" compact><option>Backlog</option></Select>);
    expect(screen.getByRole('combobox', { name: /^Status\b/ }).className).toContain('h-7');
  });
});
