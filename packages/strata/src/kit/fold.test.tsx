// @vitest-environment jsdom
/**
 * Each row root (`[data-folded]`) is `W` px wide, each item 10 px per character
 * plus 20, the ⋯ 30. jsdom has no `ResizeObserver`, so a width change is a
 * window `resize` (the hook's fallback). The real-layout proof is the rail
 * (`collapse.rail.test.ts`); this checks the contract on each component:
 * priority order, the pinned item, the kit Menu and the keyboard.
 */
import { useState } from 'react';
import { act, cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { Toolbar } from './Toolbar';
import { Tabs } from './Tabs';
import { Breadcrumbs } from './Breadcrumbs';
import { ToggleChips } from './ToggleChips';
import { PageActions } from './Actions';
import { CollapsiblePane } from './CollapsiblePane';
import { SplitPane } from './SplitPane';

let W = 2000;
const realRect = HTMLElement.prototype.getBoundingClientRect;
function rect(width: number): DOMRect {
  // An unmeasured element is 0 × 0, so a popover sees "not laid out" and opens unplaced, as in plain jsdom.
  const height = width ? 20 : 0;
  return { width, height, top: 0, left: 0, right: width, bottom: height, x: 0, y: 0, toJSON: () => ({}) } as DOMRect;
}
beforeAll(() => {
  HTMLElement.prototype.getBoundingClientRect = function getBoundingClientRect(this: HTMLElement) {
    if (this.matches('[data-folded], [data-page-actions], .strata-cpane, [data-split-folded], [data-split-root]')) return rect(W);
    if (this.closest('[role="menu"]')) return rect(0);
    if (this.matches('[data-fold-more]')) return rect(30);
    if (this.matches('[data-fold-key]')) return rect(20 + 10 * (this.textContent ?? '').length);
    if (this.matches('.strata-breadcrumbs__item--current')) return rect(60);
    return rect(0);
  };
});
afterAll(() => { HTMLElement.prototype.getBoundingClientRect = realRect; });
afterEach(() => { cleanup(); W = 2000; });

const resize = (w: number) => act(() => { W = w; window.dispatchEvent(new Event('resize')); });

describe('Toolbar folds to its container', () => {
  const actions = [
    { label: 'Export', onSelect: () => {}, priority: 2 },
    { label: 'Share', onSelect: () => {} },
    { label: 'Archive', onSelect: () => {}, priority: 1 },
    { label: 'Run', onSelect: () => {}, primary: true },
  ];
  it('folds the lowest priority first and never the primary', () => {
    render(<Toolbar label="Run actions" actions={actions} visible={4} />);
    const bar = screen.getByRole('toolbar');
    expect(within(bar).queryByRole('button', { name: /More actions/ })).toBeNull();
    resize(290);
    expect(within(bar).queryByRole('button', { name: 'Share' })).toBeNull();
    expect(within(bar).getByRole('button', { name: 'Archive' })).toBeTruthy();
    resize(60);
    expect(within(bar).getByRole('button', { name: 'Run' })).toBeTruthy();
    expect(within(bar).queryByRole('button', { name: 'Export' })).toBeNull();
    expect(bar.getAttribute('data-folded')).toBe('3');
  });
  it('lists the folded actions in the kit Menu, in row order, reachable by keyboard', async () => {
    const user = userEvent.setup();
    render(<Toolbar label="Run actions" actions={actions} visible={4} />);
    resize(60);
    const more = screen.getByRole('button', { name: /More actions/ });
    more.focus();
    await user.keyboard('{Enter}');
    expect(screen.getAllByRole('menuitem').map((m) => m.textContent)).toEqual(['Export', 'Share', 'Archive']);
    expect(document.activeElement).toBe(screen.getAllByRole('menuitem')[0]);
    await user.keyboard('{Escape}');
    expect(document.activeElement).toBe(more);
  });
  it('focus on an action that folds moves to ⋯, not to the page', () => {
    render(<Toolbar label="Run actions" actions={actions} visible={4} />);
    screen.getByRole('button', { name: 'Share' }).focus();
    resize(290);
    expect(document.activeElement).toBe(screen.getByRole('button', { name: /More actions/ }));
  });
  it('unfolds only with 16 px to spare', () => {
    render(<Toolbar label="Run actions" actions={[{ label: 'Aaaa', onSelect: () => {} }, { label: 'Run', onSelect: () => {}, primary: true }]} visible={4} />);
    // Widths: Aaaa 60, Run 50, gap 8: fits at 118.
    resize(117);
    expect(screen.queryByRole('button', { name: 'Aaaa' })).toBeNull();
    resize(118);
    expect(screen.queryByRole('button', { name: 'Aaaa' })).toBeNull();
    resize(134);
    expect(screen.getByRole('button', { name: 'Aaaa' })).toBeTruthy();
  });
});

describe('Tabs overflow="menu"', () => {
  const tabs = ['Overview', 'Runs', 'Settings', 'Members'].map((v) => ({ value: v, label: v }));
  function Row() {
    const [v, setV] = useState('Overview');
    return <Tabs label="Project" value={v} onChange={setV} tabs={tabs} overflow="menu" />;
  }
  it('keeps the selected tab, folds the rest into "More" outside the tablist, and brings a chosen one back', async () => {
    const user = userEvent.setup();
    render(<Row />);
    resize(240);
    const list = screen.getByRole('tablist');
    expect(within(list).getAllByRole('tab').map((t) => t.textContent)).toEqual(['Overview', 'Runs']);
    const more = screen.getByRole('button', { name: /Project: 2 more tabs/ });
    expect(list.contains(more)).toBe(false);
    await user.click(more);
    await user.click(screen.getByRole('menuitem', { name: 'Members' }));
    expect(within(screen.getByRole('tablist')).getByRole('tab', { selected: true }).textContent).toBe('Members');
    // Focus lands on the chosen tab, back in the row, not on More.
    await act(() => new Promise<void>((r) => { requestAnimationFrame(() => r()); }));
    expect(document.activeElement).toBe(within(screen.getByRole('tablist')).getByRole('tab', { selected: true }));
  });
  it('arrow keys move among the tabs in the row only', async () => {
    const user = userEvent.setup();
    render(<Row />);
    resize(240);
    screen.getByRole('tab', { name: 'Overview' }).focus();
    await user.keyboard('{ArrowRight}');
    expect(document.activeElement?.textContent).toBe('Runs');
    await user.keyboard('{ArrowRight}');
    expect(document.activeElement?.textContent).toBe('Overview');
  });
  it('the default still scrolls (no menu)', () => {
    render(<Tabs label="Project" value="Overview" onChange={() => {}} tabs={tabs} />);
    resize(100);
    expect(screen.getAllByRole('tab')).toHaveLength(4);
    expect(screen.queryByRole('button', { name: /More/ })).toBeNull();
  });
});

describe('Breadcrumbs fold from the middle', () => {
  const items = ['Home', 'Org', 'Project', 'Bucket'].map((l) => ({ label: l, href: `/${l}` }));
  it('keeps the root and the immediate parent longest: Home / … / Bucket / page', () => {
    render(<Breadcrumbs items={items} current="file.txt" />);
    const nav = screen.getByRole('navigation');
    // 4 parents over the count cap of 3: the middle two are in the menu already.
    expect(within(nav).getAllByRole('link').map((a) => a.textContent)).toEqual(['Home', 'Project', 'Bucket']);
  });
  it('folds the parents outside-in as the container narrows', () => {
    render(<Breadcrumbs items={items.slice(0, 3)} current="file.txt" />);
    const nav = screen.getByRole('navigation');
    expect(within(nav).getAllByRole('link').map((a) => a.textContent)).toEqual(['Home', 'Org', 'Project']);
    // With their separators: Home 70, Org 60, Project 100; the page keeps 60; gaps 4.
    resize(280);
    expect(within(nav).getAllByRole('link').map((a) => a.textContent)).toEqual(['Home', 'Project']);
    expect(screen.getByRole('button', { name: 'Show 1 more page in the path' })).toBeTruthy();
    resize(140);
    expect(within(nav).getAllByRole('link').map((a) => a.textContent)).toEqual(['Home']);
    expect(nav.querySelector('[aria-current="page"]')?.textContent).toBe('file.txt');
  });
});

describe('ToggleChips overflow="menu"', () => {
  function Chips() {
    const [v, setV] = useState<string[]>(['gpu']);
    return (
      <ToggleChips label="Filters" overflow="menu" value={v} onChange={setV}
        options={[{ value: 'cpu', label: 'CPU' }, { value: 'gpu', label: 'GPU' }, { value: 'tpu', label: 'TPU', priority: 1 }, { value: 'fpga', label: 'FPGA' }]} />
    );
  }
  it('keeps pressed chips, folds the rest into "N more" check rows, and a checked one comes back', async () => {
    const user = userEvent.setup();
    render(<Chips />);
    resize(160);
    const group = screen.getByRole('group');
    // The checkbox glyph adds no text: CPU 50, GPU 50, TPU 50, FPGA 60.
    expect(within(group).getByRole('button', { name: 'GPU' }).getAttribute('aria-pressed')).toBe('true');
    expect(within(group).queryByRole('button', { name: 'FPGA' })).toBeNull();
    const more = within(group).getByRole('button', { name: /more/ });
    await user.click(more);
    const rows = screen.getAllByRole('menuitemcheckbox');
    expect(rows.length).toBeGreaterThan(0);
    await user.click(screen.getByRole('menuitemcheckbox', { name: 'FPGA' }));
    expect(within(screen.getByRole('group')).getByRole('button', { name: 'FPGA' }).getAttribute('aria-pressed')).toBe('true');
  });
});

describe('PageActions folds by priority once measured', () => {
  it('keeps the higher priority as a button and the primary last', () => {
    render(<PageActions primary={<button type="button">Deploy</button>} secondary={[
      { label: 'Duplicate', onSelect: () => {} },
      { label: 'Edit', onSelect: () => {}, priority: 1 },
    ]} />);
    resize(150);
    const root = document.querySelector('[data-page-actions]')!;
    expect(within(root as HTMLElement).getByRole('button', { name: 'Edit' })).toBeTruthy();
    expect(within(root as HTMLElement).queryByRole('button', { name: 'Duplicate' })).toBeNull();
    expect((root.lastElementChild as HTMLElement).textContent).toBe('Deploy');
  });
});

describe('Panes fold below the container width', () => {
  it('CollapsiblePane docks at 720 and up, is a button and a drawer below, with a dead band', async () => {
    const user = userEvent.setup();
    W = 900;
    render(<CollapsiblePane label="Details" pane={<p>Pane body</p>}><p>Main</p></CollapsiblePane>);
    expect(screen.getByRole('region', { name: 'Details' })).toBeTruthy();
    resize(719);
    expect(screen.queryByRole('region', { name: 'Details' })).toBeNull();
    resize(730);
    expect(screen.queryByRole('region', { name: 'Details' })).toBeNull();
    const open = screen.getByRole('button', { name: 'Details' });
    await user.click(open);
    expect(screen.getByRole('dialog', { name: 'Details' })).toBeTruthy();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(open);
    resize(736);
    expect(screen.getByRole('region', { name: 'Details' })).toBeTruthy();
  });
  it('focus in the pane follows it when it folds, and an open drawer docks open', async () => {
    const user = userEvent.setup();
    W = 900;
    render(<CollapsiblePane label="Details" pane={<button type="button">Copy id</button>}><p>Main</p></CollapsiblePane>);
    screen.getByRole('button', { name: 'Copy id' }).focus();
    resize(700);
    const open = screen.getByRole('button', { name: 'Details' });
    expect(document.activeElement).toBe(open);
    await user.keyboard('{Enter}');
    expect(screen.getByRole('dialog', { name: 'Details' })).toBeTruthy();
    resize(900);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByRole('region', { name: 'Details' })).toBeTruthy();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Hide Details' }));
  });
  it('SplitPane: focus on the pane button moves to the separator when the pane docks', () => {
    W = 600;
    render(<SplitPane label="Preview width" paneLabel="Preview" collapseBelow={720} secondary={<p>Preview body</p>}><p>Chat</p></SplitPane>);
    screen.getByRole('button', { name: 'Preview' }).focus();
    resize(900);
    expect(document.activeElement).toBe(screen.getByRole('separator'));
  });
  it('hiding the docked pane moves focus to its show button, and back', async () => {
    const user = userEvent.setup();
    W = 900;
    render(<CollapsiblePane label="Details" pane={<p>Pane body</p>} persistKey="t.details"><p>Main</p></CollapsiblePane>);
    await user.click(screen.getByRole('button', { name: 'Hide Details' }));
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Details' }));
    await user.keyboard('{Enter}');
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Hide Details' }));
  });
  it('SplitPane collapseBelow folds the second pane into the same button and drawer', () => {
    W = 600;
    render(<SplitPane label="Preview width" paneLabel="Preview" collapseBelow={720} secondary={<p>Preview body</p>}><p>Chat</p></SplitPane>);
    expect(screen.queryByRole('separator')).toBeNull();
    expect(screen.getByRole('button', { name: 'Preview' })).toBeTruthy();
  });
});

describe('planted regressions', () => {
  it('a primary that lands in the menu is caught', async () => {
    const user = userEvent.setup();
    const primaryInRow = (bar: HTMLElement) => !!within(bar).queryByRole('button', { name: 'Run' });
    render(<Toolbar label="Bad" actions={[{ label: 'Export', onSelect: () => {} }, { label: 'Run', onSelect: () => {} }]} visible={4} />);
    // Planted: no `primary`, so Run is an ordinary action and folds.
    resize(40);
    expect(primaryInRow(screen.getByRole('toolbar'))).toBe(false);
    await user.click(screen.getByRole('button', { name: /More actions/ }));
    expect(screen.getByRole('menuitem', { name: 'Run' })).toBeTruthy();
  });
  it('a selected tab that folds is caught', () => {
    const selectedInRow = () => !!within(screen.getByRole('tablist')).queryByRole('tab', { selected: true });
    render(<Tabs label="P" value="Overview" onChange={() => {}} overflow="menu"
      tabs={['Overview', 'Runs', 'Settings'].map((v) => ({ value: v, label: v }))} />);
    resize(60);
    expect(selectedInRow()).toBe(true);
    // Planted: a value that is not a tab (nothing pinned) leaves no selected tab in the row.
    cleanup();
    render(<Tabs label="P" value="Nope" onChange={() => {}} overflow="menu"
      tabs={['Overview', 'Runs', 'Settings'].map((v) => ({ value: v, label: v }))} />);
    resize(60);
    expect(selectedInRow()).toBe(false);
  });
});
