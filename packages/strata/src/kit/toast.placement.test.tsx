// @vitest-environment jsdom
/**
 * ToastRegion placement: six logical places, `top-right`/`bottom-right` as aliases. A top
 * placement starts below the page heading's row and any data-toast-avoid row, on the heading's side edge.
 */
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { KIT_DEFAULTS, KitProvider, ToastRegion, pushToast } from './index';
import type { KitConfig } from './KitProvider';
import { __resetToastsForTests } from './testing';

afterEach(() => { cleanup(); __resetToastsForTests(); });

function box(attr: string, bottom: number, height = 40, right = 800) {
  const row = document.createElement('div');
  row.setAttribute(attr, '');
  row.getBoundingClientRect = () => ({ bottom, top: bottom - height, left: 0, right, width: right, height, x: 0, y: bottom - height, toJSON: () => ({}) });
  document.body.appendChild(row);
  return row;
}
const heading = (bottom: number, right = 800) => box('data-page-heading', bottom, 40, right);

const region = (c: HTMLElement) => c.querySelector<HTMLElement>('.toast-region')!;

describe('ToastRegion placement', () => {
  it('top-right sets --toast-top to the bottom of the page heading row plus a gap', () => {
    const row = heading(132);
    const { container } = render(<ToastRegion placement="top-right" />);
    act(() => { pushToast({ kind: 'success', message: 'Saved' }); });
    expect(region(container).style.getPropertyValue('--toast-top')).toBe('140px');
    row.remove();
  });

  it('top-right lines its right edge up with the heading row (the page gutter)', () => {
    const row = heading(132, window.innerWidth - 32);
    const { container } = render(<ToastRegion placement="top-right" />);
    act(() => { pushToast({ kind: 'success', message: 'Saved' }); });
    expect(region(container).style.getPropertyValue('--toast-inset')).toBe('32px');
    row.remove();
  });

  it('top-right moves below a data-toast-avoid row it would cover', () => {
    const row = heading(132);
    const filters = box('data-toast-avoid', 180, 36);
    const { container } = render(<ToastRegion placement="top-right" />);
    act(() => { pushToast({ kind: 'success', message: 'Saved' }); });
    expect(region(container).style.getPropertyValue('--toast-top')).toBe('188px');
    row.remove(); filters.remove();
  });

  it('top-right ignores an avoid row that is hidden or out of its band, and never goes below 40% of the screen', () => {
    const row = heading(132);
    const far = box('data-toast-avoid', 700, 36);
    const hidden = box('data-toast-avoid', 180, 36); hidden.setAttribute('hidden', '');
    const { container } = render(<ToastRegion placement="top-right" />);
    act(() => { pushToast({ kind: 'success', message: 'Saved' }); });
    expect(region(container).style.getPropertyValue('--toast-top')).toBe('140px');
    far.remove(); hidden.remove(); row.remove();
    const low = heading(window.innerHeight);
    const { container: c2 } = render(<ToastRegion placement="top-right" />);
    act(() => { pushToast({ kind: 'success', message: 'Again' }); });
    expect(region(c2).style.getPropertyValue('--toast-top')).toBe(`${Math.round(window.innerHeight * 0.4)}px`);
    low.remove();
  });

  it('top-right with no heading on the page leaves the CSS default (under the app bar)', () => {
    const { container } = render(<ToastRegion placement="top-right" />);
    act(() => { pushToast({ kind: 'success', message: 'Saved' }); });
    expect(region(container).style.getPropertyValue('--toast-top')).toBe('');
  });

  it('bottom-end (the default) never measures', () => {
    const row = heading(132);
    const { container } = render(<ToastRegion />);
    act(() => { pushToast({ kind: 'success', message: 'Saved' }); });
    expect(region(container).className).toContain('toast-region-bottom-end');
    expect(region(container).style.getPropertyValue('--toast-top')).toBe('');
    row.remove();
  });

  it('the stylesheet keeps the stack below the app bar whatever the measure says', async () => {
    const { readFileSync } = await import('node:fs');
    const { join } = await import('node:path');
    expect(readFileSync(join(__dirname, 'Toast.css'), 'utf8')).toContain('top: max(var(--toast-top, 0px), calc(var(--header-height) + .5rem));');
  });

  it('top-right clears an avoid row by the stack\'s measured height, not a fixed band', () => {
    const row = heading(132);
    // A first table row 70 px under the heading: clear of a 48 px band, not of a 90 px toast.
    const first = box('data-toast-avoid', 250, 36);
    const real = HTMLElement.prototype.getBoundingClientRect;
    HTMLElement.prototype.getBoundingClientRect = function (this: HTMLElement) {
      if (this.classList.contains('toast-region')) return { top: 0, bottom: 90, left: 0, right: 360, width: 360, height: 90, x: 0, y: 0, toJSON: () => ({}) };
      return real.call(this);
    };
    try {
      const { container } = render(<ToastRegion placement="top-right" />);
      act(() => { pushToast({ kind: 'success', message: 'Saved', detail: 'A second line of detail' }); });
      expect(region(container).style.getPropertyValue('--toast-top')).toBe('258px');
    } finally {
      HTMLElement.prototype.getBoundingClientRect = real;
      row.remove(); first.remove();
    }
  });

  it('top-right keeps checking the avoid rows after each push, so rows that follow each other are all cleared', () => {
    const row = heading(132);
    // Listed out of order on purpose: the header row sits under the filters.
    const header = box('data-toast-avoid', 230, 36);
    const filters = box('data-toast-avoid', 180, 36);
    const { container } = render(<ToastRegion placement="top-right" />);
    act(() => { pushToast({ kind: 'success', message: 'Saved' }); });
    expect(region(container).style.getPropertyValue('--toast-top')).toBe('238px');
    row.remove(); header.remove(); filters.remove();
  });

  it('a bottom placement sits on the page gutter; a side placement is logical, so a right-to-left page mirrors it', async () => {
    const { readFileSync } = await import('node:fs');
    const { join } = await import('node:path');
    const css = readFileSync(join(__dirname, 'Toast.css'), 'utf8');
    expect(css).toContain('bottom: var(--toast-bottom, var(--page-gutter, 1rem));');
    expect(css).toContain('inset-inline: auto var(--toast-inset, var(--page-gutter, 1rem));');
    expect(css).toContain('inset-inline: var(--toast-inset, var(--page-gutter, 1rem)) auto;');
    // No physical side in the stack's placement rules: `left`/`right` would not flip.
    const rules = css.slice(0, css.indexOf('.strata-toasts {'));
    expect(rules).not.toMatch(/(^|[\s;{])(left|right):/m);
  });

  it('takes any of the six placements, folds the old names into the new, and reads the app default', () => {
    for (const p of ['top-start', 'top-center', 'top-end', 'bottom-start', 'bottom-center', 'bottom-end'] as const) {
      const { container, unmount } = render(<ToastRegion placement={p} />);
      expect(region(container).className).toContain(`toast-region-${p}`);
      unmount();
    }
    const old = render(<ToastRegion placement="top-right" />);
    expect(region(old.container).className).toContain('toast-region-top-end');
    old.unmount();
    const config: KitConfig = { ...KIT_DEFAULTS, toastPlacement: 'top-center' } as KitConfig;
    const app = render(<KitProvider value={config}><ToastRegion /></KitProvider>);
    expect(region(app.container).className).toContain('toast-region-top-center');
    app.unmount();
    // The prop beats the app default.
    const own = render(<KitProvider value={config}><ToastRegion placement="bottom-start" /></KitProvider>);
    expect(region(own.container).className).toContain('toast-region-bottom-start');
  });

  it('plant: an unknown placement falls back to bottom-end, never to a class the sheet does not have', () => {
    const { container } = render(<ToastRegion placement={'middle' as never} />);
    expect(region(container).className).toContain('toast-region-bottom-end');
  });

  it('a top-start stack lines its start edge up with the heading, mirrored in a right-to-left page', () => {
    const row = heading(132, 900);
    row.getBoundingClientRect = () => ({ bottom: 132, top: 92, left: 48, right: 900, width: 852, height: 40, x: 48, y: 92, toJSON: () => ({}) });
    const { container, unmount } = render(<ToastRegion placement="top-start" />);
    act(() => { pushToast({ kind: 'success', message: 'Saved' }); });
    expect(region(container).style.getPropertyValue('--toast-inset')).toBe('48px');
    unmount();
    row.setAttribute('dir', 'rtl');
    row.style.direction = 'rtl';
    const rtl = render(<ToastRegion placement="top-start" />);
    act(() => { pushToast({ kind: 'success', message: 'Again' }); });
    expect(rtl.container.querySelector<HTMLElement>('.toast-region')!.style.getPropertyValue('--toast-inset')).toBe(`${window.innerWidth - 900}px`);
    row.remove();
  });

  it('a centred top stack takes no side inset', () => {
    const row = heading(132);
    const { container } = render(<ToastRegion placement="top-center" />);
    act(() => { pushToast({ kind: 'success', message: 'Saved' }); });
    expect(region(container).style.getPropertyValue('--toast-top')).toBe('140px');
    expect(region(container).style.getPropertyValue('--toast-inset')).toBe('');
    row.remove();
  });
  it('the region stays fixed to the screen: the stack rules never make it relative', async () => {
    const { readFileSync } = await import('node:fs');
    const { join } = await import('node:path');
    const sheet = (css: string) => { const st = document.createElement('style'); st.textContent = css.replace(/@media[^{]*\{[\s\S]*?\n\}\n/g, ''); document.head.appendChild(st); return st; };
    const css = readFileSync(join(__dirname, 'Toast.css'), 'utf8');
    let st = sheet(css);
    const { container } = render(<ToastRegion />);
    act(() => { pushToast({ kind: 'success', message: 'Saved' }); });
    expect(getComputedStyle(region(container)).position).toBe('fixed');
    st.remove();
    // The toast's own `relative` utility comes after the stack's sheet (a later layer), so the stack places each
    // toast inline; otherwise the stack drops into the page flow, the front toast above the tucked ones.
    st = sheet(`${css}\n.relative { position: relative; }`);
    const toast = region(container).querySelector<HTMLElement>('[data-toast-id]')!;
    expect(toast.classList.contains('relative')).toBe(true);
    expect(getComputedStyle(toast).position).toBe('absolute');
    st.remove();
    // Plant: without the inline position, the utility wins.
    st = sheet(`${css}\n.relative { position: relative; }`);
    toast.style.removeProperty('position');
    expect(getComputedStyle(toast).position).toBe('relative');
    st.remove();
    // Plant: the stack rule without its `:not(.toast-region)` turns the region into a relative box in the page flow.
    st = sheet(css.replace('.strata-toasts:not(.toast-region) {', '.strata-toasts {'));
    expect(getComputedStyle(region(container)).position).toBe('relative');
    st.remove();
  });
});
