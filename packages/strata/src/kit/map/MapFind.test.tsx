// @vitest-environment jsdom
/**
 * The map's search: the combobox contract (field, listbox, active descendant), its Escape ladder, the clear
 * button, the "/" shortcut, and its searching and empty lines.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { isFindShortcut, MapFind, type MapFindOption } from './MapFind';

const all: MapFindOption[] = [
  { value: 'a', label: 'BAW12', sublabel: 'Flights, in view' },
  { value: 'b', label: 'BAW120', sublabel: 'Flights, elsewhere · London to Paris' },
  { value: 'c', label: 'DLH4', sublabel: 'Flights, in view' },
];

function Harness({ onPick = () => {}, onLeave, loading, note }: { onPick?: (v: string) => void; onLeave?: () => void; loading?: boolean; note?: string }) {
  const [q, setQ] = useState('');
  const options = q ? all.filter((o) => o.label.toLowerCase().includes(q.toLowerCase())) : [];
  return <MapFind label="Find in Flights" query={q} onQuery={setQ} onPick={onPick} options={options} loading={loading} note={note} onLeave={onLeave} />;
}

afterEach(cleanup);

describe('MapFind', () => {
  it('is a search landmark holding a combobox; results open on typing, never before', async () => {
    render(<Harness />);
    expect(screen.getByRole('search', { name: 'Find in Flights' })).toBeTruthy();
    const field = screen.getByRole('combobox', { name: 'Find in Flights' });
    expect(field.getAttribute('placeholder')).toBe('Search');
    expect(field.getAttribute('aria-expanded')).toBe('false');
    await userEvent.click(field);
    expect(field.getAttribute('aria-expanded')).toBe('false');
    await userEvent.keyboard('baw');
    expect(field.getAttribute('aria-expanded')).toBe('true');
    const list = screen.getByRole('listbox', { name: 'Find in Flights: results' });
    expect(field.getAttribute('aria-controls')).toBe(list.id);
    expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['BAW12Flights, in view', 'BAW120Flights, elsewhere · London to Paris']);
    expect(screen.getByRole('status').textContent).toBe('2 results.');
  });

  it('moves the active result with the arrows (focus stays in the field) and picks it with Enter', async () => {
    const onPick = vi.fn();
    render(<Harness onPick={onPick} />);
    const field = screen.getByRole('combobox');
    await userEvent.click(field);
    await userEvent.keyboard('baw');
    const [first, second] = screen.getAllByRole('option');
    expect(field.getAttribute('aria-activedescendant')).toBe(first.id);
    expect(first.getAttribute('aria-selected')).toBe('true');
    await userEvent.keyboard('{ArrowDown}');
    expect(field.getAttribute('aria-activedescendant')).toBe(second.id);
    expect(second.getAttribute('aria-selected')).toBe('true');
    await userEvent.keyboard('{ArrowDown}');
    expect(field.getAttribute('aria-activedescendant')).toBe(second.id);
    expect(document.activeElement).toBe(field);
    await userEvent.keyboard('{Enter}');
    expect(onPick).toHaveBeenCalledWith('b');
    // Picked: the text clears and the list closes (the card under it shows the result).
    expect((field as HTMLInputElement).value).toBe('');
    expect(field.getAttribute('aria-expanded')).toBe('false');
  });

  it('Escape closes the list, then clears the text, then goes back to the map', async () => {
    const onLeave = vi.fn();
    render(<Harness onLeave={onLeave} />);
    const field = screen.getByRole('combobox') as HTMLInputElement;
    await userEvent.click(field);
    await userEvent.keyboard('dlh');
    await userEvent.keyboard('{Escape}');
    expect(field.getAttribute('aria-expanded')).toBe('false');
    expect(field.value).toBe('dlh');
    await userEvent.keyboard('{ArrowDown}');
    expect(field.getAttribute('aria-expanded')).toBe('true');
    await userEvent.keyboard('{Escape}{Escape}');
    expect(field.value).toBe('');
    expect(onLeave).not.toHaveBeenCalled();
    await userEvent.keyboard('{Escape}');
    expect(onLeave).toHaveBeenCalledTimes(1);
  });

  it('a pointer pick and the clear button', async () => {
    const onPick = vi.fn();
    render(<Harness onPick={onPick} />);
    const field = screen.getByRole('combobox') as HTMLInputElement;
    await userEvent.click(field);
    await userEvent.keyboard('dl');
    await userEvent.click(screen.getByRole('button', { name: 'Clear search' }));
    expect(field.value).toBe('');
    expect(document.activeElement).toBe(field);
    await userEvent.keyboard('dl');
    await userEvent.click(screen.getByRole('option', { name: /DLH4/ }));
    expect(onPick).toHaveBeenCalledWith('c');
  });

  it('says it is searching while there are no results yet, and shows the note under them', async () => {
    const { rerender } = render(<MapFind label="Find in Flights" query="zz" onQuery={() => {}} onPick={() => {}} options={[]} loading />);
    act(() => screen.getByRole('combobox').focus());
    expect(document.querySelector('[data-geomap-find="state"]')?.textContent).toBe('Searching…');
    expect(screen.getByRole('status').textContent).toBe('Searching…');
    rerender(<MapFind label="Find in Flights" query="zz" onQuery={() => {}} onPick={() => {}} options={[]} note="Searching what's loaded" />);
    expect(screen.getByText('No matches.')).toBeTruthy();
    expect(screen.getByText("Searching what's loaded")).toBeTruthy();
    expect(screen.getByRole('status').textContent).toBe("No matches. Searching what's loaded.");
  });

  it('the search button (small maps) opens and focuses the field', async () => {
    render(<Harness />);
    const field = screen.getByRole('combobox');
    await userEvent.click(screen.getByRole('button', { name: 'Find in Flights' }));
    await waitFor(() => expect(document.activeElement).toBe(field));
    expect(screen.getByRole('search').hasAttribute('data-geomap-find-open')).toBe(true);
  });
});

describe('isFindShortcut', () => {
  it('takes "/" on the map, not while typing in a field or with a modifier', () => {
    const canvas = document.createElement('canvas');
    const input = document.createElement('input');
    const editable = document.createElement('div');
    editable.setAttribute('contenteditable', 'true');
    expect(isFindShortcut({ key: '/' }, canvas)).toBe(true);
    expect(isFindShortcut({ key: '/' }, input)).toBe(false);
    expect(isFindShortcut({ key: '/' }, editable)).toBe(false);
    expect(isFindShortcut({ key: '/', metaKey: true }, canvas)).toBe(false);
    expect(isFindShortcut({ key: 'f' }, canvas)).toBe(false);
  });
});
