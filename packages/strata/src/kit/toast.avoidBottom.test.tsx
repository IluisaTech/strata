// @vitest-environment jsdom
/**
 * Only an element in the lower half, across the stack's side, lifts it; a tall
 * side sheet does not.
 */
import { act, cleanup, render } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { ToastRegion, pushToast } from './index';
import { toastBottomPlacement } from './Toast';
import { __resetToastsForTests } from './testing';

afterEach(() => { cleanup(); __resetToastsForTests(); document.querySelectorAll('[data-toast-avoid-bottom]').forEach((n) => n.remove()); });

const vh = () => window.innerHeight;
function fixture(top: number, height: number, left = 0, right = window.innerWidth) {
  const el = document.createElement('div');
  el.setAttribute('data-toast-avoid-bottom', '');
  el.getBoundingClientRect = () => ({ top, bottom: top + height, left, right, width: right - left, height, x: left, y: top, toJSON: () => ({}) });
  document.body.appendChild(el);
  return el;
}
const region = (c: HTMLElement) => c.querySelector<HTMLElement>('.toast-region')!;

describe('ToastRegion avoids marked bottom UI', () => {
  it('lifts a bottom-end stack above a composer across its side', () => {
    fixture(vh() - 96, 96);
    const { container } = render(<ToastRegion />);
    act(() => { pushToast({ kind: 'success', message: 'Unpinned' }); });
    expect(region(container).style.getPropertyValue('--toast-bottom')).toBe('104px');
  });
  it('takes the highest of several, and ignores hidden, upper-half, tall and off-side ones', () => {
    const span = { left: 600, right: 960 };
    fixture(vh() - 60, 60);
    fixture(vh() - 140, 50, 500, 900);
    const hidden = fixture(vh() - 400, 300); hidden.setAttribute('hidden', '');
    fixture(100, 50);
    fixture(0, vh(), 700, 1024);
    fixture(vh() - 300, 200, 0, 300);
    expect(toastBottomPlacement(span)).toBe(148);
  });
  it('leaves the CSS default when nothing is marked, and never lifts past 60% of the screen', () => {
    expect(toastBottomPlacement({ left: 0, right: 1024 })).toBeNull();
    fixture(Math.round(vh() * 0.5), Math.round(vh() * 0.49));
    expect(toastBottomPlacement({ left: 0, right: 1024 })).toBeLessThanOrEqual(Math.round(vh() * 0.6));
  });
  it('a top stack does not take the bottom lift', () => {
    fixture(vh() - 96, 96);
    const { container } = render(<ToastRegion placement="top-end" />);
    act(() => { pushToast({ kind: 'success', message: 'Saved' }); });
    expect(region(container).style.getPropertyValue('--toast-bottom')).toBe('');
  });
  it('the stylesheet places a bottom stack from --toast-bottom', () => {
    const css = readFileSync(join(__dirname, 'Toast.css'), 'utf8');
    expect(css).toMatch(/bottom:\s*var\(--toast-bottom,\s*var\(--page-gutter/);
  });
});
