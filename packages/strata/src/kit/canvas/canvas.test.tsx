// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import * as Y from 'yjs';
import { DiagramScene, connectorPath, isBound } from '../canvas-core';
import { CanvasNotice, DiagramCanvas, peerColor, peerTagY, resolveShortcut } from './index';
import { freeSlot, labelBox, nextSectionName, type Camera } from './Canvas';
import { MOTION_ATTR } from '../motion';

beforeAll(() => {
  if (!('PointerEvent' in window)) {
    class PE extends MouseEvent { pointerId: number; constructor(t: string, i: PointerEventInit = {}) { super(t, i); this.pointerId = i.pointerId ?? 1; } }
    (window as unknown as { PointerEvent: unknown }).PointerEvent = PE;
  }
});
afterEach(cleanup);

// With no layout (jsdom), the surface sits at (0, 0) and the camera below puts world (0, 0) at the top-left.
const CAM = { x: 0, y: 0, z: 1 };
function setup(o: { readOnly?: boolean; onOpenRef?: (ref: string) => void } = {}) {
  const doc = new Y.Doc();
  const scene = new DiagramScene(doc, { captureTimeout: 0 });
  scene.ensureInitialized();
  const onPresence = vi.fn();
  const utils = render(<DiagramCanvas scene={scene} label="Test board" initialCamera={CAM} onPresence={onPresence} readOnly={o.readOnly} onOpenRef={o.onOpenRef} />);
  const root = screen.getByRole('application', { name: 'Test board' });
  const svg = root.querySelector('svg.strata-canvas__surface') as SVGSVGElement;
  return { doc, scene, root, svg, onPresence, ...utils };
}
const down = (el: Element, x: number, y: number, extra: Record<string, unknown> = {}) => fireEvent.pointerDown(el, { clientX: x, clientY: y, button: 0, pointerId: 1, ...extra });
const move = (el: Element, x: number, y: number, extra: Record<string, unknown> = {}) => fireEvent.pointerMove(el, { clientX: x, clientY: y, pointerId: 1, ...extra });
const up = (el: Element, x: number, y: number, extra: Record<string, unknown> = {}) => fireEvent.pointerUp(el, { clientX: x, clientY: y, pointerId: 1, ...extra });
const key = (el: Element, k: string, extra: Record<string, unknown> = {}) => fireEvent.keyDown(el, { key: k, ...extra });

describe('shortcuts', () => {
  it('maps the keys people expect', () => {
    expect(resolveShortcut({ key: 'v' }, true)).toEqual({ kind: 'tool', tool: 'select' });
    expect(resolveShortcut({ key: 'R' }, true)).toEqual({ kind: 'tool', tool: 'rect' });
    expect(resolveShortcut({ key: 'o' }, true)).toEqual({ kind: 'tool', tool: 'ellipse' });
    expect(resolveShortcut({ key: 't' }, true)).toEqual({ kind: 'tool', tool: 'text' });
    expect(resolveShortcut({ key: 's' }, true)).toEqual({ kind: 'tool', tool: 'sticky' });
    expect(resolveShortcut({ key: 'l' }, true)).toEqual({ kind: 'tool', tool: 'line' });
    expect(resolveShortcut({ key: 'x' }, true)).toEqual({ kind: 'tool', tool: 'elbow' });
    expect(resolveShortcut({ key: 'z', metaKey: true }, true)).toEqual({ kind: 'undo' });
    expect(resolveShortcut({ key: 'z', ctrlKey: true, shiftKey: true }, false)).toEqual({ kind: 'redo' });
    expect(resolveShortcut({ key: 'z', ctrlKey: true }, true)).toBeNull();
    expect(resolveShortcut({ key: '!', code: 'Digit1', shiftKey: true }, true)).toEqual({ kind: 'zoomFit' });
    expect(resolveShortcut({ key: 'ArrowLeft', shiftKey: true }, true)).toEqual({ kind: 'nudge', dx: -10, dy: 0 });
  });
});

describe('DiagramCanvas', () => {
  it('offers templates on an empty board and inserts one', () => {
    const { scene } = setup();
    fireEvent.click(screen.getByRole('button', { name: /Flowchart/ }));
    expect(scene.size).toBeGreaterThan(5);
    expect(screen.queryByText('Start with a template')).toBeNull();
  });

  it('S then click places a sticky and opens its editor; typing writes the text', () => {
    const { scene, root, svg } = setup();
    key(root, 's');
    expect(screen.getByRole('button', { name: 'Sticky note' })).toHaveAttribute('aria-pressed', 'true');
    down(svg, 300, 300); up(svg, 300, 300);
    expect(scene.size).toBe(1);
    const s = scene.all()[0];
    expect(s).toMatchObject({ type: 'sticky', x: 200, y: 200 });
    const ed = screen.getByRole('textbox', { name: 'Text' });
    fireEvent.change(ed, { target: { value: 'Ship it' } });
    expect(scene.get(s.id)!.text).toBe('Ship it');
    fireEvent.keyDown(ed, { key: 'Escape' });
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(screen.getByRole('button', { name: 'Select' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('R then drag draws a rectangle of that size', () => {
    const { scene, root, svg } = setup();
    key(root, 'r');
    down(svg, 100, 100); move(svg, 260, 180); up(svg, 260, 180);
    expect(scene.all()[0]).toMatchObject({ type: 'geo', kind: 'rect', x: 100, y: 100, w: 160, h: 80 });
  });

  it('selects, drags (one undo step) and snaps to a neighbour, showing a guide', () => {
    const { scene, svg, root } = setup();
    const a = scene.create({ type: 'geo', x: 0, y: 0, w: 100, h: 100 });
    const b = scene.create({ type: 'geo', x: 300, y: 300, w: 100, h: 100 });
    scene.stopCapturing();
    down(svg, 350, 350);
    move(svg, 352, 330);
    move(svg, 353, 303); // b's top would land at 253; no snap there
    move(svg, 353, 52);  // b's top at 2 → snaps to a's top (0)
    expect(root.querySelectorAll('.strata-canvas__guide').length).toBeGreaterThan(0);
    up(svg, 353, 52);
    expect(scene.get(b)).toMatchObject({ x: 303, y: 0 });
    expect(scene.get(a)).toMatchObject({ x: 0, y: 0 });
    expect(root.querySelectorAll('.strata-canvas__guide').length).toBe(0);
    key(root, 'z', { metaKey: true, ctrlKey: true });
    expect(scene.get(b)).toMatchObject({ x: 300, y: 300 });
  });

  it('marquee selects several; Delete removes them; Mod+Z brings them back', () => {
    const { scene, svg, root } = setup();
    scene.create({ type: 'sticky', x: 100, y: 100 });
    scene.create({ type: 'sticky', x: 400, y: 100 });
    scene.create({ type: 'sticky', x: 2000, y: 100 });
    scene.stopCapturing();
    down(svg, 50, 50); move(svg, 700, 400); up(svg, 700, 400);
    expect(screen.getByRole('toolbar', { name: 'Selection' })).toBeInTheDocument();
    key(root, 'Delete');
    expect(scene.size).toBe(1);
    key(root, 'z', { metaKey: true, ctrlKey: true });
    expect(scene.size).toBe(3);
  });

  it('connector tool binds both ends; the connector follows a moved shape', () => {
    const { scene, svg, root } = setup();
    const a = scene.create({ type: 'geo', x: 0, y: 0, w: 100, h: 100 });
    const b = scene.create({ type: 'geo', x: 400, y: 0, w: 100, h: 100 });
    key(root, 'x');
    down(svg, 50, 50); move(svg, 200, 50); move(svg, 450, 50); up(svg, 450, 50);
    const c = scene.all().find((s) => s.type === 'connector')!;
    expect(isBound(c.from) && c.from.shape).toBe(a);
    expect(isBound(c.to) && c.to.shape).toBe(b);
    scene.update(b, { y: 300 });
    expect(connectorPath(scene.get(c.id)!, scene.lookup).end.y).toBeGreaterThan(250);
  });

  it('copy and paste make new shapes; Mod+D duplicates', () => {
    const { scene, svg, root } = setup();
    scene.create({ type: 'sticky', x: 100, y: 100, text: 'one' });
    down(svg, 150, 150); up(svg, 150, 150);
    const data = new Map<string, string>();
    const clipboardData = { setData: (t: string, v: string) => data.set(t, v), getData: (t: string) => data.get(t) ?? '' };
    fireEvent.copy(root, { clipboardData });
    fireEvent.paste(root, { clipboardData });
    expect(scene.size).toBe(2);
    expect(scene.all().map((s) => s.text)).toEqual(['one', 'one']);
    key(root, 'd', { metaKey: true, ctrlKey: true });
    expect(scene.size).toBe(3);
  });

  it('plain text pastes as a sticky', () => {
    const { scene, root } = setup();
    fireEvent.paste(root, { clipboardData: { getData: () => 'An idea' } });
    expect(scene.all()[0]).toMatchObject({ type: 'sticky', text: 'An idea' });
  });

  it('shows peers\' cursors with names and reports presence', () => {
    const doc = new Y.Doc();
    const scene = new DiagramScene(doc);
    scene.ensureInitialized();
    const onPresence = vi.fn();
    render(<DiagramCanvas scene={scene} label="B" initialCamera={CAM} onPresence={onPresence} peers={[{ id: 'u2', name: 'Ada Moss', cursor: { x: 200, y: 120 } }]} />);
    expect(screen.getByText('Ada Moss')).toBeInTheDocument();
    const svg = document.querySelector('svg.strata-canvas__surface')!;
    vi.useFakeTimers();
    move(svg, 40, 60);
    act(() => { vi.advanceTimersByTime(150); });
    vi.useRealTimers();
    expect(onPresence).toHaveBeenLastCalledWith({ cursor: { x: 40, y: 60 }, selection: [] });
  });

  it('read-only: no toolbar, no edits from keys', () => {
    const { scene, root } = setup({ readOnly: true });
    scene.create({ type: 'sticky', x: 0, y: 0 });
    expect(screen.queryByRole('toolbar', { name: 'Tools' })).toBeNull();
    key(root, 'a', { metaKey: true, ctrlKey: true });
    key(root, 'Delete');
    expect(scene.size).toBe(1);
  });

  it('remote edits re-render', () => {
    const { doc, root } = setup();
    const other = new Y.Doc();
    Y.applyUpdate(other, Y.encodeStateAsUpdate(doc));
    const os = new DiagramScene(other);
    os.create({ type: 'sticky', x: 10, y: 10, text: 'from Ada' });
    act(() => { Y.applyUpdate(doc, Y.encodeStateAsUpdate(other, Y.encodeStateVector(doc))); });
    expect(root.textContent).toContain('from Ada');
  });
});

describe('fix pass (2026-11-14)', () => {
  it('Blank comes first and clears the template row without adding shapes', () => {
    const { scene } = setup();
    const cards = screen.getAllByRole('button').filter((b) => b.classList.contains('strata-canvas__template'));
    expect(cards[0]).toHaveTextContent('Blank');
    fireEvent.click(cards[0]);
    expect(screen.queryByText('Start with a template')).toBeNull();
    expect(scene.size).toBe(0);
  });

  it('undo and redo sit in the tools bar; tools show their key at rest', () => {
    const { root } = setup();
    const bar = screen.getByRole('toolbar', { name: 'Tools' });
    expect(bar.querySelector('button')).toHaveTextContent('Undo');
    const sticky = screen.getByRole('button', { name: 'Sticky note' });
    expect(sticky).toHaveAttribute('data-tip', 'Sticky note · S');
    expect(sticky.querySelector('.strata-canvas__key')).toHaveTextContent('S');
    expect(root.querySelector('.strata-canvas__corner--left')).toBeNull();
  });

  it('a dragged shape draws above every other shape while it moves, then goes back to its place', () => {
    const { scene, svg, root } = setup();
    let a = '';
    act(() => {
      a = scene.create({ type: 'geo', x: 0, y: 0, w: 100, h: 100 });
      scene.create({ type: 'geo', x: 300, y: 0, w: 100, h: 100 });
      scene.create({ type: 'sticky', x: 600, y: 0 });
    });
    scene.stopCapturing();
    const order = () => [...root.querySelectorAll('[data-shape]')].map((g) => g.getAttribute('data-shape'));
    const before = order();
    expect(before[0]).toBe(a);
    down(svg, 50, 50);
    move(svg, 60, 60);
    move(svg, 320, 60);
    expect(order().at(-1)).toBe(a);
    up(svg, 320, 60);
    expect(order()).toEqual(before);
  });

  it('a peer\'s name tag moves clear of the outline round what they have selected', () => {
    // No outline near: just under the arrow.
    expect(peerTagY({ x: 0, y: 0 }, 'Ines', [])).toBe(22);
    // The outline's bottom edge runs through the tag's band: the tag goes below it.
    const y = peerTagY({ x: 10, y: 10 }, 'Ines', [{ x: -20, y: -20, w: 200, h: 60 }]);
    expect(10 + y).toBeGreaterThanOrEqual(40 + 4);
  });

  it('a person is never the selection blue', () => {
    for (const id of ['u1', 'u2', 'usr-docs-ines', 'usr-e2e-0001', 'a', 'bb', 'ccc', 'dddd', 'eeeee']) expect(peerColor(id)).not.toBe('var(--chart-1)');
  });

  it('peer selections are outlined in that person\'s colour', () => {
    const doc = new Y.Doc();
    const scene = new DiagramScene(doc);
    scene.ensureInitialized();
    const id = scene.create({ type: 'sticky', x: 0, y: 0 });
    render(<DiagramCanvas scene={scene} label="B" initialCamera={CAM} peers={[{ id: 'u2', name: 'Ada Moss', cursor: { x: 5, y: 5 }, selection: [id] }]} />);
    const out = document.querySelector('.strata-canvas__peer-sel') as SVGRectElement;
    expect(out.style.stroke).toBe(peerColor('u2'));
  });

  it('a group moves under one box with handles, the section underneath lights up, and the notes drop into it', () => {
    const { scene, svg, root } = setup();
    const f = scene.create({ type: 'frame', x: 600, y: 0, w: 500, h: 400 });
    const a = scene.create({ type: 'sticky', x: 0, y: 0, w: 100, h: 100 });
    const b = scene.create({ type: 'sticky', x: 120, y: 0, w: 100, h: 100 });
    scene.stopCapturing();
    down(svg, 50, 50); up(svg, 50, 50);
    down(svg, 170, 50, { shiftKey: true }); up(svg, 170, 50, { shiftKey: true });
    down(svg, 50, 50); move(svg, 300, 100); move(svg, 750, 150);
    expect(root.querySelectorAll('.strata-canvas__selbox').length).toBe(1);
    expect(root.querySelectorAll('.strata-canvas__selitem').length).toBe(0);
    expect(root.querySelectorAll('.strata-canvas__handle').length).toBe(4);
    expect(root.querySelector('.strata-canvas__drop')).not.toBeNull();
    up(svg, 750, 150);
    expect(root.querySelector('.strata-canvas__drop')).toBeNull();
    expect(scene.get(a)?.parent).toBe(f);
    expect(scene.get(b)?.parent).toBe(f);
  });

  it('short sticky text is centred', () => {
    const { scene, root } = setup();
    act(() => { scene.create({ type: 'sticky', x: 0, y: 0, text: 'Hi' }); });
    const t = root.querySelector('.strata-canvas__text[data-type="sticky"]') as HTMLElement;
    expect(t.style.textAlign).toBe('center');
  });

  it('a sticky saved without an align centres too', () => {
    const { scene, root } = setup();
    act(() => { const id = scene.create({ type: 'sticky', x: 0, y: 0, text: 'Old' }); scene.update(id, { align: undefined }); });
    const t = root.querySelector('.strata-canvas__text[data-type="sticky"]') as HTMLElement;
    expect(t.style.textAlign).toBe('center');
    expect(t.dataset.align).toBe('middle');
  });
});

describe('sections, rotation and the place-holder', () => {
  it('a new section is called Section; an untitled one shows a muted placeholder', () => {
    const { scene, root } = setup();
    let id = '';
    act(() => { id = scene.create({ type: 'frame', x: 0, y: 40, w: 300, h: 200, text: '' }); });
    const chip = root.querySelector('.strata-canvas__frame-chip > span') as HTMLElement;
    expect(chip).toHaveTextContent('Section');
    expect(chip).toHaveAttribute('data-placeholder');
    act(() => { scene.update(id, { text: 'Ideas' }); });
    expect(root.querySelector('.strata-canvas__frame-chip > span')).not.toHaveAttribute('data-placeholder');
    expect(screen.getByRole('button', { name: 'Section' })).toHaveAttribute('data-tip', 'Section · F');
  });

  it('a double-click on the section name renames it; new sections are numbered', () => {
    const { scene, svg } = setup();
    act(() => { scene.create({ type: 'frame', x: 0, y: 40, w: 300, h: 200, text: 'Section 1' }); });
    fireEvent.doubleClick(svg, { clientX: 30, clientY: 60 });
    expect(screen.getByRole('textbox', { name: 'Section name' })).toBeInTheDocument();
    expect(scene.all().filter((s) => s.type === 'text')).toHaveLength(0);
    expect(nextSectionName(scene.all())).toBe('Section 2');
    expect(nextSectionName([])).toBe('Section 1');
  });

  it('a selected shape rotates from any of its four corners, and the top add handle has its own space', () => {
    const { scene, root, svg } = setup();
    let id = '';
    act(() => { id = scene.create({ type: 'geo', x: 100, y: 100, w: 100, h: 100 }); });
    scene.stopCapturing();
    down(svg, 150, 150); up(svg, 150, 150);
    const zones = root.querySelectorAll('[data-handle="rotate"]');
    expect(zones.length).toBe(4);
    const nw = zones[0] as SVGRectElement;
    // The zone sits outside the corner, never on the shape.
    expect(Number(nw.getAttribute('x')) + Number(nw.getAttribute('width'))).toBeLessThanOrEqual(-50);
    down(nw, 96, 96);
    move(svg, 200, 96);
    up(svg, 200, 96);
    expect(scene.get(id)!.rot).not.toBe(0);
  });

  it('CanvasNotice draws the title, the reason and the actions, and a spinner while busy', () => {
    const { rerender } = render(<CanvasNotice title="No access" description="Ask the owner." actions={<button type="button">Request access</button>} />);
    expect(screen.getByText('No access')).toBeInTheDocument();
    expect(screen.getByText('Ask the owner.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Request access' })).toBeInTheDocument();
    rerender(<CanvasNotice title="Opening the board…" busy />);
    expect(screen.getByRole('status')).toHaveTextContent('Opening the board…');
  });
});

describe('linked shapes open their link (2026-11-15)', () => {
  it('read-only: a double-click on a linked shape opens it; Enter on the selected one does too', () => {
    const onOpenRef = vi.fn();
    const { scene, svg, root } = setup({ readOnly: true, onOpenRef });
    scene.create({ type: 'geo', x: 0, y: 0, w: 100, h: 100, ref: 'iluisa:resource/ri.gitserver.repository.r1' });
    fireEvent.doubleClick(svg, { clientX: 50, clientY: 50 });
    expect(onOpenRef).toHaveBeenLastCalledWith('iluisa:resource/ri.gitserver.repository.r1');
    fireEvent.doubleClick(svg, { clientX: 500, clientY: 500 }); // empty board: nothing
    expect(onOpenRef).toHaveBeenCalledTimes(1);
    key(root, 'a', { metaKey: true, ctrlKey: true });
    key(root, 'Enter');
    expect(onOpenRef).toHaveBeenCalledTimes(2);
  });
  it('editing: Alt+Enter opens the selected shape\'s link; plain Enter still edits text', () => {
    const onOpenRef = vi.fn();
    const { scene, svg, root } = setup({ onOpenRef });
    scene.create({ type: 'geo', x: 0, y: 0, w: 100, h: 100, ref: 'https://example.com/spec' });
    scene.stopCapturing();
    down(svg, 50, 50); up(svg, 50, 50);
    key(root, 'Enter', { altKey: true });
    expect(onOpenRef).toHaveBeenLastCalledWith('https://example.com/spec');
    key(root, 'Escape');
    down(svg, 50, 50); up(svg, 50, 50);
    key(root, 'Enter');
    expect(onOpenRef).toHaveBeenCalledTimes(1);
  });
});

describe('the camera, steered and reported (follow the presenter, 2026-11-15)', () => {
  afterEach(() => document.documentElement.removeAttribute(MOTION_ATTR));
  /** The camera as drawn: `scale(z) translate(-x -y)` on the world group. */
  const drawn = (svg: SVGSVGElement): Camera => {
    const m = svg.querySelector('g')!.getAttribute('transform')!.match(/scale\(([-\d.e]+)\) translate\(([-\d.e]+) ([-\d.e]+)\)/)!;
    return { x: -Number(m[2]), y: -Number(m[3]), z: Number(m[1]) };
  };
  function board(props: { camera?: Camera; readOnly?: boolean } = {}) {
    const doc = new Y.Doc();
    const scene = new DiagramScene(doc, { captureTimeout: 0 });
    scene.ensureInitialized();
    const onCameraChange = vi.fn();
    const ui = (p: typeof props) => <DiagramCanvas scene={scene} label="Follow board" initialCamera={CAM} camera={p.camera} readOnly={p.readOnly} onCameraChange={onCameraChange} />;
    const utils = render(ui(props));
    const root = screen.getByRole('application', { name: 'Follow board' });
    const svg = root.querySelector('svg.strata-canvas__surface') as SVGSVGElement;
    return { scene, root, svg, onCameraChange, rerender: (p: typeof props) => utils.rerender(ui(p)) };
  }

  it('a given camera is the start, and a new one is applied; reduced motion jumps there in one step, reported as program', async () => {
    document.documentElement.setAttribute(MOTION_ATTR, 'reduce');
    const { svg, onCameraChange, rerender } = board({ camera: { x: 10, y: 20, z: 1 } });
    expect(drawn(svg)).toEqual({ x: 10, y: 20, z: 1 });
    rerender({ camera: { x: 300, y: -40, z: 2 } });
    // No easing: the very next render is already there.
    expect(drawn(svg)).toEqual({ x: 300, y: -40, z: 2 });
    await waitFor(() => expect(onCameraChange).toHaveBeenCalledWith({ x: 300, y: -40, z: 2 }, 'program'));
    expect(onCameraChange).toHaveBeenCalledTimes(1);
    // The same camera again (a new object) does not move or report.
    rerender({ camera: { x: 300, y: -40, z: 2 } });
    await act(async () => { await new Promise((r) => setTimeout(r, 30)); });
    expect(onCameraChange).toHaveBeenCalledTimes(1);
  });

  it('with motion on, the board eases to the camera; every report on the way is program', async () => {
    const { svg, onCameraChange, rerender } = board({ camera: { x: 0, y: 0, z: 1 } });
    rerender({ camera: { x: 400, y: 200, z: 1 } });
    await waitFor(() => expect(drawn(svg)).toEqual({ x: 400, y: 200, z: 1 }), { timeout: 2000 });
    await waitFor(() => expect(onCameraChange).toHaveBeenLastCalledWith({ x: 400, y: 200, z: 1 }, 'program'));
    expect(onCameraChange.mock.calls.every(([, source]) => source === 'program')).toBe(true);
  });

  it('the person\'s own pan and zoom are reported as user', async () => {
    const { svg, root, onCameraChange } = board();
    fireEvent.wheel(svg, { deltaX: 50, deltaY: 0 });
    await waitFor(() => expect(onCameraChange).toHaveBeenLastCalledWith({ x: 50, y: 0, z: 1 }, 'user'));
    key(root, '=', { metaKey: true, ctrlKey: true });
    // The zoom step eases; every frame of it is the person's own, and it lands on the step.
    await waitFor(() => expect(onCameraChange.mock.lastCall?.[0].z).toBeCloseTo(1.25));
    expect(onCameraChange.mock.calls.slice(1).every((c) => c[1] === 'user')).toBe(true);
  });

  it('read-only: a drag on the empty board pans (reported as user), the zoom buttons work, and nothing is edited', async () => {
    const { scene, svg, onCameraChange, rerender } = board({ readOnly: true, camera: { x: 0, y: 0, z: 1 } });
    scene.create({ type: 'sticky', x: 500, y: 500 });
    // A follower who stops following roams: the board leaves the presenter's camera.
    down(svg, 100, 100); move(svg, 60, 70); up(svg, 60, 70);
    expect(drawn(svg)).toEqual({ x: 40, y: 30, z: 1 });
    await waitFor(() => expect(onCameraChange).toHaveBeenLastCalledWith({ x: 40, y: 30, z: 1 }, 'user'));
    document.documentElement.setAttribute(MOTION_ATTR, 'reduce');
    fireEvent.click(screen.getByRole('button', { name: 'Zoom in' }));
    expect(drawn(svg).z).toBeCloseTo(1.25);
    expect(svg.querySelector('.strata-canvas__marquee')).toBeNull();
    expect(scene.size).toBe(1);
    expect(scene.all()[0]).toMatchObject({ x: 500, y: 500 });
    // Back to presenter: a new camera moves the board again.
    rerender({ readOnly: true, camera: { x: 7, y: 8, z: 1 } });
    expect(drawn(svg)).toEqual({ x: 7, y: 8, z: 1 });
  });
});

describe('diagrams basics (2026-11-16)', () => {
  const mod = { metaKey: true, ctrlKey: true };
  afterEach(() => { try { localStorage.clear(); } catch { /* none */ } });

  it('maps group, lock, find, minimap, align, distribute and tidy keys (Figma and FigJam)', () => {
    expect(resolveShortcut({ key: 'g', metaKey: true }, true)).toEqual({ kind: 'group' });
    expect(resolveShortcut({ key: 'G', metaKey: true, shiftKey: true }, true)).toEqual({ kind: 'ungroup' });
    expect(resolveShortcut({ key: 'L', ctrlKey: true, shiftKey: true }, false)).toEqual({ kind: 'lock' });
    expect(resolveShortcut({ key: 'f', metaKey: true }, true)).toEqual({ kind: 'find' });
    expect(resolveShortcut({ key: 'M', shiftKey: true }, true)).toEqual({ kind: 'minimap' });
    expect(resolveShortcut({ key: 'å', code: 'KeyA', altKey: true }, true)).toEqual({ kind: 'align', how: 'left' });
    expect(resolveShortcut({ key: 'Í', code: 'KeyV', altKey: true }, true)).toEqual({ kind: 'align', how: 'vcenter' });
    expect(resolveShortcut({ key: 'H', code: 'KeyH', altKey: true, shiftKey: true }, true)).toEqual({ kind: 'distribute', axis: 'x' });
    expect(resolveShortcut({ key: 'T', code: 'KeyT', altKey: true, shiftKey: true }, true)).toEqual({ kind: 'tidy' });
  });

  it('Mod+G groups: a click on one member selects the whole group; Mod+Shift+G ungroups', () => {
    const { scene, svg, root } = setup();
    const a = scene.create({ type: 'geo', x: 0, y: 0, w: 100, h: 100 });
    const b = scene.create({ type: 'geo', x: 200, y: 0, w: 100, h: 100 });
    const c = scene.create({ type: 'geo', x: 600, y: 0, w: 100, h: 100 });
    scene.stopCapturing();
    down(svg, 50, 50); up(svg, 50, 50);
    down(svg, 250, 50, { shiftKey: true }); up(svg, 250, 50, { shiftKey: true });
    key(root, 'g', mod);
    expect(scene.get(a)!.group).toBeTruthy();
    expect(scene.get(b)!.group).toBe(scene.get(a)!.group);
    expect(scene.get(c)!.group).toBeUndefined();
    key(root, 'Escape');
    down(svg, 50, 50); up(svg, 50, 50);
    expect(screen.getByRole('button', { name: 'Ungroup' })).toBeInTheDocument();
    // Dragging one member moves both.
    down(svg, 50, 50); move(svg, 60, 120); move(svg, 70, 150); up(svg, 70, 150);
    expect(scene.get(b)!.y).toBe(scene.get(a)!.y);
    expect(scene.get(a)!.y).not.toBe(0);
    key(root, 'g', { ...mod, shiftKey: true });
    expect(scene.get(a)!.group).toBeUndefined();
    expect(scene.get(b)!.group).toBeUndefined();
  });

  it('a locked shape cannot be moved, deleted or edited; its bar offers only Unlock', () => {
    const { scene, svg, root } = setup();
    const a = scene.create({ type: 'geo', x: 0, y: 0, w: 100, h: 100, text: 'Fixed' });
    scene.stopCapturing();
    down(svg, 50, 50); up(svg, 50, 50);
    key(root, 'L', { ...mod, shiftKey: true });
    expect(scene.get(a)!.locked).toBe(true);
    const bar = screen.getByRole('toolbar', { name: 'Selection' });
    expect(bar.querySelectorAll('button')).toHaveLength(1);
    expect(screen.getByRole('button', { name: 'Unlock' })).toBeInTheDocument();
    key(root, 'Delete');
    expect(scene.get(a)).toBeTruthy();
    down(svg, 50, 50); move(svg, 150, 150); up(svg, 150, 150);
    expect(scene.get(a)).toMatchObject({ x: 0, y: 0 });
    fireEvent.doubleClick(svg, { clientX: 50, clientY: 50 });
    expect(screen.queryByRole('textbox')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Unlock' }));
    expect(scene.get(a)!.locked).toBe(false);
  });

  it('the bar\'s Align menu lines the selection up in one undo step', () => {
    const { scene, svg, root } = setup();
    const a = scene.create({ type: 'geo', x: 40, y: 0, w: 100, h: 100 });
    const b = scene.create({ type: 'geo', x: 300, y: 200, w: 100, h: 100 });
    scene.stopCapturing();
    down(svg, 10, -50); move(svg, 500, 400); up(svg, 500, 400);
    fireEvent.click(screen.getByRole('button', { name: 'Align and arrange' }));
    const menu = screen.getByRole('menu', { name: 'Align and arrange' });
    expect(screen.getByRole('menuitem', { name: /Distribute across/ })).toBeDisabled();
    fireEvent.click(screen.getByRole('menuitem', { name: /Align left/ }));
    expect(menu).not.toBeInTheDocument();
    expect(scene.get(b)!.x).toBe(40);
    expect(scene.get(a)!.x).toBe(40);
    key(root, 'z', mod);
    expect(scene.get(b)!.x).toBe(300);
    // Alt+W aligns tops from the keyboard.
    key(root, '∑', { code: 'KeyW', altKey: true });
    expect(scene.get(b)!.y).toBe(0);
  });

  it('a shape added beside another goes to the nearest free spot on that side, never on top of a shape', () => {
    const doc = new Y.Doc();
    const scene = new DiagramScene(doc);
    scene.ensureInitialized();
    const s = scene.get(scene.create({ type: 'geo', x: 0, y: 0, w: 160, h: 96 }))!;
    expect(freeSlot(s, 'right', 80, scene.all())).toEqual({ x: 240, y: 0 });
    scene.create({ type: 'geo', x: 240, y: 0, w: 160, h: 96 });
    const next = freeSlot(s, 'right', 80, scene.all());
    expect(next.x).toBe(240);
    expect(next.y).not.toBe(0);
    expect(Math.abs(next.y)).toBeGreaterThanOrEqual(96);
  });

  it('the "+" beside a shape adds a connected shape in free space, already typing', () => {
    const { scene, svg, root } = setup();
    const a = scene.create({ type: 'geo', x: 0, y: 0, w: 160, h: 96 });
    const b = scene.create({ type: 'geo', x: 240, y: 0, w: 160, h: 96 });
    scene.stopCapturing();
    down(svg, 80, 48); up(svg, 80, 48);
    const plus = root.querySelector('[data-handle="add:right"]')!;
    down(plus, 188, 48); up(plus, 188, 48);
    expect(scene.size).toBe(4);
    const made = scene.all().find((x) => x.type === 'geo' && x.id !== a && x.id !== b)!;
    expect(made.x).toBe(240);
    expect(made.y).not.toBe(0);
    const c = scene.all().find((x) => x.type === 'connector')!;
    expect(isBound(c.from) && c.from.shape).toBe(a);
    expect(isBound(c.to) && c.to.shape).toBe(made.id);
    expect(screen.getByRole('textbox', { name: 'Text' })).toHaveFocus();
  });

  it('Mod+Enter while typing commits and starts the next note in one press, still typing', () => {
    const { scene, svg, root } = setup();
    key(root, 's');
    down(svg, 300, 300); up(svg, 300, 300);
    const first = scene.all()[0].id;
    fireEvent.change(screen.getByRole('textbox', { name: 'Text' }), { target: { value: 'One' } });
    fireEvent.keyDown(screen.getByRole('textbox', { name: 'Text' }), { key: 'Enter', ...mod });
    expect(scene.size).toBe(2);
    expect(scene.get(first)!.text).toBe('One');
    const ed = screen.getByRole('textbox', { name: 'Text' });
    expect(ed).toHaveValue('');
    fireEvent.change(ed, { target: { value: 'Two' } });
    const second = scene.all().find((x) => x.id !== first)!;
    expect(second.text).toBe('Two');
    expect(second.x).toBeGreaterThan(scene.get(first)!.x);
  });

  it('a note made and left empty is removed; keys typed in the editor never reach tools or the page', () => {
    const page = vi.fn();
    const { scene, svg, root } = setup();
    key(root, 's');
    down(svg, 300, 300); up(svg, 300, 300);
    window.addEventListener('keydown', page);
    try {
      const ed = screen.getByRole('textbox', { name: 'Text' });
      fireEvent.keyDown(ed, { key: 'c' });
      fireEvent.keyDown(ed, { key: 'r' });
      expect(page).not.toHaveBeenCalled();
      expect(screen.getByRole('button', { name: 'Select' })).toHaveAttribute('aria-pressed', 'true');
      fireEvent.blur(ed);
      expect(scene.size).toBe(0);
    } finally {
      window.removeEventListener('keydown', page);
    }
  });

  it('Mod+F finds text on the board: n of m, Enter steps, the match is selected, Esc closes', () => {
    const { scene, root } = setup();
    const a = scene.create({ type: 'sticky', x: 0, y: 0, text: 'Beta launch' });
    scene.create({ type: 'sticky', x: 0, y: 400, text: 'Alpha' });
    const c = scene.create({ type: 'geo', x: 400, y: 400, w: 160, h: 96, text: 'Ship BETA' });
    key(root, 'f', mod);
    const input = screen.getByRole('textbox', { name: 'Find on the board' });
    fireEvent.change(input, { target: { value: 'beta' } });
    expect(screen.getByText('1 of 2')).toBeInTheDocument();
    expect(screen.getByRole('toolbar', { name: 'Selection' })).toBeInTheDocument();
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(screen.getByText('2 of 2')).toBeInTheDocument();
    fireEvent.keyDown(input, { key: 'Enter', shiftKey: true });
    expect(screen.getByText('1 of 2')).toBeInTheDocument();
    fireEvent.change(input, { target: { value: 'gamma' } });
    expect(screen.getByText('No matches')).toBeInTheDocument();
    fireEvent.keyDown(input, { key: 'Escape' });
    expect(screen.queryByRole('search')).toBeNull();
    expect([a, c]).toHaveLength(2);
  });

  it('right-click opens shape actions on a shape and board actions on the paper; arrows walk the items', () => {
    const { scene, svg } = setup();
    const a = scene.create({ type: 'geo', x: 0, y: 0, w: 100, h: 100 });
    fireEvent.contextMenu(svg, { clientX: 50, clientY: 50 });
    const menu = screen.getByRole('menu', { name: 'Shape actions' });
    expect(document.activeElement).toBe(screen.getByRole('menuitem', { name: /Cut/ }));
    fireEvent.keyDown(menu, { key: 'ArrowDown' });
    expect(document.activeElement).toBe(screen.getByRole('menuitem', { name: /Copy/ }));
    fireEvent.click(screen.getByRole('menuitem', { name: /^Lock/ }));
    expect(scene.get(a)!.locked).toBe(true);
    expect(screen.queryByRole('menu')).toBeNull();
    fireEvent.contextMenu(svg, { clientX: 600, clientY: 600 });
    expect(screen.getByRole('menu', { name: 'Board actions' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('menuitem', { name: /Select all/ }));
    expect(screen.getByRole('toolbar', { name: 'Selection' })).toBeInTheDocument();
  });

  it('a wheel notch with Ctrl (pinch) zooms by about 10 %, not a jump', () => {
    const { svg } = setup();
    fireEvent.wheel(svg, { deltaY: -100, ctrlKey: true, clientX: 0, clientY: 0 });
    const z = Number(svg.querySelector('g')!.getAttribute('transform')!.match(/scale\(([-\d.e]+)\)/)![1]);
    expect(z).toBeCloseTo(Math.exp(0.1), 3);
  });

  it('the minimap toggles from the zoom corner and Shift+M, and is remembered', () => {
    const { root, unmount } = setup();
    expect(screen.queryByRole('img', { name: 'Minimap' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Minimap' }));
    expect(screen.getByRole('img', { name: 'Minimap' })).toBeInTheDocument();
    unmount();
    const again = setup();
    expect(screen.getByRole('img', { name: 'Minimap' })).toBeInTheDocument();
    key(again.root, 'M', { shiftKey: true });
    expect(screen.queryByRole('img', { name: 'Minimap' })).toBeNull();
    expect(root).toBeTruthy();
  });

  it('a pasted Mermaid flowchart becomes shapes and connectors, undone in one step', () => {
    const { scene, root } = setup();
    fireEvent.paste(root, { clipboardData: { getData: () => 'flowchart LR\n  A[Start] --> B{Ready?}\n  B -->|yes| C[Ship]', files: [] } });
    const all = scene.all();
    expect(all.filter((x) => x.type === 'geo').map((x) => x.text).sort()).toEqual(['Ready?', 'Ship', 'Start']);
    expect(all.filter((x) => x.type === 'connector')).toHaveLength(2);
    expect(screen.getByRole('status')).toHaveTextContent(/Imported a flowchart/);
    key(root, 'z', mod);
    expect(scene.size).toBe(0);
  });

  it('a connector label wraps onto more lines instead of being cut', () => {
    expect(labelBox('yes').h).toBe(28);
    const long = labelBox('only when the reviewer has signed off and the build is green');
    expect(long.w).toBeLessThanOrEqual(240);
    expect(long.h).toBeGreaterThan(28);
    // A short connector wraps it narrower (never under 80), taller instead.
    const short = labelBox('only when the reviewer has signed off and the build is green', 100);
    expect(short.w).toBe(100);
    expect(short.h).toBeGreaterThan(long.h);
  });

  it('far out, words are not drawn; zoomed back in, they are', () => {
    const doc = new Y.Doc();
    const scene = new DiagramScene(doc, { captureTimeout: 0 });
    scene.ensureInitialized();
    scene.create({ type: 'geo', x: 0, y: 0, w: 160, h: 96, text: 'Far away' });
    const { rerender } = render(<DiagramCanvas scene={scene} label="Far" initialCamera={CAM} camera={{ x: 0, y: 0, z: 0.1 }} />);
    expect(screen.queryByText('Far away')).toBeNull();
    document.documentElement.setAttribute(MOTION_ATTR, 'reduce');
    rerender(<DiagramCanvas scene={scene} label="Far" initialCamera={CAM} camera={{ x: 0, y: 0, z: 1 }} />);
    expect(screen.getByText('Far away')).toBeInTheDocument();
    document.documentElement.removeAttribute(MOTION_ATTR);
  });

  it('a shape placed with a click opens its label editor; left empty, it is kept', () => {
    const { scene, root, svg } = setup();
    key(root, 'r');
    down(svg, 300, 300); up(svg, 300, 300);
    const ed = screen.getByRole('textbox', { name: 'Text' });
    fireEvent.change(ed, { target: { value: 'Start' } });
    expect(scene.all()[0]).toMatchObject({ type: 'geo', text: 'Start' });
    fireEvent.blur(ed);
    key(root, 'o');
    down(svg, 600, 300); up(svg, 600, 300);
    fireEvent.blur(screen.getByRole('textbox', { name: 'Text' }));
    expect(scene.size).toBe(2);
  });
});
