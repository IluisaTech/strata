// @vitest-environment jsdom
import { act, createEvent, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { OutlineTree, type OutlineNode, type OutlineTarget } from './OutlineTree';
import { announcerRoot, announcerText } from './announce';

const base = (): OutlineNode[] => [
  { id: 'main', label: 'Main', kind: 'group', children: [
    { id: 'hero', label: 'Hero', kind: 'item' },
    { id: 'features', label: 'Features', kind: 'item' },
    { id: 'cta', label: 'Call to action', kind: 'item', locked: true, lockedReason: 'Part of the page\'s template' },
  ] },
  { id: 'aside', label: 'Aside', kind: 'group', children: [] },
  { id: 'footer', label: 'Footer', kind: 'group', children: [{ id: 'links', label: 'Links', kind: 'item' }] },
];

/** The caller's side: applies moves to the tree. */
function move(nodes: OutlineNode[], id: string, to: OutlineTarget): OutlineNode[] {
  let moving: OutlineNode | null = null;
  const strip = (list: OutlineNode[]): OutlineNode[] => list.filter((n) => (n.id === id ? ((moving = n), false) : true)).map((n) => (n.children ? { ...n, children: strip(n.children) } : n));
  const without = strip(nodes);
  const put = (list: OutlineNode[]): OutlineNode[] => list.map((n) => {
    if (n.id === to.parentId) { const c = [...(n.children ?? [])]; c.splice(to.index, 0, moving!); return { ...n, children: c }; }
    return n.children ? { ...n, children: put(n.children) } : n;
  });
  return put(without);
}

function Harness(props: { canMove?: (id: string, to: OutlineTarget) => true | string; onDelete?: (id: string) => void; onRename?: (id: string, l: string) => void; onActivate?: (id: string) => void }) {
  const [nodes, setNodes] = useState(base);
  const [sel, setSel] = useState<string | null>('hero');
  return (
    <OutlineTree
      label="Layers" nodes={nodes} selectedId={sel} onSelect={setSel}
      onMove={(id, to) => setNodes((n) => move(n, id, to))}
      canMove={props.canMove} onDelete={props.onDelete} onRename={props.onRename} onActivate={props.onActivate}
    />
  );
}

const labelOf = (r: Element) => r.querySelector('[data-outline-label]')?.textContent ?? '';
const row = (name: string) => screen.getAllByRole('treeitem').find((r) => labelOf(r) === name)!;
const order = (group: string) => {
  const rows = screen.getAllByRole('treeitem');
  const i = rows.findIndex((r) => labelOf(r) === group);
  const level = Number(rows[i].getAttribute('aria-level'));
  const out: string[] = [];
  for (const r of rows.slice(i + 1)) { if (Number(r.getAttribute('aria-level')) <= level) break; out.push(labelOf(r)); }
  return out;
};
const key = (el: Element, k: string, o: Partial<KeyboardEventInit> = {}) => act(() => { fireEvent.keyDown(el, { key: k, ...o }); });

beforeEach(() => { announcerRoot(); });
afterEach(() => { document.body.innerHTML = ''; });

const dragOver = (el: Element, dt: object, clientY = 0) => {
  const ev = createEvent.dragOver(el, { dataTransfer: dt });
  Object.defineProperty(ev, 'clientY', { value: clientY });
  act(() => { fireEvent(el, ev); });
};

describe('OutlineTree', () => {
  it('is a tree with levels, positions and one Tab stop', () => {
    render(<Harness />);
    // A group label reads as written: no uppercase micro-label.
    expect(row('Main').querySelector('[data-outline-label]')!.className).not.toMatch(/uppercase|tracking-/);
    expect(screen.getByRole('tree', { name: 'Layers' })).toBeTruthy();
    const hero = row('Hero');
    expect(hero.getAttribute('aria-level')).toBe('2');
    expect(hero.getAttribute('aria-posinset')).toBe('1');
    expect(hero.getAttribute('aria-setsize')).toBe('3');
    expect(hero.getAttribute('aria-selected')).toBe('true');
    expect(row('Main').getAttribute('aria-expanded')).toBe('true');
    expect(screen.getAllByRole('treeitem').filter((r) => r.tabIndex === 0)).toEqual([hero]);
  });

  it('moves with arrows, selection following, and opens and closes groups', () => {
    render(<Harness />);
    const hero = row('Hero');
    hero.focus();
    key(hero, 'ArrowDown');
    expect(row('Features').getAttribute('aria-selected')).toBe('true');
    expect(document.activeElement).toBe(row('Features'));
    key(row('Features'), 'ArrowLeft');
    expect(document.activeElement).toBe(row('Main'));
    key(row('Main'), 'ArrowLeft');
    expect(row('Main').getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryAllByRole('treeitem').some((r) => labelOf(r) === 'Hero')).toBe(false);
    key(row('Main'), 'ArrowRight');
    expect(row('Main').getAttribute('aria-expanded')).toBe('true');
    key(row('Main'), 'End');
    expect(document.activeElement).toBe(row('Links'));
  });

  it('Alt+↓ moves within a group and announces it', () => {
    render(<Harness />);
    const hero = row('Hero');
    hero.focus();
    key(hero, 'ArrowDown', { altKey: true });
    expect(order('Main')).toEqual(['Features', 'Hero', 'Call to action']);
    expect(announcerText()).toBe('Hero, moved to 2 of 3 in Main');
    expect(document.activeElement).toBe(row('Hero'));
  });

  it('Alt+↓ at the edge crosses into the next group that takes it, skipping refusals', () => {
    const canMove = (_id: string, to: OutlineTarget) => (to.parentId === 'aside' ? 'Aside takes pictures only' : true);
    render(<Harness canMove={canMove} />);
    const f = row('Features');
    f.focus();
    key(f, 'ArrowDown', { altKey: true });
    expect(order('Main')).toEqual(['Hero', 'Call to action', 'Features']);
    key(row('Features'), 'ArrowDown', { altKey: true });
    expect(order('Aside')).toEqual([]);
    expect(order('Footer')).toEqual(['Features', 'Links']);
    expect(announcerText()).toBe('Features, moved to 1 of 2 in Footer');
  });

  it('refuses with the reason when nowhere takes it', () => {
    const canMove = () => 'Footer is full' as const;
    render(<Harness canMove={canMove} />);
    const l = row('Links');
    l.focus();
    key(l, 'ArrowDown', { altKey: true });
    expect(announcerText('assertive')).toMatch(/can't move further down|Footer is full/);
    key(l, 'ArrowUp', { altKey: true });
    expect(announcerText('assertive')).toBe('Footer is full');
    expect(screen.getByRole('tree').textContent).toContain('Footer is full');
  });

  it('a locked item refuses moves and deletion with its reason', () => {
    const onDelete = vi.fn();
    render(<Harness onDelete={onDelete} />);
    const c = row('Call to action');
    expect(c.getAttribute('draggable')).toBe('false');
    c.focus();
    key(c, 'ArrowUp', { altKey: true });
    expect(announcerText('assertive')).toBe('Part of the page\'s template');
    key(c, 'Delete');
    expect(onDelete).not.toHaveBeenCalled();
  });

  it('F2 renames, Enter activates, Delete removes', () => {
    const onRename = vi.fn();
    const onActivate = vi.fn();
    const onDelete = vi.fn();
    render(<Harness onRename={onRename} onActivate={onActivate} onDelete={onDelete} />);
    const hero = row('Hero');
    hero.focus();
    key(hero, 'Enter');
    expect(onActivate).toHaveBeenCalledWith('hero');
    key(hero, 'F2');
    const input = screen.getByRole('textbox', { name: 'Name' }) as HTMLInputElement;
    fireEvent.change(input, { target: { value: 'Top hero' } });
    key(input, 'Enter');
    expect(onRename).toHaveBeenCalledWith('hero', 'Top hero');
    key(row('Hero'), 'Delete');
    expect(onDelete).toHaveBeenCalledWith('hero');
  });

  it('drags onto a row: before or after by the pointer, into a group, refused with a reason', () => {
    const canMove = (_id: string, to: OutlineTarget) => (to.parentId === 'aside' ? 'Aside takes pictures only' : true);
    render(<Harness canMove={canMove} />);
    const dt = { effectAllowed: '', dropEffect: '', setData: () => {}, getData: () => '' };
    const hero = row('Hero');
    fireEvent.dragStart(hero, { dataTransfer: dt });
    const links = row('Links');
    links.getBoundingClientRect = () => ({ top: 0, height: 32, bottom: 32, left: 0, right: 200, width: 200, x: 0, y: 0, toJSON() {} });
    dragOver(links, dt, 28);
    expect(row('Links').getAttribute('data-drop')).toBe('after');
    fireEvent.drop(row('Links'), { dataTransfer: dt });
    expect(order('Footer')).toEqual(['Links', 'Hero']);
    expect(announcerText()).toBe('Hero, moved to 2 of 2 in Footer');

    fireEvent.dragStart(row('Features'), { dataTransfer: dt });
    dragOver(row('Aside'), dt, 4);
    expect(row('Aside').getAttribute('data-refused')).toBe('true');
    expect(screen.getByText('Aside takes pictures only')).toBeTruthy();
    fireEvent.drop(row('Aside'), { dataTransfer: dt });
    expect(order('Aside')).toEqual([]);
  });

  it('refuses moving an item into itself', () => {
    const nodes: OutlineNode[] = [{ id: 'g', label: 'Main', kind: 'group', children: [
      { id: 'cols', label: 'Columns', kind: 'item', children: [{ id: 'left', label: 'Left', kind: 'group', children: [] }] },
    ] }];
    const onMove = vi.fn();
    render(<OutlineTree label="Layers" nodes={nodes} selectedId="cols" onSelect={() => {}} onMove={onMove} />);
    const dt = { effectAllowed: '', dropEffect: '', setData: () => {}, getData: () => '' };
    fireEvent.dragStart(row('Columns'), { dataTransfer: dt });
    dragOver(row('Left'), dt);
    fireEvent.drop(row('Left'), { dataTransfer: dt });
    expect(onMove).not.toHaveBeenCalled();
  });
});
