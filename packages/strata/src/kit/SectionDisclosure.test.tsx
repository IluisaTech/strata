// @vitest-environment jsdom
import { useEffect } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { SectionDisclosure } from './SectionDisclosure';

afterEach(cleanup);

it('does not mount optional readers until requested, and exposes the expanded state', () => {
  const read = vi.fn();
  function Reader() { useEffect(read, []); return <p>Capacity measurements</p>; }
  render(<SectionDisclosure title="Capacity details"><Reader /></SectionDisclosure>);
  const toggle = screen.getByRole('button', { name: 'Capacity details' });
  expect(toggle.getAttribute('aria-expanded')).toBe('false');
  expect(read).not.toHaveBeenCalled();
  fireEvent.click(toggle);
  expect(toggle.getAttribute('aria-expanded')).toBe('true');
  expect(read).toHaveBeenCalledTimes(1);
  expect(screen.getByText('Capacity measurements')).toBeTruthy();
  fireEvent.click(toggle);
  expect(screen.queryByText('Capacity measurements')).toBeNull();
});

it('can follow a routed open state without owning that route', () => {
  const onOpenChange = vi.fn();
  const { rerender } = render(<SectionDisclosure title="Network" open onOpenChange={onOpenChange}>Settings</SectionDisclosure>);
  fireEvent.click(screen.getByRole('button', { name: 'Network' }));
  expect(onOpenChange).toHaveBeenCalledWith(false);
  rerender(<SectionDisclosure title="Network" open={false} onOpenChange={onOpenChange}>Settings</SectionDisclosure>);
  expect(screen.queryByText('Settings')).toBeNull();
});
