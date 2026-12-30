// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { ReadoutSplit } from './ReadoutSplit';
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });
it('keeps default readouts unwrapped and independent scrolling opt-in only', () => {
  const { container } = render(<ReadoutSplit open title="Version" readout={<p>Details</p>}><p>Versions</p></ReadoutSplit>);
  expect(container.querySelector('[data-readout-scroll]')).toBeNull();
  expect(screen.getByText('Details')).toBeDefined();
});
it('resets a new selection and removes desktop bounds and focus stop on phone', () => {
  let desktop = true;
  vi.stubGlobal('matchMedia', () => ({ get matches() { return desktop; } }));
  const view = (selection: string) => <ReadoutSplit open scrollReadout selection={selection} title={selection} onClose={() => {}} readout={<p>Details</p>}><p>Versions</p></ReadoutSplit>;
  const { rerender } = render(view('1.4.0'));
  const body = screen.getByRole('region', { name: 'Selected details' });
  expect(body.tabIndex).toBe(0);
  expect(parseFloat(body.style.maxHeight)).toBeGreaterThan(0);
  expect(body.contains(screen.getByRole('button', { name: 'Close the readout' }))).toBe(false);
  body.scrollTop = 400;
  rerender(view('1.3.0'));
  const nextBody = screen.getByRole('region', { name: 'Selected details' });
  expect(nextBody).not.toBe(body);
  expect(nextBody.scrollTop).toBe(0);
  desktop = false;
  act(() => window.dispatchEvent(new Event('resize')));
  expect(nextBody.style.maxHeight).toBe('');
  expect(nextBody.hasAttribute('tabindex')).toBe(false);
});
