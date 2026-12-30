// @vitest-environment jsdom
/**
 * Surface, Section, List, KeyValues variants, Dialog (and confirmDialog),
 * Drawer, Menu (button and context), Toolbar, CopyButton and the kit toast
 * store.
 */
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  CopyButton, Dialog, DialogHost, Drawer, HeadingLevel, KIT_DEFAULTS, KeyValue, KeyValues, KitProvider, List, Menu, MenuItem,
  Section, Surface, ToastRegion, Toolbar, confirmDialog, getToasts, noticeDialog,
  pushToast, dismissToast, useNotice, DEPRECATIONS, FOLDED_NAMES,
} from './index';
import * as kit from './index';
import { __resetDialogsForTests, __resetToastsForTests } from './testing';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

afterEach(() => { cleanup(); vi.useRealTimers(); __resetToastsForTests(); __resetDialogsForTests(); });

describe('Surface', () => {
  it('bordered is the panel box; sunken and none are not', () => {
    const { container } = render(<><Surface>a</Surface><Surface frame="sunken">b</Surface><Surface frame="none">c</Surface></>);
    const [b, s, n] = Array.from(container.querySelectorAll('[data-surface]'));
    expect(b.className).toMatch(/border-edge/);
    expect(b.hasAttribute('data-section-boxed')).toBe(true);
    expect(s.className).toMatch(/bg-sunken/);
    expect(n.className).not.toMatch(/border/);
  });
  it('with onClick is one button, its title plain; selected says aria-pressed', async () => {
    const click = vi.fn();
    render(<Surface title="GPU pool" onClick={click} selected><p>8 nodes</p></Surface>);
    const btn = screen.getByRole('button', { name: /GPU pool/ });
    expect(btn.getAttribute('aria-pressed')).toBe('true');
    expect(btn.className).toMatch(/bg-accent-weak/);
    expect(screen.queryByRole('heading')).toBeNull();
    await userEvent.setup().click(btn);
    expect(click).toHaveBeenCalled();
  });
  it('with href is a link', () => {
    render(<Surface title="prod" href="/app/env/prod" />);
    expect(screen.getByRole('link', { name: /prod/ }).getAttribute('href')).toBe('/app/env/prod');
  });
  it('titled with actions and status draws a header; untitled with a label is a region', () => {
    render(<><Surface title="Usage" status={<span>Live</span>} actions={<button type="button">Export</button>}>x</Surface><Surface label="Readout">y</Surface></>);
    expect(screen.getByRole('heading', { name: 'Usage' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Export' })).toBeTruthy();
    expect(screen.getByRole('region', { name: 'Readout' })).toBeTruthy();
  });
  it('density="row" has no edge', () => {
    const { container } = render(<Surface density="row" onClick={() => {}}>r</Surface>);
    expect(container.querySelector('[data-surface]')!.className).not.toMatch(/\bborder\b/);
  });
});

describe('Section', () => {
  it('takes its level from where it sits and steps one deeper when nested', () => {
    render(<Section title="Outer"><Section title="Inner">x</Section></Section>);
    expect(screen.getByRole('heading', { level: 2, name: 'Outer' })).toBeTruthy();
    expect(screen.getByRole('heading', { level: 3, name: 'Inner' })).toBeTruthy();
  });
  it('inside a HeadingLevel section frame starts at 3', () => {
    render(<HeadingLevel value="section"><Section title="Members">x</Section></HeadingLevel>);
    expect(screen.getByRole('heading', { level: 3, name: 'Members' })).toBeTruthy();
  });
  it('draws count, actions and weight', () => {
    render(<Section title="Keys" count={4} weight="legend" actions={<button type="button">Add key</button>}>x</Section>);
    expect(screen.getByText('4')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Add key' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: /Keys/ }).className).toMatch(/text-ink-muted/);
  });
});

describe('List presets', () => {
  it('checks say each mark as a word before the title', () => {
    render(<List label="Checks" preset="checks" items={[{ id: '1', title: 'Build', check: 'passed' }, { id: '2', title: 'Scan', check: 'failed' }]} />);
    const list = screen.getByRole('list', { name: 'Checks' });
    expect(within(list).getAllByRole('listitem')[1].textContent).toMatch(/^Failed: Scan/);
  });
  it('diff draws + ~ − and the title in mono', () => {
    const { container } = render(<List label="Plan" preset="diff" items={[{ id: '1', title: 'svc/api', change: 'added' }, { id: '2', title: 'svc/db', change: 'removed' }]} />);
    expect(container.textContent).toMatch(/\+/);
    expect(container.textContent).toMatch(/−/);
    expect(screen.getByText('svc/api').className).toMatch(/font-mono/);
  });
  it('feed draws an initial and the time; attention a dot', () => {
    const { container } = render(<>
      <List label="Activity" preset="feed" items={[{ id: '1', title: 'pushed main', actor: 'ada', at: '4 min ago' }]} />
      <List label="Needs you" preset="attention" items={[{ id: '1', title: 'Approve deploy', tone: 'warning', href: '/x' }]} />
    </>);
    expect(screen.getByText('L')).toBeTruthy();
    expect(screen.getByText('4 min ago')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Approve deploy' })).toBeTruthy();
    expect(container.querySelectorAll('.rounded-full').length).toBeGreaterThan(0);
  });
  it('grouped rows sit under their headings in first-seen order', () => {
    render(<List label="Inbox" grouped items={[{ id: '1', title: 'a', group: 'Today' }, { id: '2', title: 'b', group: 'Earlier' }, { id: '3', title: 'c', group: 'Today' }]} />);
    expect(screen.getByRole('list', { name: 'Inbox: Today' }).querySelectorAll('li')).toHaveLength(2);
    expect(screen.getByRole('list', { name: 'Inbox: Earlier' })).toBeTruthy();
  });
  it('reorderable moves a row and disables the ends', async () => {
    const onReorder = vi.fn();
    render(<List label="Order" reorderable onReorder={onReorder} items={[{ id: 'a', title: 'one' }, { id: 'b', title: 'two' }]} />);
    expect((screen.getByRole('button', { name: 'Move one up' }) as HTMLButtonElement).disabled).toBe(true);
    await userEvent.setup().click(screen.getByRole('button', { name: 'Move one down' }));
    expect(onReorder).toHaveBeenCalledWith(['b', 'a']);
  });
});

describe('KeyValues variants', () => {
  it('sentence is one inline dl; span="full" takes the row', () => {
    const { container, rerender } = render(<KeyValues variant="sentence"><KeyValue label="Region">us-east</KeyValue><KeyValue label="Nodes">3</KeyValue></KeyValues>);
    expect(container.querySelector('[data-key-values="sentence"]')).toBeTruthy();
    expect(screen.getAllByRole('term')).toHaveLength(2);
    rerender(<KeyValues><KeyValue label="Notes" span="full">long</KeyValue></KeyValues>);
    expect(container.querySelector('dd')!.className + container.querySelector('dt')!.className + container.querySelector('dt')!.parentElement!.className).toMatch(/col-span|full/);
  });
});

describe('Dialog', () => {
  it('confirm runs the action; Cancel closes', async () => {
    const onConfirm = vi.fn();
    const onClose = vi.fn();
    render(<Dialog open kind="confirm" title="Delete rack-07?" body="It cannot be undone." tone="danger" confirmLabel="Delete" onConfirm={onConfirm} onClose={onClose} />);
    const user = userEvent.setup();
    expect(screen.getByRole('dialog', { name: 'Delete rack-07?' })).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Delete' }));
    expect(onConfirm).toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onClose).toHaveBeenCalled();
  });
  it('requireText keeps the action off until the name matches', async () => {
    render(<Dialog open kind="confirm" title="Delete repo?" requireText="api" confirmLabel="Delete" onConfirm={() => {}} onClose={() => {}} />);
    const btn = screen.getByRole('button', { name: 'Delete' }) as HTMLButtonElement;
    expect(btn.disabled).toBe(true);
    await userEvent.setup().type(screen.getByRole('textbox'), 'api');
    expect(btn.disabled).toBe(false);
  });
  it('requireText: Enter confirms only when the text matches and the dialog is not busy', () => {
    const onConfirm = vi.fn();
    const { rerender } = render(<Dialog open kind="confirm" title="Delete repo?" requireText="api" confirmLabel="Delete" onConfirm={onConfirm} onClose={() => {}} />);
    const field = screen.getByRole('textbox');
    fireEvent.change(field, { target: { value: 'ap' } });
    fireEvent.keyDown(field, { key: 'Enter' });
    expect(onConfirm).not.toHaveBeenCalled();
    fireEvent.change(field, { target: { value: 'api' } });
    fireEvent.keyDown(field, { key: 'Enter', isComposing: true });
    expect(onConfirm).not.toHaveBeenCalled();
    fireEvent.keyDown(field, { key: 'Enter' });
    expect(onConfirm).toHaveBeenCalledTimes(1);
    rerender(<Dialog open kind="confirm" title="Delete repo?" requireText="api" confirmLabel="Delete" busy onConfirm={onConfirm} onClose={() => {}} />);
    fireEvent.keyDown(screen.getByRole('textbox'), { key: 'Enter' });
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });
  it('confirm owns no form element: the action is a button the click runs', async () => {
    const onConfirm = vi.fn();
    const { baseElement } = render(<Dialog open kind="confirm" title="Delete repo?" requireText="api" confirmLabel="Delete" onConfirm={onConfirm} onClose={() => {}} />);
    expect(baseElement.querySelector('form')).toBeNull();
    const confirm = baseElement.querySelector('[data-dialog-confirm]')!;
    expect(confirm.getAttribute('aria-label')).toBe('Delete repo?');
    const btn = screen.getByRole('button', { name: 'Delete' }) as HTMLButtonElement;
    expect(btn.type).toBe('button');
    const user = userEvent.setup();
    await user.type(screen.getByRole('textbox'), 'api');
    await user.click(btn);
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });
  it('form draws content and footer', () => {
    render(<Dialog open title="New key" onClose={() => {}} footer={<button type="button">Create</button>}><p>fields</p></Dialog>);
    expect(screen.getByText('fields')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Create' })).toBeTruthy();
  });
  it('confirmDialog() resolves true on confirm, false on cancel; queued in order', async () => {
    render(<DialogHost />);
    const user = userEvent.setup();
    let a: Promise<boolean>;
    let b: Promise<boolean>;
    act(() => { a = confirmDialog({ title: 'First?', confirmLabel: 'Yes' }); b = noticeDialog({ title: 'Second' }); });
    expect(screen.getByRole('dialog', { name: 'First?' })).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Yes' }));
    await expect(a!).resolves.toBe(true);
    expect(screen.getByRole('dialog', { name: 'Second' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Cancel' })).toBeNull();
    await user.keyboard('{Escape}');
    await expect(b!).resolves.toBe(false);
  });
});

describe('Drawer', () => {
  it('opens from the left when asked', () => {
    const { baseElement } = render(<Drawer open title="Filters" side="left" onClose={() => {}}><p>f</p></Drawer>);
    expect(screen.getByRole('dialog', { name: 'Filters' })).toBeTruthy();
    expect(baseElement.querySelector('[data-side="left"]')).toBeTruthy();
  });
});

describe('Menu', () => {
  it('button trigger with items as data', async () => {
    const pick = vi.fn();
    render(<Menu label="Actions" items={[{ label: 'Rename', onSelect: pick }, 'separator', { label: 'Delete', onSelect: () => {}, tone: 'danger' }]} />);
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: /Actions/ }));
    await user.click(screen.getByRole('menuitem', { name: 'Rename' }));
    expect(pick).toHaveBeenCalled();
    expect(screen.queryByRole('menu')).toBeNull();
  });
  it('button trigger with MenuItem children closes on pick', async () => {
    const pick = vi.fn();
    render(<Menu label="More"><MenuItem onSelect={pick}>Archive</MenuItem></Menu>);
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: /More/ }));
    await user.click(screen.getByRole('menuitem', { name: 'Archive' }));
    expect(pick).toHaveBeenCalled();
  });
  it('context trigger opens on right-click and Shift+F10, closes on Escape', () => {
    const pick = vi.fn();
    const { baseElement } = render(<Menu trigger="context" aria-label="Row actions" items={[{ label: 'Copy id', onSelect: pick }]}><p>row</p></Menu>);
    const target = baseElement.querySelector('[data-context-menu-target]') as HTMLElement;
    fireEvent.contextMenu(target, { clientX: 40, clientY: 40 });
    expect(screen.getByRole('menuitem', { name: 'Copy id' })).toBeTruthy();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('menuitem')).toBeNull();
    fireEvent.keyDown(target, { key: 'F10', shiftKey: true });
    fireEvent.click(screen.getByRole('menuitem', { name: 'Copy id' }));
    expect(pick).toHaveBeenCalled();
    expect(screen.queryByRole('menuitem')).toBeNull();
  });
  it('context menu stays open on a scroll inside it, closes on a page scroll and gives focus back to the target', () => {
    const { baseElement } = render(<Menu trigger="context" aria-label="Row actions" items={[{ label: 'Copy id', onSelect: vi.fn() }]}><p>row</p></Menu>);
    const target = baseElement.querySelector('[data-context-menu-target]') as HTMLElement;
    target.focus();
    fireEvent.keyDown(target, { key: 'F10', shiftKey: true });
    const row = screen.getByRole('menuitem', { name: 'Copy id' });
    fireEvent.scroll(row.closest('[data-context-menu]') as HTMLElement);
    expect(screen.getByRole('menuitem', { name: 'Copy id' })).toBeTruthy();
    row.focus();
    fireEvent.scroll(window);
    expect(screen.queryByRole('menuitem')).toBeNull();
    expect(document.activeElement).toBe(target);
  });
});

describe('Toolbar', () => {
  const actions = ['New', 'Import', 'Export', 'Archive', 'Delete'].map((label, i) => ({ label, onSelect: vi.fn(), primary: i === 0 }));
  it('shows the first three and puts the rest into one menu', async () => {
    render(<Toolbar label="Table actions" actions={actions} />);
    const bar = screen.getByRole('toolbar', { name: 'Table actions' });
    expect(within(bar).getByRole('button', { name: 'Export' })).toBeTruthy();
    expect(within(bar).queryByRole('button', { name: 'Archive' })).toBeNull();
    await userEvent.setup().click(screen.getByRole('button', { name: 'More actions: Table actions' }));
    expect(screen.getByRole('menuitem', { name: 'Delete' })).toBeTruthy();
  });
  it('draws the primary last, after the other buttons and the ⋯ menu, wherever it sits in the list', () => {
    render(<Toolbar label="Table actions" actions={actions} />);
    const names = [...screen.getByRole('toolbar').querySelectorAll('button')].map((b) => b.getAttribute('aria-label') ?? b.textContent);
    expect(names).toEqual(['Import', 'Export', 'More actions: Table actions', 'New']);
    cleanup();
    render(<Toolbar label="Run" overflow="wrap" actions={[{ label: 'Rerun', onSelect: vi.fn(), primary: true }, { label: 'Download logs', onSelect: vi.fn() }]} />);
    expect([...screen.getByRole('toolbar').querySelectorAll('button')].map((b) => b.textContent)).toEqual(['Download logs', 'Rerun']);
  });
  it('arrow keys move between controls; wrap shows all', () => {
    const { rerender } = render(<Toolbar label="T" actions={actions.slice(0, 3)} />);
    const first = screen.getByRole('button', { name: 'Import' });
    first.focus();
    fireEvent.keyDown(first, { key: 'ArrowRight' });
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Export' }));
    fireEvent.keyDown(document.activeElement!, { key: 'End' });
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'New' }));
    rerender(<Toolbar label="T" overflow="wrap" actions={actions} />);
    expect(screen.getByRole('button', { name: 'Delete' })).toBeTruthy();
  });
  it('is one Tab stop (roving tabindex): the first control, then the one used last; a field keeps its own', () => {
    render(<Toolbar label="T" align="between" actions={actions}><input aria-label="Filter" /></Toolbar>);
    const stops = () => [...screen.getByRole('toolbar').querySelectorAll<HTMLElement>('button, input')].filter((b) => b.tabIndex === 0).map((b) => b.getAttribute('aria-label') ?? b.textContent);
    expect(stops()).toEqual(['Filter', 'Import']);
    const importBtn = screen.getByRole('button', { name: 'Import' });
    importBtn.focus();
    fireEvent.keyDown(importBtn, { key: 'ArrowRight' });
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Export' }));
    expect(stops()).toEqual(['Filter', 'Export']);
  });
});

describe('CopyButton', () => {
  it('copies the value and says Copied', async () => {
    const onCopied = vi.fn();
    const user = userEvent.setup();
    render(<CopyButton value="cl-123" what="the cluster id" onCopied={onCopied} />);
    await user.click(screen.getByRole('button', { name: 'Copy the cluster id' }));
    expect(await navigator.clipboard.readText()).toBe('cl-123');
    expect(await screen.findByRole('button', { name: 'Copied' })).toBeTruthy();
  });
  it('text variant shows its label', () => {
    render(<CopyButton value="x" variant="text" />);
    expect(screen.getByRole('button', { name: 'Copy' })).toBeTruthy();
  });
});

describe('Toast', () => {
  it('keeps at most three; success leaves after six seconds; failure stays', () => {
    vi.useFakeTimers();
    render(<ToastRegion />);
    act(() => { pushToast({ kind: 'failure', message: 'Deploy failed' }); });
    act(() => { [1, 2, 3].forEach((n) => pushToast({ kind: 'success', message: `Saved ${n}` })); });
    expect(getToasts()).toHaveLength(3);
    expect(getToasts().some((t) => t.message === 'Deploy failed')).toBe(false);
    expect(screen.getByText('Deploy failed').closest('.toast-leaving')).toBeTruthy();
    act(() => { vi.advanceTimersByTime(6000); });
    expect(getToasts()).toHaveLength(0);
    act(() => { pushToast({ kind: 'failure', message: 'Scan failed' }); });
    act(() => { vi.advanceTimersByTime(60000); });
    expect(screen.getByText('Scan failed')).toBeTruthy();
  });
  it('a neutral toast replaces the last neutral one', () => {
    act(() => { pushToast({ kind: 'neutral', message: 'a' }); pushToast({ kind: 'neutral', message: 'b' }); });
    expect(getToasts().map((t) => t.message)).toEqual(['b']);
  });
  it('useNotice raises and clears its own toasts; failure takes the thrown value', () => {
    let api: ReturnType<typeof useNotice> | undefined;
    function Probe() { api = useNotice(); return null; }
    render(<KitProvider value={KIT_DEFAULTS}><Probe /><ToastRegion /></KitProvider>);
    act(() => { api!.success('Saved'); api!.failure(new Error('Quota exceeded')); });
    expect(screen.getByText('Saved')).toBeTruthy();
    expect(getToasts().find((t) => t.kind === 'failure')?.message).toMatch(/Quota exceeded|went wrong/);
    act(() => { api!.clear(); });
    expect(getToasts()).toHaveLength(0);
  });
  it('sits bottom-end on a desktop by default; top-end on request (the old top-right too); a phone keeps the top', () => {
    const { container, unmount } = render(<ToastRegion />);
    const region = container.querySelector('.toast-region')!;
    expect(region.className).toContain('toast-region-bottom-end');
    unmount();
    const top = render(<ToastRegion placement="top-right" />);
    expect(top.container.querySelector('.toast-region')!.className).toContain('toast-region-top-end');
    top.unmount();
    // The placement is the stylesheet's: bottom only from 768 px up; the base (a phone) is the top.
    const css = readFileSync(join(__dirname, 'Toast.css'), 'utf8');
    expect(css).toMatch(/@media \(min-width: 768px\) \{\s*\.toast-region:is\(\.toast-region-top-start[^{]*\{[^}]*\}\s*\.toast-region:is\(\.toast-region-bottom-start, \.toast-region-bottom-center, \.toast-region-bottom-end\) \{\s*top: auto;\s*bottom: var\(--toast-bottom, var\(--page-gutter, 1rem\)\);/);
    expect(css).toMatch(/\.toast-region \{[^}]*top: calc\(var\(--header-height\) \+ \.5rem\);/);
  });

  it('one polite status line says the newest toast only, and never an older one again', () => {
    const { container } = render(<ToastRegion />);
    const line = () => container.querySelector('.toast-region > [data-toast-announce][role="status"][aria-live="polite"]')!;
    let first = 0;
    act(() => { first = pushToast({ kind: 'info', message: 'Queued' }); });
    expect(line().textContent).toBe('Notification: Queued');
    let second = 0;
    act(() => { second = pushToast({ kind: 'success', message: 'Saved', undo: async () => {} }); });
    expect(line().textContent).toBe('Done: Saved');
    // The visible stack is not itself live, so its text is not read twice.
    expect(container.querySelector('.toast-region')!.getAttribute('aria-live')).toBeNull();
    act(() => { dismissToast(second); });
    expect(line().textContent).toBe('');
    expect(first).toBeGreaterThan(0);
  });
});

describe('deprecations', () => {
  it('every folded name is still exported and points at an export', () => {
    expect(FOLDED_NAMES).toHaveLength(30);
    for (const name of FOLDED_NAMES) {
      expect(kit).toHaveProperty(name);
      const target = DEPRECATIONS[name].use.match(/\b[A-Z][A-Za-z]+/)![0];
      expect(kit).toHaveProperty(target);
    }
  });

  // S6: what the package ships points at what the package ships, never at a docs-site hash route.
  it('the @deprecated notes, the README and the CHANGELOG point inside the package', () => {
    const root = join(__dirname, '..', '..');
    const readme = readFileSync(join(root, 'README.md'), 'utf8');
    expect(readme).toMatch(/^## Folded names$/m);
    expect(readme).toContain('DEPRECATIONS');
    const changelog = readFileSync(join(root, 'CHANGELOG.md'), 'utf8');
    expect(changelog).not.toMatch(/\]\(#/);
    expect(changelog).not.toMatch(/CHANGELOG table/);
    for (const f of readdirSync(__dirname).filter((n) => /\.tsx?$/.test(n) && !/\.test\./.test(n))) {
      for (const line of readFileSync(join(__dirname, f), 'utf8').split('\n').filter((l) => /@deprecated .*See /.test(l))) {
        expect(line, f).toContain("`DEPRECATIONS` (from `@iluisa/strata/kit`) and the README's \"Folded names\"");
      }
    }
  });
});
