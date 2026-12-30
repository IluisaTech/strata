// @vitest-environment jsdom
/**
 * `SectionCard`, `ChartCard`, `UptimeBar`, `ProviderMark`, the small `StatTile`,
 * the chart options (smooth, minimal axes, legend values) and the `NavItem` /
 * `Tooltip` / `ResourceCard` extensions — what each is called, what state it
 * says, and which retired idiom it cannot come back as.
 */
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  ChartCard, NavItem, ProviderMark, ResourceCard, SectionCard, StatTile, TimeSeriesChart, Tooltip, UptimeBar, providerMarkKey,
} from './index';
import { smoothPath } from './charts/TimeSeriesChart';

afterEach(cleanup);

const T = [0, 1, 2, 3, 4].map((i) => Date.UTC(2026, 9, 9, i));

describe('SectionCard', () => {
  it('is a section named by its h2, with one muted line and its content in one bordered card with continuous corners', () => {
    render(<SectionCard id="s-prices" title="Pricing" description="What calls cost." icon={<svg data-icon />}><p>Body</p></SectionCard>);
    const section = screen.getByRole('region', { name: 'Pricing' });
    expect(section.id).toBe('s-prices');
    expect(screen.getByRole('heading', { level: 2, name: 'Pricing' }).id).toBe('s-prices-title');
    expect(screen.getByText('What calls cost.').className).toContain('max-w-[65ch]');
    const body = section.querySelector('[data-section-card-body]') as HTMLElement;
    expect(body.className).toContain('s-corner-surface');
    expect(body.className).toContain('border');
    expect(body.className).not.toMatch(/shadow|ring-|rounded-(xl|2xl|full)/);
    expect(within(body).getByText('Body')).toBeTruthy();
  });

  it('fences no empty state: bare drops the frame', () => {
    render(<SectionCard id="s-empty" title="Uptime" bare><p>No calls yet.</p></SectionCard>);
    expect(document.querySelector('[data-section-card-body]')).toBeNull();
    expect(screen.getByText('No calls yet.')).toBeTruthy();
  });
});

describe('ChartCard', () => {
  it('names the chart, and Expand opens the larger view in a dialog that closes on Escape', async () => {
    const seen: boolean[] = [];
    render(
      <ChartCard title="Throughput">
        {({ expanded }) => { seen.push(expanded); return <p>{expanded ? 'large' : 'small'}</p>; }}
      </ChartCard>,
    );
    expect(screen.getByRole('heading', { level: 3, name: 'Throughput' })).toBeTruthy();
    expect(screen.getByText('small')).toBeTruthy();
    expect(screen.queryByRole('dialog')).toBeNull();
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Expand Throughput' }));
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText('large')).toBeTruthy();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(seen).toContain(true);
  });

  it('keeps the chart’s table for screen readers only inside the card, with no menu to open one', () => {
    const { container } = render(
      <ChartCard title="Latency">
        {({ toggleHost }) => (
          <TimeSeriesChart title="Latency" hideTitle toggleHost={toggleHost} x={T} axes="minimal" curve="smooth"
            series={[{ id: 'a', label: 'A', values: [1, 3, 2, 4, 3] }, { id: 'b', label: 'B', values: [2, 2, 3, 3, 2] }]} />
        )}
      </ChartCard>,
    );
    expect(screen.queryByRole('button', { name: 'Latency: more' })).toBeNull();
    expect(container.querySelector('[data-chart-sr-table].sr-only table')).not.toBeNull();
    expect(screen.getAllByRole('table').every((t) => t.closest('.sr-only'))).toBe(true);
  });
});

describe('TimeSeriesChart options', () => {
  it('lists each series with its figure right-aligned when given legend values', () => {
    render(
      <TimeSeriesChart title="Speed" x={T} axes="minimal"
        series={[{ id: 'a', label: 'Anthropic', values: [1, 2, 3, 2, 1] }, { id: 'b', label: 'Bedrock', values: [2, 1, 2, 3, 2] }]}
        legendValues={{ a: { label: 'P50', value: '61.8 tok/s' }, b: { label: 'P50', value: '48.3 tok/s' } }} />,
    );
    const legend = screen.getByRole('list', { name: 'Series' });
    const rows = within(legend).getAllByRole('listitem');
    expect(rows).toHaveLength(2);
    expect(rows[0].textContent).toBe('AnthropicP50 61.8 tok/s');
  });

  it('draws no value axis or gridlines in minimal mode', () => {
    const { container } = render(<TimeSeriesChart title="Speed" x={T} axes="minimal" series={[{ id: 'a', label: 'A', values: [10, 20, 30, 20, 10] }]} />);
    const texts = [...container.querySelectorAll('svg text')].map((t) => t.textContent);
    expect(texts.some((t) => t === '30' || t === '20' || t === '0')).toBe(false);
  });

  it('smooths with a monotone curve that never leaves the band of its neighbours', () => {
    const d = smoothPath([{ x: 0, y: 10 }, { x: 10, y: 0 }, { x: 20, y: 0 }, { x: 30, y: 10 }]);
    expect(d.startsWith('M0.0,10.0C')).toBe(true);
    // The flat stretch stays flat: both control points of the middle segment sit on y = 0.
    const seg = d.split('C')[2];
    expect(seg.split(' ').slice(0, 2).map((p) => p.split(',')[1])).toEqual(['0.0', '0.0']);
    expect(smoothPath([{ x: 0, y: 1 }, { x: 1, y: 2 }])).toBe('M0.0,1.0L1.0,2.0');
  });
});

describe('UptimeBar', () => {
  it('is one image whose name says every segment in words, toned by state, no ring', () => {
    render(<UptimeBar label="Anthropic, last 3 days" segments={[
      { state: 'up', label: 'Oct 7: up' }, { state: 'degraded', label: 'Oct 8: degraded' }, { state: 'idle', label: 'Oct 9: no calls' },
    ]} />);
    const bar = screen.getByRole('img', { name: 'Anthropic, last 3 days: Oct 7: up; Oct 8: degraded; Oct 9: no calls' });
    const parts = [...bar.querySelectorAll('[data-state]')] as HTMLElement[];
    expect(parts.map((p) => p.dataset.state)).toEqual(['up', 'degraded', 'idle']);
    expect(parts[0].className).toContain('bg-success');
    expect(parts[1].className).toContain('bg-warning');
    expect(bar.innerHTML).not.toMatch(/ring-/);
  });
});

describe('ProviderMark', () => {
  it('draws a sourced mark in the ink of the surface, hidden from assistive technology', () => {
    const { container } = render(<ProviderMark who="Anthropic" name="Anthropic" />);
    const el = container.firstElementChild as HTMLElement;
    expect(el.getAttribute('aria-hidden')).toBe('true');
    expect(el.dataset.brandMarkKind).toBe('vendor');
    expect(el.className).toContain('text-ink');
    expect(container.querySelector('svg')?.getAttribute('fill')).toBe('currentColor');
  });

  it('maps providers onto marks, and anything unsourced falls back to its initial, never ours', () => {
    expect(providerMarkKey('vertex-ai')).toBe('google');
    expect(providerMarkKey('qwen')).toBe('alibabacloud');
    expect(providerMarkKey('mistral')).toBeNull();
    const { container } = render(<ProviderMark who="deepseek" name="DeepSeek" />);
    const el = container.firstElementChild as HTMLElement;
    expect(el.dataset.brandMarkKind).toBe('initial');
    expect(el.textContent).toBe('D');
  });
});

describe('StatTile, small', () => {
  it('sets the value at the section step with its unit, and a tone only when asked', () => {
    const { container } = render(<StatTile size="sm" label="Uptime" value="99.9%" unit="3 days" tone="success" />);
    const tile = container.firstElementChild as HTMLElement;
    expect(tile.className).toContain('s-corner-surface');
    expect(screen.getByText('99.9%').className).toContain('text-success');
    expect(screen.getByText('3 days')).toBeTruthy();
  });

  it('takes glyphs in place of a number', () => {
    render(<StatTile size="sm" label="Modalities"><span role="img" aria-label="Takes text; returns text" /></StatTile>);
    expect(screen.getByRole('img', { name: 'Takes text; returns text' })).toBeTruthy();
    expect(screen.queryByText('—')).toBeNull();
  });
});

describe('NavItem, Tooltip and ResourceCard extensions', () => {
  it('marks an on-this-page row as the current location, not the current page', () => {
    render(<NavItem href="#a" active current="location" onClick={() => {}}>Pricing</NavItem>);
    expect(screen.getByRole('link', { name: 'Pricing' }).getAttribute('aria-current')).toBe('location');
  });

  it('lines a tooltip up with the right edge when asked', async () => {
    render(<Tooltip content="Lower is better." align="end"><span tabIndex={0}>Latency</span></Tooltip>);
    await userEvent.setup().tab();
    expect(screen.getByRole('tooltip').className).toContain('right-0');
  });

  it('puts a mark and a badge beside a resource card’s title, inside its one link', async () => {
    const onOpen = vi.fn();
    render(<ResourceCard title="Anthropic: Claude Fable 5.1" href="/m" onOpen={onOpen} mark={<span data-mark />} badge={<span>Text and images</span>} />);
    const link = screen.getByRole('link');
    expect(link.querySelector('[data-mark]')).toBeTruthy();
    expect(within(link).getByText('Text and images')).toBeTruthy();
    await userEvent.setup().click(link);
    expect(onOpen).toHaveBeenCalled();
  });

  it('draws a resource card as a plane by default and with one edge when asked, never a shadow', () => {
    render(<><ResourceCard title="a" href="/a" /><ResourceCard title="b" href="/b" surface="edge" /></>);
    const [plane, edge] = screen.getAllByRole('link');
    expect(plane.className).toContain('bg-sunken');
    expect(plane.className).not.toMatch(/\bborder\b/);
    expect(edge.className).toMatch(/\bborder\b/);
    expect(edge.className).toContain('bg-panel');
    expect(edge.className).not.toContain('shadow');
  });
});

describe('a button is a pill; a field is not', () => {
  it('draws every labelled button as a pill, whatever its variant', async () => {
    const { Button } = await import('./index');
    for (const variant of ['primary', 'secondary', 'ghost', 'danger'] as const) {
      render(<Button variant={variant}>{`Go ${variant}`}</Button>);
      expect(screen.getByRole('button', { name: `Go ${variant}` }).className).toMatch(/\bs-button-pill\b/);
    }
  });

  it('draws a bordered glyph button as a circle and a bare ghost glyph square-shouldered', async () => {
    const { Button } = await import('./index');
    render(<><Button size="icon" aria-label="Framed">+</Button><Button size="icon-sm" variant="ghost" aria-label="Bare">+</Button></>);
    expect(screen.getByRole('button', { name: 'Framed' }).className).toMatch(/\bs-button-pill\b/);
    const bare = screen.getByRole('button', { name: 'Bare' }).className;
    expect(bare).toMatch(/\bs-button-rounded\b/);
    expect(bare).not.toMatch(/\bs-button-pill\b/);
  });

  it('holds a segmented control in one pill, its segments inside it', async () => {
    const { SegmentedControl } = await import('./index');
    render(<SegmentedControl label="Window" value="a" onChange={() => {}} segments={[{ value: 'a', label: 'Day' }, { value: 'b', label: 'Week' }]} />);
    const group = screen.getByRole('radiogroup', { name: 'Window' });
    // A 1rem radius reads as a pill on one row and stays a rounded box when the segments wrap at narrow widths.
    expect(group.className).toMatch(/\brounded-\[1rem\]/);
    expect(group.className).toMatch(/\bflex-wrap\b/);
    expect(group.className).toMatch(/\bborder\b/);
    for (const b of within(group).getAllByRole('radio')) {
      expect(b.className).toMatch(/\brounded-full\b/);
      // At least 24 px tall, so a wrapped segment is still a full target.
      expect(b.className).toMatch(/\bmin-h-6\b/);
    }
  });

  it('keeps an input and a select at the 6px control radius', async () => {
    const { Input, Select } = await import('./index');
    render(<><Input aria-label="Name" /><Select aria-label="Region"><option>eu</option></Select></>);
    for (const el of [screen.getByRole('textbox', { name: 'Name' }), screen.getByRole('combobox', { name: /^Region\b/ })]) {
      expect(el.className).not.toMatch(/\brounded-full\b/);
    }
  });
});

describe('fewer descriptors: a section explains itself behind the "?"', () => {
  it('hides a sentence about what the section is for, one press away', async () => {
    const { SectionTitle } = await import('./index');
    render(<SectionTitle title="Members" description="Everyone who can sign in to this organization and what they can do." />);
    const about = screen.getByText(/Everyone who can sign in/);
    expect(about.hidden).toBe(true);
    await userEvent.click(screen.getByRole('button', { name: 'About this section' }));
    expect(about.hidden).toBe(false);
  });

  it('keeps a consequence, a status and a fact on screen', async () => {
    const { SectionTitle, explainsInline } = await import('./index');
    render(<SectionTitle title="Delete" description="Deleting the cluster is permanent and stops every environment on it." />);
    expect(screen.getByText(/permanent/).hidden).toBe(false);
    expect(screen.queryByRole('button', { name: 'About this section' })).toBeNull();
    expect(explainsInline('3 of 10 used')).toBe(true);
    expect(explainsInline(<span>12 values</span>)).toBe(true);
    expect(explainsInline('Billed per GPU-hour while it runs.')).toBe(true);
    expect(explainsInline('People with access to the chosen project can see this board and its tasks.')).toBe(true);
    expect(explainsInline('Everything outside the cluster that workloads here may reach. Anything else is blocked.')).toBe(true);
    expect(explainsInline('A place to keep the things you are working on.')).toBe(false);
    expect(explainsInline('A place to keep the things you are working on.', 'inline')).toBe(true);
  });
});

describe('a row is not a pill', () => {
  it('keeps a menu row and a multi-line choice at the row radius', async () => {
    const { Button } = await import('./index');
    render(<><Button variant="ghost" className="w-full justify-start">Last hour</Button><Button className="h-auto w-full flex-col">eu-west-1</Button></>);
    expect(screen.getByRole('button', { name: 'Last hour' }).className).toMatch(/\bs-button-rounded\b/);
    expect(screen.getByRole('button', { name: 'eu-west-1' }).className).not.toMatch(/\bs-button-pill\b/);
  });
});

describe('one page title, the rest at the section step (2026-10-20, Billing & plan)', () => {
  it('a PageHeading inside HeadingLevel "section" is an h2 at the section size', async () => {
    const { HeadingLevel, PageHeading } = await import('./index');
    render(<><PageHeading title="Billing & plan" /><HeadingLevel value="section"><PageHeading title="Plan & limits" /></HeadingLevel></>);
    const page = screen.getByRole('heading', { level: 1, name: 'Billing & plan' });
    const section = screen.getByRole('heading', { level: 2, name: 'Plan & limits' });
    expect(page.className).toMatch(/\btext-lg\b/);
    expect(section.className).toMatch(/\btext-sm\b/);
    expect(section.className).not.toMatch(/\btext-lg\b/);
  });
});
