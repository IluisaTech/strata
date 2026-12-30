// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  AttentionList, BrowseBand, Button, DataTable, FormActions, MenuButton, MenuItem, MenuSeparator, PageActions, PageHeading,
  Pager, SegmentedControl, StatusTag, Stepper, Tabs, TimeSeriesChart, attentionStacks,
} from './index';
import { UploadedOrInitialMark } from './brandMarkBase';
import { timeTicks, DAY } from './charts/scale';
import { ReadoutSplit, viewBottomOf } from './ReadoutSplit';

const css = readFileSync(resolve(__dirname, '../../css/strata.css'), 'utf8');

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const cls = (el: Element | null) => (el?.getAttribute('class') ?? '').split(/\s+/);

describe('Disabled reasons are on screen', () => {
  it('a Button disabled for a reason draws the reason beside it and is described by it', () => {
    render(<Button variant="primary" disabled disabledReason="Enter an email address first">Send invitation</Button>);
    const button = screen.getByRole('button', { name: 'Send invitation' });
    const reason = document.querySelector('[data-button-reason]') as HTMLElement;
    expect(reason).not.toBeNull();
    expect(reason.textContent).toBe('Enter an email address first');
    // Visible: not sr-only, not hidden, not inside a tooltip.
    expect(cls(reason)).not.toContain('sr-only');
    expect(reason.closest('[hidden], .sr-only, [role="tooltip"]')).toBeNull();
    expect(button.getAttribute('aria-describedby')).toBe(reason.id);
    // Same row: the reason and the button share the wrapper.
    expect(reason.parentElement).toBe(button.parentElement);
  });

  it('does not repeat a reason that FormActions already shows as its note', () => {
    render(<FormActions note="Name the dashboard first" primary={<Button variant="primary" disabled disabledReason="Name the dashboard first">Create</Button>} />);
    expect(screen.getAllByText('Name the dashboard first')).toHaveLength(1);
    expect(document.querySelector('[data-button-reason]')).toBeNull();
  });

  it('draws it when the FormActions note says something else', () => {
    render(<FormActions note="Creates in us-east" primary={<Button variant="primary" disabled disabledReason="Name the dashboard first">Create</Button>} />);
    expect(document.querySelector('[data-button-reason]')?.textContent).toBe('Name the dashboard first');
  });

  it('reasonShown: the caller shows it, so the button does not', () => {
    render(<Button variant="primary" disabled disabledReason="Add a command" reasonShown>Start</Button>);
    expect(document.querySelector('[data-button-reason]')).toBeNull();
  });

  // A button already described by the caller's reason is not described again by its tooltip, so a
  // screen reader hears the reason once; without one, the tooltip is the description while it shows.
  it('reasonShown + aria-describedby + reasonDescribed: focused, the reason is announced once', () => {
    render(<div><p id="why">Sending your message.</p><Button size="sm" disabled disabledReason="Sending your message." reasonShown reasonDescribed aria-describedby="why">Back</Button></div>);
    const b = screen.getByRole('button', { name: 'Back' });
    act(() => { b.focus(); });
    expect(screen.getByRole('tooltip').textContent).toBe('Sending your message.');
    expect(b.getAttribute('aria-describedby')).toBe('why');
    const said = (el: HTMLElement) => (el.getAttribute('aria-describedby') || '').split(' ').filter(Boolean).map(i => document.getElementById(i)?.textContent);
    expect(said(b)).toEqual(['Sending your message.']);
  });
  // A caller's description that says something else (or names an id not on the page) never drops the
  // reason: the tooltip's description is merged with it unless the caller states its description carries the reason.
  it('reasonShown + a describedby that says something else: the reason is merged in while the tip shows', () => {
    render(<div><p id="progress">Adding the handler…</p><Button size="sm" disabled disabledReason="Wait for the current request." reasonShown aria-describedby="progress">Back</Button></div>);
    const b = screen.getByRole('button', { name: 'Back' });
    act(() => { b.focus(); });
    const said = (b.getAttribute('aria-describedby') || '').split(' ').filter(Boolean).map(i => document.getElementById(i)?.textContent);
    expect(said).toEqual(['Adding the handler…', 'Wait for the current request.']);
  });
  it('reasonShown + a describedby naming a missing id: the reason is still announced', () => {
    render(<Button size="sm" disabled disabledReason="Wait for the current request." reasonShown aria-describedby="not-on-the-page">Back</Button>);
    const b = screen.getByRole('button', { name: 'Back' });
    act(() => { b.focus(); });
    const said = (b.getAttribute('aria-describedby') || '').split(' ').filter(Boolean).map(i => document.getElementById(i)?.textContent).filter(Boolean);
    expect(said).toEqual(['Wait for the current request.']);
  });
  it('reasonDescribed: the caller\'s element is the one description; the tip shows the words only', () => {
    render(<div><p id="shared">Wait for the current request.</p><Button size="sm" disabled disabledReason="Wait for the current request." reasonShown reasonDescribed aria-describedby="shared">Apply</Button><Button size="sm" disabled disabledReason="Wait for the current request." reasonShown reasonDescribed aria-describedby="shared">Reset</Button></div>);
    for (const name of ['Apply', 'Reset']) {
      const b = screen.getByRole('button', { name });
      act(() => { b.focus(); });
      expect(screen.getByRole('tooltip').textContent).toBe('Wait for the current request.');
      expect(b.getAttribute('aria-describedby')).toBe('shared');
      act(() => { b.blur(); });
    }
  });
  it('reasonOnScreen: described by the caller\'s visible line, no tooltip and no drawn reason', () => {
    render(<div><Button size="sm" disabled disabledReason="Wait for the current request." reasonOnScreen aria-describedby="line">Apply</Button><p id="line">Wait for the current request.</p></div>);
    const b = screen.getByRole('button', { name: 'Apply' });
    act(() => { b.focus(); });
    expect(screen.queryByRole('tooltip')).toBeNull();
    expect(document.querySelectorAll('[data-button-reason]').length).toBe(0);
    expect(b.getAttribute('aria-describedby')).toBe('line');
    expect(b.getAttribute('aria-disabled')).toBe('true');
  });
  it('reasonOnScreen without aria-describedby warns in development (the reason would otherwise be unsaid)', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      render(<Button size="sm" disabled disabledReason="Wait for the current request." reasonOnScreen>Apply</Button>);
      expect(warn.mock.calls.some(c => /reasonOnScreen/.test(String(c[0])))).toBe(true);
      warn.mockClear();cleanup();
      render(<div><Button size="sm" disabled disabledReason="Wait." reasonOnScreen aria-describedby="l">Apply</Button><p id="l">Wait.</p></div>);
      expect(warn.mock.calls.some(c => /reasonOnScreen/.test(String(c[0])))).toBe(false);
    } finally { warn.mockRestore(); }
  });
  it('reasonShown alone: the tooltip describes it while it shows', () => {
    render(<Button size="sm" disabled disabledReason="Wait for the current request." reasonShown>Refresh</Button>);
    const b = screen.getByRole('button', { name: 'Refresh' });
    act(() => { b.focus(); });
    expect((b.getAttribute('aria-describedby') || '').split(' ').filter(Boolean).map(i => document.getElementById(i)?.textContent)).toEqual(['Wait for the current request.']);
  });
  // The caller places the tip toward its container's interior.
  it('tipSide / tipAlign place the reason tooltip', () => {
    render(<Button size="sm" disabled disabledReason="Sending your message." reasonShown tipSide="bottom" tipAlign="start">Back</Button>);
    act(() => { screen.getByRole('button', { name: 'Back' }).focus(); });
    const tip = screen.getByRole('tooltip').classList;
    expect([tip.contains('top-full'), tip.contains('left-0'), tip.contains('bottom-full'), tip.contains('right-0')]).toEqual([true, true, false, false]);
  });

  it('a disabled segment takes the 0.45 opacity — faint ink alone matched muted ink', () => {
    render(
      <SegmentedControl label="GPUs" value="1" onChange={() => undefined} segments={[
        { value: '1', label: '1' }, { value: '2', label: '2' },
        { value: '4', label: '4', disabled: true, disabledReason: 'L4 nodes hold 1 GPU at most' },
      ]} />,
    );
    const off = screen.getByRole('radio', { name: '4' });
    const on = screen.getByRole('radio', { name: '2' });
    expect(cls(off)).toContain('opacity-[0.45]');
    expect(cls(off)).not.toContain('text-ink-faint');
    expect(off.hasAttribute('data-segment-off')).toBe(true);
    expect(cls(on).some((c) => c.startsWith('opacity'))).toBe(false);
  });

  it('a disabled item in the phone ⋯ menu shows its reason under the label', async () => {
    render(<PageActions secondary={[{ label: 'Restart', onSelect: () => undefined, disabled: true, disabledReason: 'Nothing is running' }]} />);
    await userEvent.click(screen.getByRole('button', { name: 'More actions' }));
    const item = screen.getByRole('menuitem', { name: /Restart/ });
    const reason = item.querySelector('[data-menu-reason]')!;
    expect(reason.textContent).toBe('Nothing is running');
    expect(item.getAttribute('aria-describedby')).toBe(reason.id);
  });
});

describe('PageHeading: a lone action on the title row', () => {
  it('uses the phone grid with an action and no secondary, the action in column 2 of row 1', () => {
    const { container } = render(<PageHeading title="Keys" meta="3 keys" action={<Button variant="primary">New key</Button>} />);
    const head = container.querySelector('[data-page-heading]')!;
    expect(cls(head)).toContain('max-sm:grid');
    expect(cls(head)).toContain('max-sm:grid-cols-[minmax(0,1fr)_auto]');
    const action = container.querySelector('[data-page-action]')!;
    expect(cls(action)).toEqual(expect.arrayContaining(['max-sm:col-start-2', 'max-sm:row-start-1', 'max-sm:justify-end']));
    expect(cls(container.querySelector('[data-page-meta]'))).toContain('max-sm:col-span-2');
  });

  it('keeps the plain flex row with no action at all', () => {
    const { container } = render(<PageHeading title="Keys" meta="3 keys" />);
    expect(cls(container.querySelector('[data-page-heading]'))).not.toContain('max-sm:grid');
  });
});


describe('Menus', () => {
  it('puts a rule before the first destructive item in the ⋯ menu', async () => {
    render(<PageActions secondary={[
      { label: 'Edit', onSelect: () => undefined },
      { label: 'Restart', onSelect: () => undefined },
      { label: 'Delete', onSelect: () => undefined, tone: 'danger' },
    ]} />);
    await userEvent.click(screen.getByRole('button', { name: 'More actions' }));
    const menu = screen.getByRole('menu');
    const kids = Array.from(menu.children);
    const sep = kids.findIndex((k) => k.getAttribute('role') === 'separator');
    expect(sep).toBe(2);
    expect(kids[sep + 1].textContent).toBe('Delete');
    expect(within(menu).getAllByRole('separator')).toHaveLength(1);
  });

  it('a destructive item is medium weight', () => {
    render(<div role="menu"><MenuItem tone="danger" onSelect={() => undefined}>Delete</MenuItem><MenuSeparator /></div>);
    expect(cls(screen.getByRole('menuitem', { name: 'Delete' }))).toContain('font-medium');
  });

  it('an open trigger shows that it is open; a primary keeps its own fill', async () => {
    render(<>
      <MenuButton label="Filters">{() => <MenuItem onSelect={() => undefined}>One</MenuItem>}</MenuButton>
      <Button variant="primary" aria-expanded={false}>New</Button>
      <Button variant="ghost" className="w-full justify-start" aria-expanded={false}>Row</Button>
    </>);
    expect(cls(screen.getByRole('button', { name: 'Filters' }))).toContain('s-button-open');
    expect(cls(screen.getByRole('button', { name: 'New' }))).not.toContain('s-button-open');
    expect(cls(screen.getByRole('button', { name: 'Row' }))).not.toContain('s-button-open');
  });

  it('after a pointer pick, focus returns to the trigger without the keyboard ring', async () => {
    const focus = vi.spyOn(HTMLElement.prototype, 'focus');
    render(<MenuButton label="Made by">{(close) => <MenuItem onSelect={close}>Anthropic</MenuItem>}</MenuButton>);
    fireEvent.click(screen.getByRole('button', { name: 'Made by' }));
    const item = screen.getByRole('menuitem', { name: 'Anthropic' });
    fireEvent.mouseDown(item);
    fireEvent.click(item);
    expect(focus).toHaveBeenLastCalledWith({ focusVisible: false });
  });

  it('after Escape, focus returns with the ring', () => {
    const focus = vi.spyOn(HTMLElement.prototype, 'focus');
    render(<MenuButton label="Made by">{() => <MenuItem onSelect={() => undefined}>Anthropic</MenuItem>}</MenuButton>);
    fireEvent.click(screen.getByRole('button', { name: 'Made by' }));
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(focus).toHaveBeenLastCalledWith(undefined);
  });

  it('a floating layer takes the strong edge in dark', () => {
    expect(css).toMatch(/\.dark \[data-popover-layer\] \{ border-color: var\(--border-strong\); \}/);
  });
});

describe('Stepper segments', () => {
  const steps = [
    { id: 'a', label: 'System', summary: <span className="inline-flex items-center gap-1">✓ GitHub</span> },
    { id: 'b', label: 'Location', summary: 'Not yet' },
    { id: 'c', label: 'Connection', summary: 'Not yet' },
  ];
  it('a step is a top-ruled segment, not a bordered field-like box', () => {
    render(<Stepper variant="segments" showSummary steps={steps} current="b" onSelect={() => undefined} label="Steps" />);
    const tiles = Array.from(document.querySelectorAll('[data-stepper="segments"] li > *'));
    expect(tiles).toHaveLength(3);
    for (const t of tiles) {
      const c = cls(t);
      expect(c).toEqual(expect.arrayContaining(['border-0', 'border-t-2', 'rounded-none', 'bg-transparent']));
      expect(c).not.toContain('rounded-md');
      expect(c).not.toContain('bg-panel');
    }
    // Only the current step is ink.
    expect(cls(tiles[0])).toContain('border-edge-strong'); // done
    expect(cls(tiles[1])).toContain('border-ink'); // current
    expect(cls(tiles[2])).toContain('border-edge'); // to come
  });

  it('every summary line is one fixed 16 px box, its children top-aligned', () => {
    render(<Stepper variant="segments" showSummary steps={steps} current="b" label="Steps" />);
    const lines = Array.from(document.querySelectorAll('[data-step-summary]'));
    expect(lines).toHaveLength(3);
    for (const l of lines) expect(cls(l)).toEqual(expect.arrayContaining(['h-4', 'leading-4', '[&>*]:align-top']));
  });
});

describe('AttentionList', () => {
  const long = [{ id: 'a', state: 'attention' as const, title: 'payments', action: { label: 'Review 3 runs' } }];
  const short = [{ id: 'b', state: 'attention' as const, title: 'search', action: { label: 'Open' } }];

  it('takes one stack decision from the page, over its own', () => {
    expect(attentionStacks([...long, ...short])).toBe(true);
    const { container } = render(<AttentionList items={short} stack={attentionStacks([...long, ...short])} />);
    expect(container.querySelector('[data-attention-list]')!.getAttribute('data-stack')).toBe('phone');
  });

  it('decides from its own items without the prop, as before', () => {
    const { container } = render(<AttentionList items={short} />);
    expect(container.querySelector('[data-attention-list]')!.getAttribute('data-stack')).toBeNull();
  });

  it('a wrapped title hangs under the state word, not under the dot', () => {
    const { container } = render(<AttentionList items={short} />);
    expect(cls(container.querySelector('[data-attention-row-title]'))).toEqual(expect.arrayContaining(['pl-3', '-indent-3']));
  });

  it('the inline dot is lifted 1 px to the x-height centre', () => {
    const { container } = render(<StatusTag inline state="attention" />);
    const dot = container.querySelector('[data-inline-tag] > span[aria-hidden]')!;
    expect(cls(dot)).toEqual(expect.arrayContaining(['relative', '-top-px', 'align-middle']));
  });
});

describe('DataTable headless', () => {
  const columns = [{ key: 'n', header: 'Name', render: (r: { n: string }) => r.n }];
  const rows = [{ n: 'a' }, { n: 'b' }];
  it('pads wrapped cells when the header is hidden; the box bounds the first row', () => {
    const { container } = render(<DataTable columns={columns} rows={rows} rowKey={(r) => r.n} headless />);
    const body = container.querySelector('tbody')!;
    expect(body.getAttribute('class')).toBeNull();
    expect(cls(body.querySelector('td'))).toContain('py-2');
  });
  it('leaves a headed table as it was', () => {
    const { container } = render(<DataTable columns={columns} rows={rows} rowKey={(r) => r.n} />);
    expect(container.querySelector('tbody')!.getAttribute('class')).toBeNull();
    expect(cls(container.querySelector('td'))).not.toContain('py-2');
  });
  it('the edge fade is a cell padding wide, not 2rem over the last digit', () => {
    // The width is now measured per cut
    // column (`--fade-end`), with .75rem only as the unmeasured fallback.
    expect(css).toMatch(/\.table-scroll\[data-overflow="end"\] \{ mask-image: linear-gradient\(to right, #000 calc\(100% - var\(--fade-end, \.75rem\)\), transparent\); \}/);
    expect(css).not.toMatch(/\.table-scroll\[data-overflow="end"\][^}]*2rem/);
  });
});

describe('Charts', () => {
  it('a week on a ~330 px axis (room for 3) gets three day ticks, not its two ends', () => {
    const start = Date.UTC(2026, 9, 2, 12);
    const { step, ticks } = timeTicks(start, start + 7 * DAY, 3, 'UTC');
    expect(step).toBe(3 * DAY);
    expect(ticks.length).toBeGreaterThanOrEqual(2);
    expect(ticks.length).toBeLessThanOrEqual(3);
    expect(ticks).not.toEqual([start, start + 7 * DAY]);
  });

  it('each fact is one unbreakable run', () => {
    const x = [0, 1, 2, 3].map((i) => Date.UTC(2026, 9, 18 + i));
    render(<TimeSeriesChart title="Requests" x={x} series={[{ id: 'r', label: 'Requests', values: [3, 9, 4, 21] }]} />);
    const facts = document.querySelector('[data-chart-facts]')!;
    const runs = Array.from(facts.children);
    expect(runs.length).toBeGreaterThan(1);
    for (const r of runs) expect(cls(r)).toContain('whitespace-nowrap');
    // The "·" is no longer text glued to the fact before it
    // (that ended every wrapped line on "·"); see fix6.kit.test.tsx.
    expect(runs[0].textContent).not.toMatch(/·/);
  });

  it('gridlines run to the plot edge and stacked charts can share the label column', () => {
    const x = [0, 1, 2].map((i) => Date.UTC(2026, 9, 18 + i));
    const { container } = render(<TimeSeriesChart title="A" x={x} yAxisWidth={60} series={[{ id: 'r', label: 'R', values: [1, 2, 3] }]} />);
    const lines = Array.from(container.querySelectorAll('svg line'));
    const grid = lines.filter((l) => l.getAttribute('y1') === l.getAttribute('y2'));
    expect(grid.length).toBeGreaterThan(0);
    // useSize's default width is 640 in a test DOM.
    // Gridlines stop where the series stop (W − padR 10).
    for (const g of grid) expect(g.getAttribute('x2')).toBe('640');
    // max(60, labels) + 10.
    for (const g of grid) expect(Number(g.getAttribute('x1'))).toBe(70);
  });
});

describe('Smaller kit fixes', () => {
  it('Pager: its gap is the caller\'s, and the last ghost hangs into its padding', () => {
    const { container, rerender } = render(<Pager page={2} totalPages={5} onChange={() => undefined} />);
    expect(cls(container.querySelector('[data-pager]'))).toContain('mt-3');
    rerender(<Pager page={2} totalPages={5} onChange={() => undefined} className="" />);
    expect(cls(container.querySelector('[data-pager]'))).not.toContain('mt-3');
    expect(cls(screen.getByRole('button', { name: 'Next' }))).toContain('-mr-3');
    // The arrows are drawn, not read.
    expect(screen.getByRole('button', { name: 'Prev' })).toBeTruthy();
  });

  it('the fallback brand mark is not a tinted square', () => {
    const { container } = render(<><UploadedOrInitialMark testId="mcp" /><UploadedOrInitialMark name="Acme" testId="acme" /></>);
    for (const m of Array.from(container.querySelectorAll('[data-brand-mark-kind]'))) {
      expect(cls(m)).not.toContain('bg-neutral-bg');
      expect(cls(m)).not.toContain('rounded-sm');
    }
  });

  it('the phone Browse picker sits on the gutter', () => {
    vi.spyOn(window, 'matchMedia').mockImplementation((q: string) => ({ matches: true, media: q, addEventListener() {}, removeEventListener() {} } as unknown as MediaQueryList));
    render(<BrowseBand label="Files" band={<p>tree</p>}><p>content</p></BrowseBand>);
    // Hung by 4 px with 4 px padding, so
    // the glyph is still on the gutter (16 - 4 + 4) and the fill starts at 12.
    // No longer hung — the fill starts on
    // the content edge and the glyph sits 4 px inside it (fix7.kit.test.tsx).
    // The open fill is back, the box on the content edge, the glyph 4 px inside.
    expect(cls(screen.getByRole('button', { name: /Browse/ }))).toEqual(expect.arrayContaining(['!pl-1', 'aria-expanded:!bg-[var(--fill-open)]']));
    expect(cls(screen.getByRole('button', { name: /Browse/ }))).not.toContain('!bg-transparent');
    expect(cls(screen.getByRole('button', { name: /Browse/ }))).not.toContain('-ml-1');
  });

  it('ReadoutSplit: the view ends at the scroller, and a readout whose actions are below it scrolls', () => {
    vi.spyOn(window, 'matchMedia').mockImplementation((q: string) => ({ matches: q.includes('max-width'), media: q } as MediaQueryList));
    vi.spyOn(window, 'innerHeight', 'get').mockReturnValue(844);
    const spy = vi.fn();
    Element.prototype.scrollIntoView = spy;
    // A short readout now scrolls by the least amount
    // (scrollBy on its scroller) instead of putting its head at the top.
    const by = vi.fn();
    Element.prototype.scrollBy = by as unknown as Element['scrollBy'];
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      if (this.hasAttribute('data-scroller')) return new DOMRect(0, 0, 390, 780);
      if (this.hasAttribute('data-readout-pane')) return new DOMRect(0, 400, 360, 420);
      if (this.hasAttribute('data-readout-actions')) return new DOMRect(0, 776, 360, 32);
      return new DOMRect(0, 0, 0, 0);
    });
    render(
      <div data-scroller style={{ overflowY: 'auto' }}>
        <ReadoutSplit open title="Order 10002" actions={<Button>Edit</Button>} onClose={() => undefined}><table><tbody><tr><td>rows</td></tr></tbody></table></ReadoutSplit>
      </div>,
    );
    // The scroll follows a press on a row, never the mount.
    fireEvent.click(screen.getByText('rows'));
    // Its first 120 px are in view (400..520 < 780), but Edit ends at 808.
    expect(viewBottomOf(document.querySelector('[data-readout-pane]')!)).toBe(780);
    expect(spy.mock.calls.length + by.mock.calls.length).toBeGreaterThan(0);
  });
});

describe('Code lane requests', () => {
  it('the active tab is scrolled clear of the 40 px edge fade, not just inside the box', () => {
    vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockReturnValue(800);
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(390);
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      if (this.getAttribute('role') === 'tablist') return new DOMRect(0, 0, 390, 40);
      // The active tab ends at 380: inside the box, but under the fade.
      if (this.getAttribute('aria-selected') === 'true') return new DOMRect(280, 0, 100, 40);
      return new DOMRect(0, 0, 0, 0);
    });
    render(<Tabs label="PR" value="files" onChange={() => undefined} tabs={[
      { value: 'conv', label: 'Conversation' }, { value: 'files', label: 'Files changed' }, { value: 'checks', label: 'Checks' },
    ]} />);
    // 380 - 390 + 40: the tab's end lands 40 px inside the edge.
    expect(screen.getByRole('tablist').scrollLeft).toBe(30);
  });

  it('the selected segment takes the action fill in both themes', () => {
    render(<SegmentedControl label="Merge" value="squash" onChange={() => undefined} segments={[{ value: 'merge', label: 'Merge' }, { value: 'squash', label: 'Squash' }]} />);
    expect(screen.getByRole('radio', { name: 'Squash' }).hasAttribute('data-segment-selected')).toBe(true);
    expect(screen.getByRole('radio', { name: 'Merge' }).hasAttribute('data-segment-selected')).toBe(false);
    expect(screen.getByRole('radio', { name: 'Squash' }).className).toContain('bg-action text-action-fg');
    expect(css).not.toMatch(/\.dark \[data-segment-selected\]/);
  });
});

describe('open toggles and selected rows', () => {
  const cls = (el: Element) => el.getAttribute('class') ?? '';

  it('an aria-expanded toggle with no panel (the rail collapse) gets no open fill', () => {
    render(<>
      <Button variant="ghost" aria-expanded>Collapse rail</Button>
      <Button variant="ghost" aria-expanded aria-controls="p">Filters</Button>
    </>);
    expect(cls(screen.getByRole('button', { name: 'Collapse rail' }))).not.toContain('s-button-open');
    expect(cls(screen.getByRole('button', { name: 'Filters' }))).toContain('s-button-open');
  });

  it('in a FormActions footer a disabled reason sits on the left, not between Cancel and the primary', () => {
    render(<FormActions
      cancel={<Button variant="secondary">Cancel</Button>}
      primary={<Button variant="primary" disabled disabledReason="Enter an email address first">Send invitation</Button>}
    />);
    const footer = document.querySelector('[data-form-actions]') as HTMLElement;
    const slot = footer.querySelector('[data-form-reason]') as HTMLElement;
    expect(slot.textContent).toBe('Enter an email address first');
    const right = footer.lastElementChild as HTMLElement;
    expect(right.textContent).toBe('CancelSend invitation');
    const send = screen.getByRole('button', { name: 'Send invitation' });
    expect(send.getAttribute('aria-describedby')).toBe(slot.querySelector('[data-button-reason]')!.id);
  });
});

describe('PageHeading actions on a phone', () => {
  it('a caller-built row of heading actions wraps inside the phone action cell', () => {
    render(<PageHeading title="Code" action={<div data-row className="flex items-center gap-2"><Button>Search code</Button><Button>New repository</Button></div>} />);
    const cell = document.querySelector('[data-page-action]') as HTMLElement;
    expect(cell.className).toContain('max-sm:[&>div]:flex-wrap');
    expect(cell.className).toContain('max-sm:[&>div]:min-w-0');
  });
});
