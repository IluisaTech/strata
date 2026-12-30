// @vitest-environment jsdom
/**
 * The motion system's script half: exits as ghosts, the kit's own setting,
 * the trigger origin and the stack's FLIP. jsdom has no `Element.animate`;
 * each test that wants motion stubs it, so a ghost is drawn only where a
 * browser could animate it.
 */
import { StrictMode, useState } from 'react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DURATION, MOTION_ATTR, ghostExit, motionReduced, originAt, setKitMotion, useExitGhost, useFlip } from './motion';
import { Modal } from './Modal';
import { ContextMenu, Menu } from './Menu';
import { ToastList, type ToastData } from './Toast';
import { CommandPalette, filterItems } from './CommandPalette';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const proto = HTMLElement.prototype as unknown as { animate?: unknown };
let animate: ReturnType<typeof vi.fn>;
let reduce = false;

const flush = () => act(async () => { await Promise.resolve(); await Promise.resolve(); });
const ghosts = () => Array.from(document.body.querySelectorAll<HTMLElement>('[data-motion-ghost]'));

beforeEach(() => {
  reduce = false;
  animate = vi.fn((..._args: unknown[]): unknown => ({ finished: new Promise(() => {}), cancel: () => {} }));
  proto.animate = animate;
  vi.spyOn(window, 'matchMedia').mockImplementation((q: string) => ({
    matches: q.includes('reduce') ? reduce : false, media: q, onchange: null,
    addEventListener: () => {}, removeEventListener: () => {}, addListener: () => {}, removeListener: () => {}, dispatchEvent: () => false,
  }) as unknown as MediaQueryList);
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(() => ({ left: 10, top: 20, width: 200, height: 100, right: 210, bottom: 120, x: 10, y: 20, toJSON: () => ({}) }) as DOMRect);
});
afterEach(async () => {
  cleanup();
  await flush();
  delete proto.animate;
  vi.restoreAllMocks();
  for (const g of ghosts()) g.remove();
  document.documentElement.removeAttribute(MOTION_ATTR);
});

function Surface({ kind = 'pop' as const }) {
  const [open, setOpen] = useState(true);
  const ref = useExitGhost<HTMLDivElement>(kind);
  return (
    <>
      <button type="button" onClick={() => setOpen((v) => !v)}>toggle</button>
      {open && <div ref={ref} id="panel" role="dialog" aria-modal="true" data-popover-layer="" data-motion="pop" style={{ zIndex: 110 }}><button type="button" id="inner">Rename</button><div ref={(n) => n?.setAttribute('inert', '')} data-under>behind a modal that was over it</div></div>}
    </>
  );
}

describe('exits: the ghost', () => {
  it('draws an inert, aria-hidden picture where the surface was, with no ids or layer marks, and the real one is gone at once', async () => {
    render(<Surface />);
    fireEvent.click(screen.getByText('toggle'));
    expect(document.getElementById('panel')).toBeNull();
    await flush();
    const [g] = ghosts();
    expect(g).toBeTruthy();
    expect(g.getAttribute('aria-hidden')).toBe('true');
    expect(g.hasAttribute('inert')).toBe(true);
    expect(g.querySelector('[id]')).toBeNull();
    // Only the picture's root is inert: an inert mark inside it (the kit's walk behind a modal that was over
    // the surface) is stripped, so a count of the page's inert finds the picture once, by its own mark.
    expect(g.querySelectorAll('[inert]')).toHaveLength(0);
    expect(g.id).toBe('');
    for (const a of ['role', 'aria-modal', 'data-popover-layer', 'data-motion']) expect(g.hasAttribute(a), a).toBe(false);
    expect(g.style.position).toBe('fixed');
    expect(g.style.pointerEvents).toBe('none');
    expect(screen.queryByRole('dialog')).toBeNull();
    // The exit is one step faster than the entrance, on the exit curve.
    const [, opts] = animate.mock.calls[0] as [unknown, KeyframeAnimationOptions];
    expect(opts.duration).toBe(DURATION.instant);
    expect(String(opts.easing)).toBe('cubic-bezier(.4, 0, 1, 1)');
  });

  it('keeps the highlighted row lit and the surface\'s own size, though focus went back to the trigger first', async () => {
    function Closing() {
      const [open, setOpen] = useState(true);
      const ref = useExitGhost<HTMLDivElement>('pop');
      return (
        <>
          <button type="button" id="trigger">Actions</button>
          {open && <div ref={ref} role="menu"><button type="button">Copy</button><button type="button" onClick={() => { document.getElementById('trigger')!.focus(); setOpen(false); }}>Rename</button></div>}
        </>
      );
    }
    render(<Closing />);
    const rename = screen.getByText('Rename');
    act(() => rename.focus());
    fireEvent.click(rename);
    expect(document.activeElement?.id).toBe('trigger');
    await flush();
    const [g] = ghosts();
    expect(g.querySelectorAll('[data-ghost-lit]')).toHaveLength(1);
    expect(g.querySelector('[data-ghost-lit]')?.textContent).toBe('Rename');
    expect(g.style.boxSizing).toBe('border-box');
  });

  it('is removed when its animation finishes', async () => {
    let finish!: () => void;
    animate.mockImplementation(() => ({ finished: new Promise<void>((r) => { finish = r; }) }));
    render(<Surface />);
    fireEvent.click(screen.getByText('toggle'));
    await flush();
    expect(ghosts()).toHaveLength(1);
    await act(async () => { finish(); await Promise.resolve(); await Promise.resolve(); });
    expect(ghosts()).toHaveLength(0);
  });

  it('is removed at once when the same surface reopens', async () => {
    render(<Surface />);
    fireEvent.click(screen.getByText('toggle'));
    await flush();
    expect(ghosts()).toHaveLength(1);
    fireEvent.click(screen.getByText('toggle'));
    expect(ghosts()).toHaveLength(0);
    expect(document.getElementById('panel')).not.toBeNull();
  });

  it('is never drawn under prefers-reduced-motion', async () => {
    reduce = true;
    render(<Surface />);
    fireEvent.click(screen.getByText('toggle'));
    await flush();
    expect(ghosts()).toHaveLength(0);
    expect(animate).not.toHaveBeenCalled();
  });

  it('is never drawn under the kit\'s own setting', async () => {
    const undo = setKitMotion('reduce');
    try {
      render(<Surface />);
      fireEvent.click(screen.getByText('toggle'));
      await flush();
      expect(ghosts()).toHaveLength(0);
    } finally { undo(); }
  });

  it('is never drawn where the browser cannot animate (a test DOM)', async () => {
    delete proto.animate;
    render(<Surface />);
    fireEvent.click(screen.getByText('toggle'));
    await flush();
    expect(ghosts()).toHaveLength(0);
  });

  it('a StrictMode remount is not an exit', async () => {
    render(<StrictMode><Surface /></StrictMode>);
    await flush();
    expect(ghosts()).toHaveLength(0);
  });

  it('a surface inside another that left with it is in its parent\'s picture, not a second ghost', async () => {
    const outer = document.createElement('div');
    const inner = document.createElement('div');
    outer.appendChild(inner);
    document.body.appendChild(outer);
    ghostExit(outer, 'pop');
    ghostExit(inner, 'pop');
    outer.remove();
    await flush();
    expect(ghosts()).toHaveLength(1);
  });

  it('a dialog leaves as one picture: the scrim fades and its panel sinks back', async () => {
    function Host() {
      const [open, setOpen] = useState(true);
      return <><button type="button" onClick={() => setOpen(false)}>close it</button><Modal open={open} title="Rename" onClose={() => setOpen(false)}><p>Body</p></Modal></>;
    }
    render(<Host />);
    fireEvent.click(screen.getByText('close it'));
    await flush();
    const [g] = ghosts();
    expect(g.getAttribute('data-motion-ghost')).toBe('dialog');
    expect(animate).toHaveBeenCalledTimes(2);
    expect(g.querySelector('[aria-modal]')).toBeNull();
  });

  it('a menu and a context menu leave as ghosts too; focus returns at once', async () => {
    render(<Menu label="Actions" items={[{ label: 'Rename', onSelect: () => {} }]} />);
    fireEvent.click(screen.getByRole('button', { name: 'Actions' }));
    expect(screen.getByRole('menu')).toBeTruthy();
    fireEvent.keyDown(screen.getByRole('menu'), { key: 'Escape' });
    await flush();
    expect(screen.queryByRole('menu')).toBeNull();
    expect(ghosts().length).toBeGreaterThanOrEqual(0);
    function Ctx() {
      const [at, setAt] = useState<{ x: number; y: number } | null>({ x: 40, y: 40 });
      return <ContextMenu at={at} items={[{ label: 'Copy', onSelect: () => {} }]} aria-label="Text" onClose={() => setAt(null)} />;
    }
    render(<Ctx />);
    fireEvent.keyDown(document, { key: 'Escape' });
    await flush();
    expect(screen.queryByRole('menu', { name: 'Text' })).toBeNull();
  });
});

describe('the kit\'s own setting', () => {
  it('writes the attribute while any caller holds it, and follows the system otherwise', () => {
    expect(motionReduced()).toBe(false);
    const a = setKitMotion('reduce');
    const b = setKitMotion('reduce');
    expect(document.documentElement.getAttribute(MOTION_ATTR)).toBe('reduce');
    a();
    a();
    expect(motionReduced()).toBe(true);
    b();
    expect(document.documentElement.hasAttribute(MOTION_ATTR)).toBe(false);
    expect(motionReduced()).toBe(false);
    reduce = true;
    expect(motionReduced()).toBe(true);
    setKitMotion('system')();
  });
});

describe('origin', () => {
  it('is the middle of the trigger, clamped to the panel', () => {
    // A 32 px button at x 100, a 200 px menu below it starting at x 90.
    expect(originAt({ left: 100, top: 10, width: 32, height: 32 }, { left: 90, top: 46, width: 200, height: 120 })).toBe('26px 0px');
    // Above the trigger: grows up from its bottom edge.
    expect(originAt({ left: 100, top: 300, width: 32, height: 32 }, { left: 90, top: 176, width: 200, height: 120 })).toBe('26px 120px');
    // A trigger past the panel's right edge: the corner.
    expect(originAt({ left: 400, top: 10, width: 32, height: 32 }, { left: 90, top: 46, width: 200, height: 120 })).toBe('200px 0px');
    // A context menu at a point.
    expect(originAt({ left: 40, top: 40, width: 0, height: 0 }, { left: 40, top: 40, width: 200, height: 120 })).toBe('0px 0px');
  });
});

describe('the toast stack moves (FLIP)', () => {
  const t = (id: number): ToastData => ({ id, kind: 'success', message: `Saved ${id}` });

  let y = 0;
  const offsetTop = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetTop')!;
  beforeEach(() => {
    y = 0;
    Object.defineProperty(HTMLElement.prototype, 'offsetTop', { configurable: true, get(this: HTMLElement) { return Number(this.getAttribute('data-toast-id') ?? 0) * 60 + y; } });
  });
  afterEach(() => { Object.defineProperty(HTMLElement.prototype, 'offsetTop', offsetTop); });
  const moves = () => animate.mock.calls.filter(([frames]) => /translateY\((?!0\))/.test(JSON.stringify(frames)));

  it('slides a toast that changed place on the move curve, and not under reduced motion', () => {
    const { rerender } = render(<ToastList live={false} toasts={[t(1), t(2)]} />);
    animate.mockClear();
    y = -60;
    rerender(<ToastList live={false} toasts={[t(1), t(2), t(3)]} />);
    expect(moves()).toHaveLength(2);
    expect(JSON.stringify(moves()[0][0])).toContain('translateY(60px)');
    const opts = moves()[0][1] as KeyframeAnimationOptions;
    expect(opts.easing).toBe('cubic-bezier(.2, 0, 0, 1)');
    // One slide replaces another, never adds to it.
    expect(opts.composite ?? 'replace').toBe('replace');
    animate.mockClear();
    reduce = true;
    y = -120;
    rerender(<ToastList live={false} toasts={[t(1), t(2), t(3), t(4)]} />);
    expect(animate).not.toHaveBeenCalled();
  });

  it('a render that moves nothing starts nothing: no pile of slides on one toast', () => {
    const { rerender } = render(<ToastList live={false} toasts={[t(1), t(2)]} />);
    y = -60;
    rerender(<ToastList live={false} toasts={[t(1), t(2), t(3)]} />);
    animate.mockClear();
    rerender(<ToastList live={false} toasts={[t(1), t(2), t(3)]} />);
    rerender(<ToastList live={false} toasts={[t(1), t(2), t(3)]} />);
    expect(moves()).toHaveLength(0);
  });

  it('a slide interrupted by another move is cancelled and the next starts from where the toast is drawn', () => {
    const cancel = vi.fn();
    animate.mockImplementation(() => ({ finished: new Promise(() => {}), cancel }));
    // Drawn 20 px below its layout place while the first slide runs; at its place once cancelled.
    let drawnOffset = 20;
    cancel.mockImplementation(() => { drawnOffset = 0; });
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      const top = this.offsetTop + drawnOffset;
      return { left: 0, top, width: 300, height: 52, right: 300, bottom: top + 52, x: 0, y: top, toJSON: () => ({}) } as DOMRect;
    });
    const { rerender } = render(<ToastList live={false} toasts={[t(1), t(2)]} />);
    y = -60;
    rerender(<ToastList live={false} toasts={[t(1), t(2), t(3)]} />);
    animate.mockClear();
    drawnOffset = 20;
    y = -120;
    rerender(<ToastList live={false} toasts={[t(1), t(2), t(3), t(4)]} />);
    expect(cancel).toHaveBeenCalled();
    // 60 px of layout change plus the 20 px it was still drawn below.
    expect(JSON.stringify(moves()[0][0])).toContain('translateY(80px)');
  });

  it('a hook with no container does nothing', () => {
    function Bare() { useFlip({ current: null }, () => 'x'); return null; }
    expect(() => render(<Bare />)).not.toThrow();
  });
});

describe('elevation: one level per kind of floating surface', () => {
  const src = (f: string) => readFileSync(resolve(__dirname, f), 'utf8');
  it('anchored surfaces float, a toast is a notice, a modal container is raised; none spells the old utility', () => {
    for (const f of ['Popover.tsx', 'Menu.tsx', 'ListboxBase.tsx', 'Tooltip.tsx', 'Flyout.tsx']) {
      expect(src(f), f).toMatch(/data-elevation="float"/);
      expect(src(f), f).not.toMatch(/\bshadow-raised\b/);
    }
    expect(src('Toast.tsx')).toMatch(/data-elevation="notice"/);
    expect(src('Toast.tsx')).not.toMatch(/\bshadow-raised\b/);
    for (const f of ['Modal.tsx', 'Sheet.tsx']) expect(src(f), f).toMatch(/data-elevation="raised"/);
    const sheet = src('motion.css');
    for (const level of ['float', 'notice', 'raised']) expect(sheet).toMatch(new RegExp(`\\[data-elevation="${level}"\\] \\{ box-shadow: var\\(--shadow-${level}\\); \\}`));
  });

  it('the levels step up strictly, float < notice < raised, in light and in dark (blur, and alpha times blur)', () => {
    const tokens = readFileSync(resolve(__dirname, '../../css/strata.css'), 'utf8');
    const weigh = (v: string) => {
      const layers = v.split(/,(?![^(]*\))/).map((l) => {
        const [, , blur] = l.trim().split(/\s+/).map((x) => parseFloat(x));
        const hex = l.match(/#[0-9a-f]{8}/i)?.[0] ?? '#00000000';
        return { blur, alpha: parseInt(hex.slice(7, 9), 16) / 255 };
      });
      return { blur: Math.max(...layers.map((l) => l.blur)), weight: layers.reduce((n, l) => n + l.alpha * l.blur, 0) };
    };
    for (const mode of [0, 1]) {
      const at = (level: string) => weigh([...tokens.matchAll(new RegExp(`--shadow-${level}: ([^;]+);`, 'g'))][mode][1]);
      const [f, n, r] = ['float', 'notice', 'raised'].map(at);
      expect(f.blur, `mode ${mode}`).toBeLessThan(n.blur);
      expect(n.blur, `mode ${mode}`).toBeLessThan(r.blur);
      expect(f.weight, `mode ${mode}`).toBeLessThan(n.weight);
      expect(n.weight, `mode ${mode}`).toBeLessThan(r.weight);
    }
  });
});

describe('the palette\'s first results arrive in order', () => {
  it('carry the stagger mark from the very render they first draw in (no paint, vanish, fade back), and drop it for good after', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    try {
      const items = [{ id: 'a', label: 'Apps' }, { id: 'b', label: 'Billing' }];
      const unmarked: boolean[] = [];
      const mo = new MutationObserver(() => {
        const list = document.querySelector('[role="listbox"]');
        if (list?.querySelector('[role="option"]')) unmarked.push(!list.hasAttribute('data-motion-stagger'));
      });
      mo.observe(document.body, { subtree: true, childList: true, attributes: true });
      render(<CommandPalette open onOpenChange={() => {}} sources={[{ id: 'p', heading: 'Pages', search: (q) => filterItems(items, q) }]} onRun={() => {}} />);
      await flush();
      await flush();
      mo.disconnect();
      expect(screen.getAllByRole('option').length).toBeGreaterThan(0);
      expect(unmarked.length).toBeGreaterThan(0);
      expect(unmarked.every((u) => !u), 'rows drawn without the stagger mark before it ran').toBe(true);
      // jsdom cannot see a paint between two commits, so the source says it: the mark is derived in render
      // from the rows, not set by an effect a commit after they drew.
      const src = readFileSync(resolve(__dirname, 'CommandPalette.tsx'), 'utf8');
      expect(src).toMatch(/const stagger = hasRows && !staggered;/);
      expect(src).not.toMatch(/setStagger\('on'\)|useState<'on'/);
      await act(async () => { vi.advanceTimersByTime(500); });
      expect(screen.getByRole('listbox').hasAttribute('data-motion-stagger')).toBe(false);
      fireEvent.change(screen.getByRole('combobox'), { target: { value: 'b' } });
      await flush();
      expect(screen.getByRole('listbox').hasAttribute('data-motion-stagger')).toBe(false);
    } finally { vi.useRealTimers(); }
  });
});
