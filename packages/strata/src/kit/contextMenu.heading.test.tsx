// @vitest-environment jsdom
/**
 * `ContextMenu`'s `heading`: a line over the rows, on screen, that is not a row (no focus, not read twice);
 * the menu keeps its own name, or takes the heading's without one.
 */
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { ContextMenu } from './Menu';

afterEach(cleanup);
const items = [{ label: 'BAW12', onSelect: () => {} }, { label: 'DLH4', onSelect: () => {} }];

it('draws the heading over the rows; it is not a row and the menu keeps its name', () => {
  render(<ContextMenu at={{ x: 20, y: 20 }} items={items} onClose={() => {}} aria-label="2 here: BAW12, DLH4" heading="2 here" />);
  const h = document.querySelector('[data-context-menu-heading]')!;
  expect(h.textContent).toBe('2 here');
  expect(h.getAttribute('aria-hidden')).toBe('true');
  expect(screen.getByRole('menu', { name: '2 here: BAW12, DLH4' })).toBeTruthy();
  expect(screen.getAllByRole('menuitem').map((m) => m.textContent)).toEqual(['BAW12', 'DLH4']);
});

it('without aria-label, the heading names the menu', () => {
  render(<ContextMenu at={{ x: 20, y: 20 }} items={items} onClose={() => {}} heading="2 here" />);
  expect(screen.getByRole('menu', { name: '2 here' })).toBeTruthy();
});

it('without heading, nothing is drawn over the rows', () => {
  render(<ContextMenu at={{ x: 20, y: 20 }} items={items} onClose={() => {}} aria-label="Options" />);
  expect(document.querySelector('[data-context-menu-heading]')).toBeNull();
});
