// @vitest-environment jsdom
/**
 * Smooth state changes: the one moving indicator (`useIndicator`) under
 * SegmentedControl and Tabs, a section's height (`flowHeight`, Disclosure,
 * SectionDisclosure), a figure that ticks (`useValueTick`, StatTile), and the
 * sheet's transitions for a switch thumb, a check mark and a bar's value. jsdom
 * has no layout and no `Element.animate`: boxes are stubbed per element (each
 * item 100 px wide, in order, or mirrored for right to left) and `animate` is a
 * spy.
 */
import { useRef, useState, type ReactElement } from 'react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { DURATION, EASE, MOTION_ATTR, flowHeight, layoutBox, useIndicator } from './motion';
import { SegmentedControl } from './SegmentedControl';
import { Tabs } from './Tabs';
import { Disclosure } from './Meta';
import { SectionDisclosure } from './SectionDisclosure';
import { StatTile } from './StatTile';
import { Checkbox, Radio, Switch } from './Field';
import { Progress } from './Progress';

const proto = HTMLElement.prototype as unknown as { animate?: unknown };
let animate: ReturnType<typeof vi.fn>;
let cancels: number;
/** The element each `animate` call was made on, by call. */
let ctx: unknown[] = [];
let rtl = false;
let drawnLeft: number | null = null;

const rect = (left: number, top: number, width: number, height: number) =>
  ({ left, top, width, height, right: left + width, bottom: top + height, x: left, y: top, toJSON: () => ({}) }) as DOMRect;

beforeEach(() => {
  rtl = false;
  drawnLeft = null;
  cancels = 0;
  ctx = [];
  animate = vi.fn((..._args: unknown[]): unknown => ({ finished: new Promise(() => {}), cancel: () => { cancels += 1; } }));
  proto.animate = function (this: HTMLElement, ...args: unknown[]) { ctx.push(this); return animate(...args); };
  vi.spyOn(window, 'matchMedia').mockImplementation((q: string) => ({
    matches: false, media: q, onchange: null,
    addEventListener: () => {}, removeEventListener: () => {}, addListener: () => {}, removeListener: () => {}, dispatchEvent: () => false,
  }) as unknown as MediaQueryList);
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
    if (this.hasAttribute('data-motion-indicator')) return rect(drawnLeft ?? 0, 0, 100, 24);
    const items = this.parentElement ? Array.from(this.parentElement.children).filter((c) => c.matches('[data-segment], [role="tab"]')) : [];
    const i = items.indexOf(this);
    if (i >= 0) return rect((rtl ? items.length - 1 - i : i) * 100, 0, 100, 24);
    // A section is taller open than closed.
    if (this instanceof HTMLDetailsElement) return rect(0, 0, 300, this.open ? 80 : 24);
    if (this.matches('[data-section-disclosure]')) return rect(0, 0, 300, this.querySelector(':scope > [id]:not([hidden]) p') ? 80 : 24);
    return rect(0, 0, 300, 24);
  });
});
afterEach(() => {
  cleanup();
  delete proto.animate;
  vi.restoreAllMocks();
  document.documentElement.removeAttribute(MOTION_ATTR);
});

const SEGS = [{ value: 'a', label: 'One' }, { value: 'b', label: 'Two' }, { value: 'c', label: 'Three' }] as const;
function Seg() {
  const [v, setV] = useState<'a' | 'b' | 'c'>('a');
  return <SegmentedControl label="View" value={v} onChange={setV} segments={SEGS.map((s) => ({ ...s }))} />;
}

/** The slides started on a moving indicator: their first keyframe's transform. */
const slides = () => animate.mock.calls
  .filter((c) => (ctx[animate.mock.calls.indexOf(c)] as HTMLElement)?.hasAttribute?.('data-motion-indicator'))
  .map((c) => (c[0] as Keyframe[])[0].transform as string);

/**
 * The detector a snapping segment fails: picking another segment draws one
 * moving element that slides from the old segment, on the move curve and the
 * standard duration, and holds the new segment's own fill off while it does.
 */
function sweeps(ui: () => ReactElement, pick: string): string[] {
  render(ui());
  const before = animate.mock.calls.length;
  fireEvent.click(screen.getByRole('radio', { name: pick }));
  const problems: string[] = [];
  const span = document.querySelector('[data-motion-indicator]');
  if (!span) problems.push('no moving indicator was drawn: the selection snapped');
  const call = animate.mock.calls.slice(before).find((_, k) => ctx[before + k] === span);
  if (!call) problems.push('the indicator did not animate');
  else {
    const opts = call[1] as KeyframeAnimationOptions;
    if (opts.duration !== DURATION.standard || opts.easing !== EASE.move) problems.push(`not on the tokens (${opts.duration} ${opts.easing})`);
    if ((call[0] as Keyframe[])[1].transform !== 'none') problems.push('does not land on the item');
  }
  if (!document.querySelector('[data-indicator-target="fill"][aria-checked="true"]')) problems.push('the new segment draws its own fill under the slide');
  return problems;
}

describe('the moving indicator: SegmentedControl', () => {
  it('no slide on first paint', () => {
    render(<Seg />);
    expect(document.querySelector('[data-motion-indicator]')).toBeNull();
    expect(animate).not.toHaveBeenCalled();
  });

  it('the pill slides from the old segment to the new, by transform, on the move curve; the new segment\'s fill waits', () => {
    expect(sweeps(() => <Seg />, 'Three')).toEqual([]);
    const span = document.querySelector<HTMLElement>('[data-motion-indicator]')!;
    expect(span.getAttribute('aria-hidden')).toBe('true');
    expect(span.style.left).toBe('200px');
    // From segment 1 (x 0) to segment 3 (x 200): starts 200 px back, at the same size.
    expect(slides()[0]).toBe('translate(-200px, 0px) scale(1, 1)');
    // The host holds it under the items.
    expect(span.style.zIndex).toBe('-1');
    expect(span.parentElement?.getAttribute('role')).toBe('radiogroup');
  });

  it('planted: a segment that snaps without the indicator is caught', () => {
    function Snapping() {
      const [v, setV] = useState('a');
      return (
        <div role="radiogroup" aria-label="View">
          {SEGS.map((s) => <button key={s.value} type="button" role="radio" data-segment aria-checked={v === s.value} onClick={() => setV(s.value)}>{s.label}</button>)}
        </div>
      );
    }
    expect(sweeps(() => <Snapping />, 'Three')).toContain('no moving indicator was drawn: the selection snapped');
  });

  it('planted: SegmentedControl without its useIndicator call is caught in its source', () => {
    const src = readFileSync(resolve(__dirname, 'SegmentedControl.tsx'), 'utf8');
    const wired = (s: string) => /useIndicator\(groupRef, '\[data-segment-selected\]', value, 'fill'\)/.test(s);
    expect(wired(src)).toBe(true);
    expect(wired(src.replace(/useIndicator\([^)]*\);/, ''))).toBe(false);
  });

  it('rapid picks retarget from where the pill is drawn, replacing the running slide (no queue)', () => {
    render(<Seg />);
    fireEvent.click(screen.getByRole('radio', { name: 'Three' }));
    // Mid-slide, the pill is drawn at x 120.
    drawnLeft = 120;
    fireEvent.click(screen.getByRole('radio', { name: 'Two' }));
    expect(cancels).toBeGreaterThan(0);
    expect(document.querySelectorAll('[data-motion-indicator]')).toHaveLength(1);
    // To segment 2 (x 100) from x 120: 20 px ahead, not from segment 3's slot (100 px).
    expect(slides().at(-1)).toBe('translate(20px, 0px) scale(1, 1)');
  });

  it('right to left: the slide follows the measured places', () => {
    rtl = true;
    render(<Seg />);
    fireEvent.click(screen.getByRole('radio', { name: 'Three' }));
    // Mirrored: segment 1 is at x 200, segment 3 at x 0, so the pill comes from the right.
    expect(slides()[0]).toBe('translate(200px, 0px) scale(1, 1)');
  });

  it('motion off (the kit\'s setting): nothing slides, the selection changes at once', () => {
    document.documentElement.setAttribute(MOTION_ATTR, 'reduce');
    render(<Seg />);
    fireEvent.click(screen.getByRole('radio', { name: 'Three' }));
    expect(document.querySelector('[data-motion-indicator]')).toBeNull();
    expect(screen.getByRole('radio', { name: 'Three' }).getAttribute('aria-checked')).toBe('true');
  });

  it('a slide that lands removes its element and gives the segment its own fill back', async () => {
    let land: () => void = () => {};
    animate.mockImplementation(() => ({ finished: new Promise<void>((r) => { land = r; }), cancel: () => {} }));
    render(<Seg />);
    fireEvent.click(screen.getByRole('radio', { name: 'Two' }));
    expect(document.querySelector('[data-indicator-target]')).not.toBeNull();
    await act(async () => { land(); await Promise.resolve(); await Promise.resolve(); });
    expect(document.querySelector('[data-motion-indicator]')).toBeNull();
    expect(document.querySelector('[data-indicator-target]')).toBeNull();
    expect(document.querySelector('[data-indicator-moving]')).toBeNull();
  });
});

describe('the moving indicator: Tabs', () => {
  function T() {
    const [v, setV] = useState('a');
    return <Tabs label="Sections" value={v} onChange={setV} tabs={[{ value: 'a', label: 'One' }, { value: 'b', label: 'Two' }, { value: 'c', label: 'Three' }]} />;
  }
  it('the underline sweeps to the new tab: a strip at the tab\'s foot, the tab\'s own border held off', () => {
    render(<T />);
    fireEvent.click(screen.getByRole('tab', { name: 'Two' }));
    const span = document.querySelector<HTMLElement>('[data-motion-indicator="underline"]');
    expect(span).not.toBeNull();
    expect(span!.parentElement?.getAttribute('role')).toBe('tablist');
    expect(screen.getByRole('tab', { name: 'Two' }).getAttribute('data-indicator-target')).toBe('underline');
    expect(slides()[0]).toBe('translate(-100px, 0px) scale(1, 1)');
  });
});

describe('a section\'s height (flowHeight)', () => {
  it('eases from the old height to the new, clipped, on the move curve; nothing under reduced motion', () => {
    const el = document.createElement('div');
    document.body.appendChild(el);
    expect(flowHeight(el, 40)).toBe(true);
    const [frames, opts] = animate.mock.calls.at(-1) as [Keyframe[], KeyframeAnimationOptions];
    expect(frames[0]).toMatchObject({ height: '40px', overflow: 'clip' });
    expect(frames[1]).toMatchObject({ height: '24px' });
    expect(opts).toMatchObject({ duration: DURATION.standard, easing: EASE.move });
    document.documentElement.setAttribute(MOTION_ATTR, 'reduce');
    expect(flowHeight(el, 40)).toBe(false);
    el.remove();
  });

  it('Disclosure: opening sets open at once and eases the height; closing keeps it open until the height lands', async () => {
    let land: () => void = () => {};
    animate.mockImplementation(() => ({ finished: new Promise<void>((r) => { land = r; }), cancel: () => {} }));
    render(<Disclosure summary="More">Body text</Disclosure>);
    const details = document.querySelector('details')!;
    fireEvent.click(screen.getByText('More'));
    expect(details.open).toBe(true);
    expect(ctx.at(-1)).toBe(details);
    await act(async () => { land(); await Promise.resolve(); await Promise.resolve(); });
    fireEvent.click(screen.getByText('More'));
    // Still open, clipped, while it closes; closed when the height lands.
    expect(details.open).toBe(true);
    await act(async () => { land(); await Promise.resolve(); await Promise.resolve(); });
    expect(details.open).toBe(false);
  });

  it('SectionDisclosure: a press eases the section\'s height, and a closing body leaves an inert picture inside it', async () => {
    let land: () => void = () => {};
    animate.mockImplementation(() => ({ finished: new Promise<void>((r) => { land = r; }), cancel: () => {} }));
    render(<SectionDisclosure title="Advanced"><p>Inside</p></SectionDisclosure>);
    const section = document.querySelector<HTMLElement>('[data-section-disclosure]')!;
    fireEvent.click(screen.getByRole('button', { name: 'Advanced' }));
    expect(ctx).toContain(section);
    await act(async () => { land(); await Promise.resolve(); await Promise.resolve(); });
    fireEvent.click(screen.getByRole('button', { name: 'Advanced' }));
    const pic = section.querySelector('[data-motion-ghost]');
    expect(pic?.hasAttribute('inert')).toBe(true);
    expect(pic?.getAttribute('aria-hidden')).toBe('true');
    expect(pic?.querySelector('[id]')).toBeNull();
    // The real body is unmounted at once (its reads stop).
    expect(screen.queryAllByText('Inside').filter((n) => !n.closest('[data-motion-ghost]'))).toHaveLength(0);
  });
});

describe('a figure that changes ticks into place', () => {
  function Tile() {
    const [n, setN] = useState(1200);
    return <><StatTile label="Requests" value={n} /><button type="button" onClick={() => setN((v) => v + 1)}>more</button></>;
  }
  it('not on first paint; on a change, a short rise and fade on the enter curve', () => {
    render(<Tile />);
    expect(animate).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText('more'));
    const [frames, opts] = animate.mock.calls.at(-1) as [Keyframe[], KeyframeAnimationOptions];
    expect(frames[1]).toMatchObject({ opacity: 1, transform: 'none' });
    expect(opts).toMatchObject({ duration: DURATION.standard, easing: EASE.enter });
    expect((ctx.at(-1) as HTMLElement).textContent).toContain('1,201');
  });
});

describe('the sheet\'s smooth state changes', () => {
  const css = readFileSync(resolve(__dirname, 'motion.css'), 'utf8');
  it('a switch thumb, a check and radio mark, and a bar\'s value carry their hooks', () => {
    render(<>
      <Switch label="Live" checked={false} onChange={() => {}} />
      <Checkbox label="Box" checked={false} onChange={() => {}} />
      <Radio name="r" label="Dot" checked={false} onChange={() => {}} />
      <Progress value={40} label="Upload" />
    </>);
    expect(document.querySelector('[role="switch"] [data-motion-thumb]')).not.toBeNull();
    expect(document.querySelectorAll('[data-motion-mark]').length).toBe(2);
    expect(document.querySelector('div[data-motion-value]')).not.toBeNull();
  });
  it('each is a transition on the motion tokens (so first paint never animates), and the indicator holds the target\'s own mark off', () => {
    for (const sel of ['\\[data-motion-thumb\\]', '\\[data-motion-mark\\]', 'div\\[data-motion-value\\]']) {
      const rule = css.match(new RegExp(`(?:^|\\n)${sel} \\{([^}]*)\\}`))?.[1] ?? '';
      expect(rule, sel).toMatch(/transition-duration: var\(--duration-(quick|standard)\)/);
      expect(rule, sel).toMatch(/transition-timing-function: var\(--ease-(move|enter)\)/);
    }
    // At rest nothing changes: no resting transform on an unchecked mark (the pixel gate's styles channel).
    expect(css).not.toMatch(/:not\(:checked\)[^{]*\[data-motion-mark\]/);
    expect(css).toMatch(/\[data-indicator-target="fill"\] \{ background-color: transparent !important; \}/);
    expect(css).toMatch(/\[data-indicator-target="underline"\] \{ border-bottom-color: transparent !important; \}/);
  });
});

describe('useIndicator with no host', () => {
  it('does nothing', () => {
    function H() { const r = useRef<HTMLDivElement>(null); useIndicator(r, '[x]', 1, 'fill'); return null; }
    expect(() => render(<H />)).not.toThrow();
  });
});

describe('layoutBox: a panel is placed by its laid-out box, not its drawn one', () => {
  it('at rest is the drawn box; mid-entrance (scaled) is the computed box, with the scale', () => {
    const el = document.createElement('div');
    el.style.cssText = 'position: fixed; left: 100.5px; top: 40px; width: 300px; height: 200px';
    document.body.appendChild(el);
    el.getBoundingClientRect = () => ({ left: 100.5, top: 40, width: 300, height: 200, right: 400.5, bottom: 240, x: 100.5, y: 40, toJSON() {} }) as DOMRect;
    expect(layoutBox(el)).toMatchObject({ left: 100.5, top: 40, width: 300, height: 200, scale: 1 });
    // The first frame of the pop entrance: drawn at 97 % about its origin.
    el.style.transform = 'scale(0.97)';
    el.getBoundingClientRect = () => ({ left: 105, top: 43, width: 291, height: 194, right: 396, bottom: 237, x: 105, y: 43, toJSON() {} }) as DOMRect;
    expect(layoutBox(el)).toMatchObject({ left: 100.5, top: 40, width: 300, height: 200, drawnTop: 43 });
    expect(layoutBox(el).scale).toBeCloseTo(0.97);
    el.remove();
  });
  it('Popover measures its panel with it (plant: back to the drawn box, and a re-place in the entrance lands off by a fraction)', () => {
    const src = readFileSync(resolve(__dirname, 'Popover.tsx'), 'utf8');
    expect(src).toMatch(/const p = layoutBox\(panel\);/);
    expect(src).not.toMatch(/const p = panel\.getBoundingClientRect\(\);/);
    for (const f of ['Menu.tsx', 'Flyout.tsx']) expect(readFileSync(resolve(__dirname, f), 'utf8'), f).toMatch(/layoutBox\(panel(Ref)?\.current\)/);
  });
});
