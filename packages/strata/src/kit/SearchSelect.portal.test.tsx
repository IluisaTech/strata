// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { SearchSelect } from './SearchSelect';

afterEach(cleanup);

it('draws its open list on body, so a scrolling or clipping parent cannot cut it', () => {
  render(
    <div style={{ overflow: 'hidden' }}>
      <SearchSelect ariaLabel="Region" value="" onChange={() => {}} options={[{ value: 'a', label: 'Alpha' }]} />
    </div>,
  );
  fireEvent.click(screen.getByRole('button', { name: /Region/ }));
  expect(screen.getByRole('listbox').closest('[data-popover-layer]')?.parentElement).toBe(document.body);
});
