// @vitest-environment jsdom
/**
 * CollapsiblePane: docked by default (a test DOM has no width, so nothing
 * folds), a named region with a hide control, and the keyboard contract on
 * the folded form. Folding by width is in `fold.test.tsx` and the rail.
 */
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { CollapsiblePane, PaneSheet } from './CollapsiblePane';
import { doc, keyboard } from './CollapsiblePane.docs';
import { axeCheck } from './testing';

afterEach(() => { cleanup(); window.localStorage.clear(); });

describe('CollapsiblePane', () => {
  it('docks the pane as a named region beside the content', async () => {
    const { container } = render(<CollapsiblePane label="Details" pane={<p>Run 4812</p>}><p>Log</p></CollapsiblePane>);
    expect(screen.getByRole('region', { name: 'Details' }).textContent).toContain('Run 4812');
    expect(screen.getByRole('button', { name: 'Hide Details' }).getAttribute('aria-expanded')).toBe('true');
    expect(await axeCheck(container)).toEqual([]);
  });
  it('starts hidden with defaultOpen={false}, and a button shows it', async () => {
    const user = userEvent.setup();
    render(<CollapsiblePane label="Details" defaultOpen={false} pane={<p>Run 4812</p>}><p>Log</p></CollapsiblePane>);
    expect(screen.queryByRole('region')).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Details' }));
    expect(screen.getByRole('region', { name: 'Details' })).toBeTruthy();
  });
  it('persistKey: a hidden pane stays hidden on the next mount (navigation, a new visit)', async () => {
    const user = userEvent.setup();
    const pane = () => <CollapsiblePane label="Details" persistKey="runs.details" pane={<p>Run 4812</p>}><p>Log</p></CollapsiblePane>;
    const first = render(pane());
    await user.click(screen.getByRole('button', { name: 'Hide Details' }));
    first.unmount();
    render(pane());
    expect(screen.queryByRole('region')).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Details' }));
    cleanup();
    render(pane());
    expect(screen.getByRole('region', { name: 'Details' })).toBeTruthy();
  });
  it('without persistKey the state is per mount, and nothing is stored', async () => {
    const user = userEvent.setup();
    const first = render(<CollapsiblePane label="Details" pane={<p>Run 4812</p>}><p>Log</p></CollapsiblePane>);
    await user.click(screen.getByRole('button', { name: 'Hide Details' }));
    first.unmount();
    render(<CollapsiblePane label="Details" pane={<p>Run 4812</p>}><p>Log</p></CollapsiblePane>);
    expect(screen.getByRole('region', { name: 'Details' })).toBeTruthy();
    expect(window.localStorage.length).toBe(0);
  });
  it('planted: a stored value that is not a boolean is ignored, the default shows', () => {
    window.localStorage.setItem('strata.runs.details', JSON.stringify({ v: 1, d: 'closed' }));
    render(<CollapsiblePane label="Details" persistKey="runs.details" pane={<p>Run 4812</p>}><p>Log</p></CollapsiblePane>);
    expect(screen.getByRole('region', { name: 'Details' })).toBeTruthy();
    cleanup();
    // The same key with a boolean is read: the check above is not passing on a missed key.
    window.localStorage.setItem('strata.runs.details', JSON.stringify({ v: 1, d: false }));
    render(<CollapsiblePane label="Details" persistKey="runs.details" pane={<p>Run 4812</p>}><p>Log</p></CollapsiblePane>);
    expect(screen.queryByRole('region')).toBeNull();
  });
});

describe('keyboard contract (CollapsiblePane.docs keyboard)', () => {
  it('walks every key in the map on the folded form', async () => {
    const user = userEvent.setup();
    render(<><PaneSheet label="Details"><button type="button">Copy id</button></PaneSheet><p>Log</p></>);
    const trigger = screen.getByRole('button', { name: 'Details' });
    for (const { keys } of keyboard) {
      if (keys === 'tab') {
        await user.tab();
        expect(document.activeElement).toBe(trigger);
      } else if (keys === 'enter') {
        await user.keyboard('{Enter}');
        expect(screen.getByRole('dialog', { name: 'Details' })).toBeTruthy();
      } else if (keys === 'esc') {
        await user.keyboard('{Escape}');
        expect(screen.queryByRole('dialog')).toBeNull();
        expect(document.activeElement).toBe(trigger);
      } else {
        throw new Error(`unwalked key ${keys}`);
      }
    }
  });
});

describe('planted regressions', () => {
  /** The check: the docked pane is a named region, so it is a landmark a screen reader can jump to. */
  const named = () => !!screen.queryByRole('region', { name: 'Details' });
  it('a pane that loses its name is caught', () => {
    render(<CollapsiblePane label="Details" pane={<p>x</p>}><p>Log</p></CollapsiblePane>);
    expect(named()).toBe(true);
    document.querySelector('.strata-cpane__pane')!.removeAttribute('aria-label');
    expect(named()).toBe(false);
  });
});

describe('CollapsiblePane docs', () => {
  it('covers the exports', () => { expect(doc.components).toEqual(['CollapsiblePane', 'PaneSheet']); });
});
