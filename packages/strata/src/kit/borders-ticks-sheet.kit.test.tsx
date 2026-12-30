// @vitest-environment jsdom
/**
 * The control border, the tick start edge, the networking kit faults (segmented
 * track, DNS well, stepper progress) and the phone Sheet the boards lane asked
 * for. Layout is proven in a real browser (port/fix11/kit); these pin the markup
 * and the model.
 */
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Button } from './Button';
import { Input } from './Field';
import { SegmentedControl } from './SegmentedControl';
import { CommandBlock } from './CommandBlock';
import { Stepper } from './Stepper';
import { MenuButton, MenuItem } from './Popover';
import { Sheet, shouldDismiss } from './Sheet';
import { tickLabelPlace } from './charts/parts';

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

const phone = (on: boolean) => vi.spyOn(window, 'matchMedia').mockImplementation((q: string) => ({
  matches: on && q.includes('max-width'), media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {},
} as unknown as MediaQueryList));

describe('control border', () => {
  it('a secondary button and a Popover trigger sit on --border-control', () => {
    render(<><Button>Filter</Button><MenuButton label="Made by">{() => null}</MenuButton></>);
    // The secondary recipe draws its border in --border-control (strata.css; Button.recipes.test.ts).
    for (const b of screen.getAllByRole('button')) expect(b.className).toMatch(/(^|\s)s-button-secondary(\s|$)/);
  });
  it('a read-only field keeps the quieter edge', () => {
    render(<Input aria-label="Id" readOnly value="abc" />);
    expect(screen.getByLabelText('Id').className).toContain('[&[readonly]]:border-edge-strong');
  });
});

describe('tickLabelPlace', () => {
  it('clamps the first label to the plot edge, not the svg origin', () => {
    const at = tickLabelPlace(50, '12:00', 600, 48);
    expect(at.x).toBeGreaterThanOrEqual(48);
    expect(at.anchor).toBe('start');
  });
  it('without a left edge behaves as before', () => {
    expect(tickLabelPlace(2, '12:00', 600)).toEqual({ x: 0, anchor: 'start' });
    expect(tickLabelPlace(300, '12:00', 600)).toEqual({ x: 300, anchor: 'middle' });
  });
});

describe('networking kit faults', () => {
  it('the segmented track is sized to its segments unless the caller sizes it', () => {
    const segs = [{ value: 'a', label: 'People in Acme' }, { value: 'b', label: 'Anyone' }];
    const { rerender } = render(<SegmentedControl label="Reach" value="a" onChange={() => {}} segments={segs} />);
    expect(screen.getByRole('radiogroup').className).toContain('w-fit');
    rerender(<SegmentedControl label="Reach" value="a" onChange={() => {}} segments={segs} className="w-full" />);
    expect(screen.getByRole('radiogroup').className).not.toContain('w-fit');
  });
  it('a DNS record is a light well, not the console', () => {
    const { container } = render(<CommandBlock record={{ type: 'CNAME', name: 'shop', value: 's-7f3a.edge.example.net' }} />);
    const well = container.querySelector('[data-record-well]')!;
    expect(well.className).toContain('bg-sunken');
    expect(well.className).not.toContain('bg-console');
    expect(well.className).toContain('text-ink');
  });
  it('a command still sits on the console', () => {
    const { container } = render(<CommandBlock command="kubectl apply -f join.yaml" />);
    expect(container.querySelector('[data-command-console]')!.className).toContain('bg-console');
  });
  it('the segment stepper draws one progress: the rules, no bar under them', () => {
    const steps = [{ id: 'a', label: 'Domain' }, { id: 'b', label: 'DNS' }, { id: 'c', label: 'Done' }];
    const { container, rerender } = render(<Stepper variant="segments" steps={steps} current="b" />);
    expect(container.querySelector('[data-step-bar]')).toBeNull();
    rerender(<Stepper variant="segments" steps={steps} current="b" phoneLine />);
    const bar = container.querySelector('[data-step-bar]')!;
    expect(bar.className).toContain('sm:hidden');
  });
});

describe('one left and one right edge', () => {
  it('no rule, table or tab row reaches past the content column', () => {
    const css = readFileSync(resolve(__dirname, '../../css/strata.css'), 'utf8');
    expect(css).not.toMatch(/(margin-inline|left|right): calc\((-1|-2) \* var\(--gutter\)\)/);
    expect(css).not.toMatch(/calc\(100% \+ 2 \* var\(--gutter\)\)/);
    expect(css).not.toContain('data-table-boxed');
  });
});

describe('Sheet', () => {
  it('shouldDismiss: a quarter of the height or a 0.5 px/ms flick', () => {
    expect(shouldDismiss(0.24 * 500, 0.1, 500)).toBe(false);
    expect(shouldDismiss(0.26 * 500, 0.1, 500)).toBe(true);
    expect(shouldDismiss(10, 0.6, 500)).toBe(true);
    expect(shouldDismiss(-200, 2, 500)).toBe(false);
  });

  it('is a labelled modal dialog: first row focused, Close last, scrim closes', () => {
    const onClose = vi.fn();
    render(
      <Sheet open title="Set up the workspace" onClose={onClose}>
        <div role="menu"><MenuItem onSelect={() => {}}>Open chat</MenuItem><MenuItem onSelect={() => {}}>Archive</MenuItem></div>
      </Sheet>,
    );
    const dialog = screen.getByRole('dialog', { name: 'Set up the workspace' });
    expect(dialog.getAttribute('aria-modal')).toBe('true');
    expect(document.activeElement).toBe(screen.getByRole('menuitem', { name: 'Open chat' }));
    const buttons = dialog.querySelectorAll('button');
    expect(buttons[buttons.length - 1].getAttribute('aria-label')).toBe('Close');
    // Rows take the 44 px phone row inside a sheet.
    expect(screen.getByRole('menuitem', { name: 'Open chat' }).className).toContain('h-11');
    fireEvent.click(document.querySelector('[data-sheet-scrim]')!);
    expect(onClose).toHaveBeenCalledWith('scrim');
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(onClose).toHaveBeenCalledWith('close');
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledWith('escape');
  });

  it('MenuButton phone="sheet" opens a sheet on a phone and the anchored panel otherwise', () => {
    phone(true);
    const items = (close: () => void) => <MenuItem onSelect={close}>Move to Done</MenuItem>;
    const { unmount } = render(<MenuButton phone="sheet" sheetTitle="Card one" label="Actions">{items}</MenuButton>);
    fireEvent.click(screen.getByRole('button', { name: /Actions/ }));
    expect(screen.getByRole('dialog', { name: 'Card one' })).toBeTruthy();
    expect(document.querySelector('[data-popover-layer]')).toBeNull();
    // A press inside the sheet does not close it (the outside-press listener is off).
    fireEvent.mouseDown(screen.getByRole('menuitem', { name: 'Move to Done' }));
    expect(screen.getByRole('dialog', { name: 'Card one' })).toBeTruthy();
    fireEvent.click(screen.getByRole('menuitem', { name: 'Move to Done' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    unmount();
    vi.restoreAllMocks();
    phone(false);
    render(<MenuButton phone="sheet" sheetTitle="Card one" label="Actions">{items}</MenuButton>);
    fireEvent.click(screen.getByRole('button', { name: /Actions/ }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.querySelector('[data-popover-layer]')).not.toBeNull();
    expect(screen.getByRole('menuitem', { name: 'Move to Done' }).className).toContain('h-8');
  });

  it('a sheet sliding out is inert, and an open one is not', () => {
    // A spread `inert=""` writes nothing under React 19; the kit sets it on the element.
    vi.useFakeTimers();
    try {
      const { rerender } = render(<Sheet open title="Card" onClose={() => {}}><p>Body</p></Sheet>);
      const root = () => document.querySelector('[data-sheet-root]');
      expect(root()?.hasAttribute('inert')).toBe(false);
      act(() => { rerender(<Sheet open={false} title="Card" onClose={() => {}}><p>Body</p></Sheet>); });
      expect(root()).not.toBeNull();
      expect(root()?.hasAttribute('inert')).toBe(true);
      act(() => { rerender(<Sheet open title="Card" onClose={() => {}}><p>Body</p></Sheet>); });
      expect(root()?.hasAttribute('inert')).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });

  it('returnFocus lands on the element the caller names, one frame after close', () => {
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => { cb(0); return 0; });
    function Harness({ open }: { open: boolean }) {
      return (
        <>
          <button type="button" id="moved">moved card</button>
          <Sheet open={open} title="Card" onClose={() => {}} returnFocus={() => document.getElementById('moved')}>
            <div role="menu"><MenuItem onSelect={() => {}}>Move</MenuItem></div>
          </Sheet>
        </>
      );
    }
    const { rerender } = render(<Harness open />);
    act(() => { rerender(<Harness open={false} />); });
    expect(document.activeElement?.id).toBe('moved');
  });
});
