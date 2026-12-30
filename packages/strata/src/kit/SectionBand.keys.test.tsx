// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { SectionBand } from './SectionBand';

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

const items = [
  { id: 'overview', label: 'Overview' },
  { id: 'button', label: 'Button', group: 'Actions' },
  { id: 'menu', label: 'Menu', group: 'Actions' },
];

function band(onSectionChange = vi.fn()) {
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
  render(
    <SectionBand title="Docs" navLabel="Pages" basePath="#" items={items} active="button" onSectionChange={onSectionChange}>
      <p>Page</p>
    </SectionBand>,
  );
  return screen.getByRole('navigation', { name: 'Docs sections' });
}

it('moves focus through the rows with the arrow keys, wrapping, and Home/End', () => {
  const nav = band();
  const [overview, button, menu] = ['Overview', 'Button', 'Menu'].map((n) => screen.getByRole('link', { name: n }));
  button.focus();
  fireEvent.keyDown(button, { key: 'ArrowDown' });
  expect(document.activeElement).toBe(menu);
  fireEvent.keyDown(menu, { key: 'ArrowDown' });
  expect(document.activeElement).toBe(overview);
  fireEvent.keyDown(overview, { key: 'ArrowUp' });
  expect(document.activeElement).toBe(menu);
  fireEvent.keyDown(menu, { key: 'Home' });
  expect(document.activeElement).toBe(overview);
  fireEvent.keyDown(overview, { key: 'End' });
  expect(document.activeElement).toBe(menu);
  expect(nav.contains(document.activeElement)).toBe(true);
});

it('leaves other keys and modified arrows alone, and Enter still navigates through onSectionChange', () => {
  const go = vi.fn();
  band(go);
  const button = screen.getByRole('link', { name: 'Button' });
  button.focus();
  fireEvent.keyDown(button, { key: 'ArrowDown', metaKey: true });
  expect(document.activeElement).toBe(button);
  fireEvent.keyDown(button, { key: 'a' });
  expect(document.activeElement).toBe(button);
  fireEvent.click(button);
  expect(go).toHaveBeenCalledWith('button');
});

it('draws its heading, unless navLabel is empty (the app bar already names the app)', () => {
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
  const { container, rerender } = render(<SectionBand title="Docs" navLabel="Pages" basePath="#" items={items} active="button" onSectionChange={vi.fn()}><p>Page</p></SectionBand>);
  expect([...container.querySelectorAll('div')].some((d) => d.textContent === 'Pages' && d.children.length === 0)).toBe(true);
  rerender(<SectionBand title="Docs" navLabel="" basePath="#" items={items} active="button" onSectionChange={vi.fn()}><p>Page</p></SectionBand>);
  expect([...container.querySelectorAll('div')].some((d) => d.textContent === 'Pages' && d.children.length === 0)).toBe(false);
  expect(screen.getByRole('navigation', { name: 'Docs sections' })).toBeTruthy();
});
