// @vitest-environment jsdom
/**
 * The kit's own tests.
 *
 * Not "does it render" — the three things a design language has to guarantee
 * and that a screenshot cannot show: the accessible name and state of every
 * control, that a token is never bypassed with a raw palette class, and that
 * the idioms the cut retired cannot come back through the kit itself.
 */
import { useState } from 'react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import axe from 'axe-core';
import {
  Button, Field, Input, Select, Textarea, Checkbox, Switch,
  Card, PageHeading, SectionTitle, StatusTag, TypeTag, EmptyState, Skeleton,
  KeyValues, KeyValue, DataTable, NameCell,
  Radio, SegmentedControl, StatTile, SearchSelect, Callout,
  Tabs, TabPanel, Popover, MenuButton, MenuItem, ClickableCard, NavItem, AddCard, SplitPane,
} from './index';

afterEach(cleanup);

import { ErrorState } from './ErrorState';

describe('Button', () => {
  it('is one component with four variants and two sizes', async () => {
    const onClick = vi.fn();
    render(<Button variant="primary" size="sm" onClick={onClick}>Save</Button>);
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(onClick).toHaveBeenCalled();
  });

  it('defaults to type="button", so a secondary action cannot submit a form', () => {
    render(<Button>Cancel</Button>);
    expect(screen.getByRole('button', { name: 'Cancel' })).toHaveProperty('type', 'button');
  });

  it('keeps its label while busy, so the layout does not jump', () => {
    render(<Button busy>Create</Button>);
    const b = screen.getByRole('button', { name: /Create/ });
    expect(b.getAttribute('aria-busy')).toBe('true');
    // Busy keeps focus: aria-disabled and a click guard, not native `disabled` (refresh.kit.test.tsx).
    expect(b).toHaveProperty('disabled', false);
    expect(b.getAttribute('aria-disabled')).toBe('true');
  });

  it('fills the primary action with ink, not with the accent, and never with a palette step', () => {
    // the accent is the product's identity colour (links, focus rings, the
    // selected nav row) and an action is not an identity. Five fills were used
    // as "primary" before this; there is one, and it is `--action`.
    render(<Button variant="primary">Go</Button>);
    const cls = screen.getByRole('button').className;
    expect(cls).toContain('s-button-primary');
    expect(cls).not.toContain('accent');
    expect(cls).not.toMatch(/-(gray|brand|primary|surface)-[0-9]/);
  });

  it('draws danger as a bordered tone, not a second filled button', () => {
    render(<Button variant="danger">Delete</Button>);
    const cls = screen.getByRole('button').className;
    expect(cls).toMatch(/(^|\s)s-button-danger(\s|$)/);
    expect(cls).not.toContain('s-button-fill-danger');
  });
});

describe('Field family', () => {
  it('binds the label to the control and the help to its description', () => {
    render(
      <Field label="Name" help="Lowercase, no spaces." required>
        <Input value="" onChange={() => {}} />
      </Field>,
    );
    const input = screen.getByLabelText(/Name/);
    expect(input.getAttribute('aria-describedby')).toBeTruthy();
    expect(input).toHaveProperty('required', true);
    // The hint is outside the label: it must not be part of the name.
    expect(screen.getByLabelText(/Name/).getAttribute('aria-label')).toBeNull();
    expect(input.getAttribute('aria-label')).toBeNull();
  });

  it('replaces the help with the error rather than stacking them', () => {
    render(
      <Field label="Name" help="Lowercase." error="That name is taken.">
        <Input value="" onChange={() => {}} />
      </Field>,
    );
    expect(screen.getByRole('alert').textContent).toBe('That name is taken.');
    expect(screen.queryByText('Lowercase.')).toBeNull();
    expect(screen.getByLabelText('Name').getAttribute('aria-invalid')).toBe('true');
  });

  it('draws Select as the kit\'s own picker, with a real select underneath for the form', async () => {
    const onChange = vi.fn();
    render(
      <Field label="Cluster">
        <Select value="a" onChange={(e) => onChange(e.target.value)}>
          <option value="a">A</option>
          <option value="b">B</option>
        </Select>
      </Field>,
    );
    const trigger = screen.getByLabelText('Cluster');
    expect(trigger.tagName).toBe('BUTTON');
    expect(trigger.getAttribute('role')).toBe('combobox');
    await userEvent.click(trigger);
    await userEvent.click(screen.getByRole('option', { name: 'B' }));
    expect(onChange).toHaveBeenCalledWith('b');
  });

  it('renders a textarea that can be labelled and described the same way', () => {
    render(<Field label="Notes" help="Optional."><Textarea value="" onChange={() => {}} /></Field>);
    expect(screen.getByLabelText('Notes').tagName).toBe('TEXTAREA');
  });

  it('Checkbox is a real checkbox with a bound label', async () => {
    const onChange = vi.fn();
    render(<Checkbox checked={false} onChange={onChange} label="Ephemeral" help="Swept when idle." />);
    const box = screen.getByRole('checkbox', { name: 'Ephemeral' });
    await userEvent.click(box);
    expect(onChange).toHaveBeenCalledWith(true);
  });

  it('Switch reports role=switch, because "takes effect now" is not "will submit"', async () => {
    const onChange = vi.fn();
    render(<Switch checked onChange={onChange} label="Require MFA" help="Per provider." />);
    const sw = screen.getByRole('switch', { name: 'Require MFA' });
    expect(sw.getAttribute('aria-checked')).toBe('true');
    await userEvent.click(sw);
    expect(onChange).toHaveBeenCalledWith(false);
  });
});

describe('Headings and surfaces', () => {
  it('PageHeading names the object once, at title size, as the h1', () => {
    render(<PageHeading title="prod" description="Production" action={<Button>New</Button>} />);
    const h = screen.getByRole('heading', { level: 1, name: 'prod' });
    expect(h.className).toContain('text-lg');
    // The primary action is inside the heading, which is the only slot for it.
    expect(h.closest('[data-page-heading]')?.textContent).toContain('New');
  });

  it('PageHeading keeps the explainer behind "?" by default, and draws no rule', () => {
    render(<PageHeading title="prod" description="Where production workloads run." />);
    const about = screen.getByRole('button', { name: 'About this page' });
    expect(about.getAttribute('aria-expanded')).toBe('false');
    expect(screen.getByText('Where production workloads run.').hidden).toBe(true);
    fireEvent.click(about);
    expect(screen.getByText('Where production workloads run.').hidden).toBe(false);
    const row = screen.getByRole('heading', { level: 1 }).closest('[data-page-heading]')!;
    expect(row.className).not.toMatch(/border-b/);
  });

  it('a short status phrase is a status line, not an explainer', () => {
    render(<PageHeading title="prod" description="Ready to run" />);
    expect(screen.queryByRole('button', { name: 'About this page' })).toBeNull();
    expect(screen.getByText('Ready to run').hidden).toBe(false);
  });

  it('PageHeading shows a one-line description inline when the page asks for it', () => {
    render(<PageHeading title="prod" description="Production" explain="inline" />);
    expect(screen.queryByRole('button', { name: 'About this page' })).toBeNull();
    expect(screen.getByText('Production').hidden).toBe(false);
  });

  it('SectionTitle is an h2 at the section step, not an uppercase micro-label', () => {
    render(<SectionTitle title="Infrastructure" />);
    const h = screen.getByRole('heading', { level: 2, name: 'Infrastructure' });
    expect(h.className).toContain('text-sm');
    expect(h.className).not.toContain('uppercase');
  });

  it('Card is neither a box nor a pair of rules', () => {
    const { container } = render(<Card>x</Card>);
    const cls = container.firstElementChild!.className;
    expect(cls).not.toMatch(/\bborder|\bbg-panel\b|\brounded|shadow-/);
  });

  it('StatusTag is text with a dot — no ring, no pill, no uppercase', () => {
    const { container } = render(<StatusTag state="ready" />);
    const cls = container.firstElementChild!.className;
    // The word is ink; the dot carries the tone.
    expect(cls).toContain('text-ink');
    expect(container.querySelector('[aria-hidden]')!.className).toContain('bg-success');
    // The word comes from the map, in sentence case.
    expect(container.textContent).toBe('Ready');
    expect(cls).not.toMatch(/\bring-/);
    expect(cls).not.toContain('uppercase');
    expect(cls).not.toMatch(/\brounded-full\b/);
    expect(container.querySelector('.rounded-full')).toBeTruthy(); // the dot
  });

  it('TypeTag says what a thing is and carries no tone', () => {
    const { container } = render(<TypeTag>oci</TypeTag>);
    expect(container.firstElementChild!.className).toContain('text-ink-muted');
  });

  it('EmptyState renders no affordance of its own', () => {
    render(<EmptyState message="No users yet." hint="Everyone signs in through SSO." />);
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.getByText('No users yet.')).toBeTruthy();
  });

  it('Skeleton announces itself as busy instead of drawing a bare spinner', () => {
    const { container } = render(<Skeleton rows={3} />);
    expect(container.firstElementChild!.getAttribute('aria-busy')).toBe('true');
    expect(screen.getByText('Loading…')).toBeTruthy();
  });

  it('KeyValues is a definition list, so a label and its value are a pair', () => {
    const { container } = render(<KeyValues><KeyValue label="Cluster">cluster-a</KeyValue></KeyValues>);
    expect(container.querySelector('dl')).toBeTruthy();
    expect(container.querySelector('dt')!.textContent).toBe('Cluster');
    expect(container.querySelector('dd')!.textContent).toBe('cluster-a');
  });
});

interface Row { id: string; name: string }
const ROWS: Row[] = [{ id: 'env-dev', name: 'dev' }, { id: 'env-prod', name: 'prod' }];
const COLS = [
  { key: 'name', header: 'Environment', flex: true, render: (r: Row) => <NameCell name={r.name} sub={r.id} /> },
  { key: 'id', header: 'Id', width: '12rem', mono: true, render: (r: Row) => r.id },
];

describe('DataTable', () => {
  it('makes horizontally scrollable results keyboard accessible with their caption', () => {
    const wide = vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockReturnValue(900);
    const box = vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(390);
    render(<DataTable columns={COLS} rows={ROWS} rowKey={r => r.id} caption="Saved rows" />);
    expect(screen.getByRole('region', {name:'Saved rows'}).getAttribute('tabindex')).toBe('0');
    wide.mockRestore(); box.mockRestore();
  });
  it('has sentence-case headers, not uppercase micro-labels', () => {
    render(<DataTable columns={COLS} rows={ROWS} rowKey={(r) => r.id} caption="Environments" />);
    const th = screen.getByRole('columnheader', { name: 'Environment' });
    expect(th.className).not.toContain('uppercase');
    expect(th.className).toContain('text-xs');
  });

  it('draws no zebra — one hover surface is the whole row affordance', () => {
    const { container } = render(<DataTable columns={COLS} rows={ROWS} rowKey={(r) => r.id} />);
    expect(container.querySelector('tbody tr')!.className).not.toMatch(/odd:|even:/);
  });

  it('opens the row on click and on Enter, with no separate View button', async () => {
    const onRowClick = vi.fn();
    render(<DataTable columns={COLS} rows={ROWS} rowKey={(r) => r.id} onRowClick={onRowClick} />);
    expect(screen.queryByRole('button', { name: 'View' })).toBeNull();
    await userEvent.click(screen.getByText('prod'));
    expect(onRowClick).toHaveBeenCalledWith(ROWS[1]);
    const row = screen.getAllByRole('button')[0];
    row.focus();
    await userEvent.keyboard('{Enter}');
    expect(onRowClick).toHaveBeenCalledTimes(2);
  });

  it('carries the id under the name rather than in a column narrow enough to wrap it', () => {
    render(<DataTable columns={COLS} rows={ROWS} rowKey={(r) => r.id} />);
    const cell = screen.getByText('prod').parentElement!;
    expect(cell.textContent).toBe('prodenv-prod');
  });

  it('renders its own empty and loading states instead of a caller-side branch', () => {
    const { rerender } = render(
      <DataTable columns={COLS} rows={[]} rowKey={(r) => r.id} empty="No environments." />,
    );
    expect(screen.getByText('No environments.')).toBeTruthy();
    rerender(<DataTable columns={COLS} rows={[]} rowKey={(r) => r.id} loading />);
    expect(screen.getByText('Loading…')).toBeTruthy();
  });
});

describe('the kit is accessible as composed', () => {
  it('has no axe violations on a page built entirely from it', async () => {
    const { container } = render(
      <div>
        <PageHeading title="Environments" description="Backed by clusters." action={<Button variant="primary">New environment</Button>} />
        <SectionTitle title="All environments" />
        <DataTable columns={COLS} rows={ROWS} rowKey={(r) => r.id} onRowClick={() => {}} caption="Environments" />
        <Field label="Name" help="Lowercase."><Input value="" onChange={() => {}} /></Field>
        <Checkbox checked={false} onChange={() => {}} label="Ephemeral" />
        <Switch checked onChange={() => {}} label="Require MFA" />
        <StatusTag state="ready" />
        <KeyValues><KeyValue label="Cluster">cluster-a</KeyValue></KeyValues>
      </div>,
    );
    const results = await axe.run(container, {
      runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] },
    });
    const blocking = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
    expect(blocking.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
  });
});

describe('the icon size and the filled tone', () => {
  // could not be converted. They are the kit's two smallest additions and they
  // are what F2 rests on, so they are asserted rather than assumed.

  it('an icon button is square, and its accessible name is the aria-label', () => {
    render(<Button size="icon-sm" aria-label="Close panel" icon={<span aria-hidden>×</span>} />);
    const btn = screen.getByRole('button', { name: 'Close panel' });
    expect(btn.className).toMatch(/\bs-button-icon-sm\b/);
    // No horizontal padding: a glyph target that is wider than it is tall is
    // what made the old `sm` grow every toolbar it sat in.
    expect(btn.className).not.toMatch(/\bpx-/);
  });

  it('the md icon size matches the md button height, so they line up in a row', () => {
    render(<Button size="icon" aria-label="Refresh" icon={<span aria-hidden>↻</span>} />);
    const btn = screen.getByRole('button', { name: 'Refresh' });
    // 32 px, the md button's height.
    expect(btn.className).toMatch(/\bs-button-icon\b/);
  });

  it('a filled tone fills with the tone and writes in --action-fg', () => {
    render(<Button tone="danger">Delete environment</Button>);
    const btn = screen.getByRole('button', { name: 'Delete environment' });
    expect(btn.className).toMatch(/\bs-button-fill-danger\b/);
    // Not the outlined `danger` variant — this is the filled one.
    expect(btn.className).not.toMatch(/\bs-button-danger\b/);
  });

  it('a non-danger tone is not an action fill: it is the action', () => {
    render(<Button variant="primary" tone="success" size="sm">Approve</Button>);
    const btn = screen.getByRole('button', { name: 'Approve' });
    expect(btn.className).not.toMatch(/success/);
    expect(btn.className).toMatch(/\bs-button-fill\b/);
    expect(btn.className).toMatch(/\bs-button-sm\b/);
  });

  it('the outlined danger variant is untouched, so a destructive default stays outlined', () => {
    render(<Button variant="danger">Remove</Button>);
    const btn = screen.getByRole('button', { name: 'Remove' });
    // The fill is the panel, not the tone: only its hover tints it (strata.css).
    expect(btn.className).toMatch(/\bs-button-danger\b/);
    expect(btn.className).not.toMatch(/\bs-button-fill-danger\b/);
  });

  it('an icon button with no accessible name does not type-check', () => {
    // @ts-expect-error size="icon" requires aria-label
    const bad = <Button size="icon" icon={<span />} />;
    expect(bad).toBeTruthy();
  });
});

describe('the four that moved into the kit', () => {
  it('a segmented control draws one line system and one radius', () => {
    render(
      <SegmentedControl
        value="all"
        onChange={() => {}}
        segments={[{ value: 'all', label: 'All', count: 3 }, { value: 'mine', label: 'Mine' }]}
      />,
    );
    const group = screen.getByRole('radio', { name: /All/ }).parentElement!;
    expect(group.className).toMatch(/\bborder\b/);
    expect(group.className).not.toMatch(/\bring-1\b/);
    // The one arbitrary radius left in the product.
    expect(group.innerHTML).not.toMatch(/rounded-\[/);
  });

  it('a stat tile has no ring inside its card, and the number outweighs the label', () => {
    render(<StatTile label="Environments" value={12} icon={<span aria-hidden>·</span>} />);
    const label = screen.getByText('Environments');
    expect(label.className).toMatch(/font-medium/);
    expect(label.className).not.toMatch(/font-semibold/);
    expect(screen.getByText('12').className).toMatch(/text-2xl/);
    expect(label.closest('div')!.parentElement!.innerHTML).not.toMatch(/ring-1/);
  });

  it('a callout and an error are plain bordered boxes; the tone is only the icon or a dot', () => {
    for (const tone of ['success', 'danger', 'warning', 'info', 'violet', 'neutral'] as const) {
      const { container, unmount } = render(<Callout tone={tone}>Careful.</Callout>);
      const box = container.querySelector('[data-callout]')!;
      expect(box.className).toMatch(/\bborder\b.*\bbg-panel\b/);
      expect(box.className).not.toMatch(/-bg\b|max-w-/);
      expect(!!box.querySelector('[data-callout-dot]')).toBe(tone !== 'neutral');
      unmount();
    }
    const { container } = render(<ErrorState error={new Error('It broke.')} />);
    expect(container.querySelector('[data-error-state]')!.className).toMatch(/\bborder\b.*\bbg-panel\b/);
    expect(container.querySelector('[data-error-state]')!.className).not.toMatch(/-bg\b/);
  });

  it('a callout dismiss is a real button with a name, not a bare glyph', () => {
    render(<Callout tone="warning" onDismiss={() => {}}>Careful.</Callout>);
    const btn = screen.getByRole('button', { name: 'Dismiss' });
    // `size="icon-sm"`: a real target, not a 12 px "×".
    expect(btn.className).toMatch(/\bs-button-icon-sm\b/);
  });

  it('a search select wears the form border, not a ring', () => {
    render(
      <SearchSelect
        value=""
        onChange={() => {}}
        options={[{ value: 'a', label: 'Alpha' }]}
        placeholder="Pick one"
      />,
    );
    const trigger = screen.getByRole('button', { name: /Pick one/ });
    expect(trigger.className).toMatch(/border-edge-control/);
    expect(trigger.className).not.toMatch(/ring-1/);
  });

  it('a search select with no matches shows its message without an empty listbox', async () => {
    render(<SearchSelect value="" onChange={() => {}} options={[{ value: 'a', label: 'Alpha' }]} placeholder="Pick one" />);
    await userEvent.setup().click(screen.getByRole('button', { name: /Pick one/ }));
    expect(screen.getByRole('listbox')).toBeTruthy();
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'zzz' } });
    expect(screen.queryByRole('listbox')).toBeNull();
  });

  it('a search select keeps the label and the sublabel two words in its name', () => {
    render(<Field label="Repository"><SearchSelect value="r" onChange={() => {}} options={[{ value: 'r', label: 'payments', sublabel: 'acme/payments' }]} /></Field>);
    expect(screen.getByRole('button', { name: /payments acme\/payments/ })).toBeTruthy();
  });

  it('an invalid field wears the strong danger border, which holds 3:1 against the page', () => {
    render(<Field label="Name" error="That name is taken."><Input value="" onChange={() => {}} /></Field>);
    const input = screen.getByLabelText('Name');
    expect(input.className).toMatch(/\bborder-danger\b/);
    expect(input.className).not.toMatch(/border-danger-border/);
  });

  it('a radio is the kit’s, and it groups by name', () => {
    render(
      <>
        <Radio name="visibility" checked onChange={() => {}} label="Private" help="Only members." />
        <Radio name="visibility" checked={false} onChange={() => {}} label="Internal" />
      </>,
    );
    const a = screen.getByRole('radio', { name: 'Private' }) as HTMLInputElement;
    const b = screen.getByRole('radio', { name: 'Internal' }) as HTMLInputElement;
    expect(a.name).toBe('visibility');
    expect(b.name).toBe('visibility');
    expect(a.checked).toBe(true);
    // The help is outside the label, so it is not read on every focus.
    expect(a.labels![0].textContent).toBe('Private');
    expect(screen.getByText('Only members.')).toBeTruthy();
  });
});


// ---------------------------------------------------------------------------
// ---------------------------------------------------------------------------

describe('Button — the three icon shapes', () => {
  it('expresses a tone as a fill on a solid variant and a tint on a ghost one', () => {
    render(
      <>
        <Button variant="primary" tone="danger">Delete everything</Button>
        <Button variant="ghost" size="icon-sm" tone="danger" aria-label="Remove row" />
      </>,
    );
    const filled = screen.getByRole('button', { name: 'Delete everything' });
    const tinted = screen.getByRole('button', { name: 'Remove row' });
    // The fill is the tone; the tint is the tone as *text*, on nothing.
    expect(filled.className).toMatch(/\bs-button-fill-danger\b/);
    expect(tinted.className).toMatch(/\bs-button-tint-danger\b/);
    expect(tinted.className).not.toMatch(/\bs-button-fill-danger\b/);
  });

  it('has no solid accent button — the accent is identity, not action', () => {
    render(<Button variant="primary" tone="accent">Do the thing</Button>);
    const b = screen.getByRole('button', { name: 'Do the thing' });
    expect(b.className).toMatch(/\bs-button-link\b/);
    expect(b.className).not.toMatch(/\bs-button-(primary|fill)\b/);
  });

  it('reveal carries the focus half, which a hand-written one forgets', () => {
    render(<Button variant="ghost" size="icon-sm" reveal aria-label="Rename" />);
    const cls = screen.getByRole('button', { name: 'Rename' }).className;
    // The recipe carries the hover, focus and focus-within halves (asserted on strata.css in Button.recipes.test.ts).
    expect(cls).toMatch(/\bs-button-reveal\b/);
  });

  it('pressed reports the state as well as drawing it, and keeps a tone when given one', () => {
    render(
      <>
        <Button pressed onClick={() => {}}>Filters</Button>
        <Button pressed tone="danger" onClick={() => {}}>Errors only</Button>
        <Button pressed={false} onClick={() => {}}>Warnings</Button>
      </>,
    );
    const on = screen.getByRole('button', { name: 'Filters', pressed: true });
    expect(on.className).toMatch(/(^|\s)s-button-pressed(\s|$)/);
    // A toggle whose colour *is* its meaning keeps the colour while pressed.
    const errs = screen.getByRole('button', { name: 'Errors only', pressed: true });
    expect(errs.className).toMatch(/\bs-button-pressed-danger\b/);
    expect(errs.className).not.toMatch(/(^|\s)s-button-pressed(\s|$)/);
    // And `pressed={false}` is still a toggle, not an untoggled nothing.
    expect(screen.getByRole('button', { name: 'Warnings', pressed: false })).toBeTruthy();
  });

  it('draws an overlay control in its own contrast, not the theme’s', () => {
    render(<Button variant="overlay" size="icon-sm" aria-label="Copy image" />);
    const cls = screen.getByRole('button', { name: 'Copy image' }).className;
    // Over a photograph there is no token that is right in both themes.
    expect(cls).toMatch(/\bs-button-overlay\b/);
  });
});

describe('Tabs', () => {
  const TABS = [
    { value: 'code', label: 'Code' },
    { value: 'pulls', label: 'Pull requests', count: 3 },
    { value: 'gone', label: 'Archived', disabled: true },
  ];

  function Harness({ onChange }: { onChange?: (v: string) => void }) {
    const [v, setV] = useState('code');
    return (
      <>
        <Tabs
          label="Repository sections"
          idPrefix="repo"
          value={v}
          onChange={(next) => { setV(next); onChange?.(next); }}
          tabs={TABS}
        />
        <TabPanel value="code" active={v} idPrefix="repo">the files</TabPanel>
        <TabPanel value="pulls" active={v} idPrefix="repo">the pulls</TabPanel>
      </>
    );
  }

  it('is a named tablist of real tabs, not a row of buttons', () => {
    render(<Harness />);
    const list = screen.getByRole('tablist', { name: 'Repository sections' });
    expect(list).toBeTruthy();
    expect(screen.getByRole('tab', { name: /Code/, selected: true })).toBeTruthy();
    expect(screen.getByRole('tab', { name: /Pull requests/, selected: false })).toBeTruthy();
  });

  it('roves the tabindex, so Tab enters the row once and lands on the current tab', () => {
    render(<Harness />);
    expect(screen.getByRole('tab', { name: /Code/ }).getAttribute('tabindex')).toBe('0');
    expect(screen.getByRole('tab', { name: /Pull requests/ }).getAttribute('tabindex')).toBe('-1');
  });

  it('moves with the arrow keys and skips a disabled tab', async () => {
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    const code = screen.getByRole('tab', { name: /Code/ });
    code.focus();
    await userEvent.keyboard('{ArrowRight}');
    expect(onChange).toHaveBeenLastCalledWith('pulls');
    await userEvent.keyboard('{ArrowRight}');
    // `Archived` is disabled, so right from `pulls` wraps past it to `code`.
    expect(onChange).toHaveBeenLastCalledWith('code');
  });

  it('shows only the selected panel, and names it after its tab', async () => {
    render(<Harness />);
    expect(screen.getByRole('tabpanel').textContent).toBe('the files');
    await userEvent.click(screen.getByRole('tab', { name: /Pull requests/ }));
    const panel = screen.getByRole('tabpanel');
    expect(panel.textContent).toBe('the pulls');
    expect(panel.getAttribute('aria-labelledby')).toBe('repo-tab-pulls');
  });

  /**
   * What can be checked is the shape that produced it, and that is what
   * regressed: the row was a scroll container **and** carried the hairline its
   * children overlapped with a negative margin, which is one pixel of vertical
   * overflow in a box that `overflow-x: auto` has made scrollable in both
   * directions.
   */
  it('cannot overflow itself vertically, and never draws a bar', () => {
    render(<Harness />);
    const row = screen.getByRole('tablist');
    // No border on the scroller and no negative margin on anything inside it:
    // together those were one pixel of vertical overflow in a box that
    // `overflow-x: auto` had made scrollable in both axes.
    expect(row.className, 'the scroller must not draw a border its tabs overlap')
      .not.toMatch(/\bborder-b\b/);
    expect(row.className).not.toContain('-mb-px');
    for (const tab of screen.getAllByRole('tab')) {
      expect(tab.className, 'a tab must not overflow the scroller').not.toContain('-mb-px');
    }
    // The y axis is declared, not left to be forced to `auto` by the x axis.
    expect(row.className).toContain('overflow-x-auto');
    expect(row.className).toContain('overflow-y-hidden');
    expect(row.className).toContain('scrollbar-none');
    // The rule is a shadow on the wrapper, so it occupies no box.
    expect(row.parentElement!.className).toContain('tab-row-rule');
  });

  it('drops the rule where the surrounding chrome already draws one', () => {
    render(
      <Tabs label="Repository sections" rule={false} value="code" onChange={() => {}} tabs={TABS} />,
    );
    expect(screen.getByRole('tablist').parentElement!.className).not.toContain('tab-row-rule');
  });
});

describe('Popover and MenuButton', () => {
  it('says it opens something, and says whether it is open', async () => {
    render(
      <Popover label="Range">
        {() => <p>quick ranges</p>}
      </Popover>,
    );
    const trigger = screen.getByRole('button', { name: 'Range' });
    expect(trigger.getAttribute('aria-haspopup')).toBe('dialog');
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    await userEvent.click(trigger);
    expect(trigger.getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByText('quick ranges')).toBeTruthy();
  });

  it('closes on Escape and gives focus back to the trigger', async () => {
    render(<Popover label="Range">{() => <p>quick ranges</p>}</Popover>);
    const trigger = screen.getByRole('button', { name: 'Range' });
    await userEvent.click(trigger);
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByText('quick ranges')).toBeNull();
    // A dismissed overlay that drops focus
    // to <body> sends a keyboard user back to the top of the document.
    expect(document.activeElement).toBe(trigger);
  });

  it('a menu is a menu, and an item can close it', async () => {
    const onSelect = vi.fn();
    render(
      <MenuButton label="Refresh">
        {(close) => <MenuItem onSelect={() => { onSelect(); close(); }}>Every 30s</MenuItem>}
      </MenuButton>,
    );
    const trigger = screen.getByRole('button', { name: 'Refresh' });
    expect(trigger.getAttribute('aria-haspopup')).toBe('menu');
    await userEvent.click(trigger);
    await userEvent.click(screen.getByRole('menuitem', { name: 'Every 30s' }));
    expect(onSelect).toHaveBeenCalled();
    expect(screen.queryByRole('menuitem')).toBeNull();
  });
});

describe('ClickableCard, NavItem and AddCard', () => {
  it('a card reports its selection and never changes width when selected', () => {
    const { rerender } = render(<ClickableCard onClick={() => {}}>Stripe</ClickableCard>);
    const card = screen.getByRole('button', { name: 'Stripe', pressed: false });
    // One `border`, both ways — three of the twenty originals used `border-2`
    // when selected, so a row reflowed when you picked something in it.
    expect(card.className).toMatch(/\bborder\b/);
    expect(card.className).not.toMatch(/border-2/);
    rerender(<ClickableCard selected onClick={() => {}}>Stripe</ClickableCard>);
    const on = screen.getByRole('button', { name: 'Stripe', pressed: true });
    expect(on.className).toMatch(/bg-accent-weak/);
    expect(on.className).not.toMatch(/border-2/);
  });

  it('drops aria-pressed when the caller declares its own role', () => {
    render(
      <ClickableCard role="radio" aria-checked selected onClick={() => {}}>Standard</ClickableCard>,
    );
    const r = screen.getByRole('radio', { name: 'Standard' });
    expect(r.getAttribute('aria-checked')).toBe('true');
    expect(r.getAttribute('aria-pressed')).toBeNull();
  });

  it('a nav row is always the current page when it is active', () => {
    render(<NavItem active href="/app/org/billing" onClick={() => {}}>Billing</NavItem>);
    // Not a prop: a nav row that is active *is* the current page, and one of
    // the five copies this replaced had the fill without the attribute.
    expect(screen.getByRole('link', { name: 'Billing' }).getAttribute('aria-current')).toBe('page');
  });

  it('a nav row is a link: a plain click routes, a modified click is the browser\'s', () => {
    const onClick = vi.fn();
    render(<NavItem active={false} href="/app/control/users" onClick={onClick}>Users</NavItem>);
    const link = screen.getByRole('link', { name: 'Users' });
    expect(link.getAttribute('href')).toBe('/app/control/users');
    fireEvent.click(link, { metaKey: true });
    expect(onClick).not.toHaveBeenCalled();
    fireEvent.click(link);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('a status word and its tone come from one map', () => {
    const { container } = render(<><StatusTag state="disabled" /><StatusTag state="failed" label="2 of 3 failed" /></>);
    const [disabled, failed] = Array.from(container.querySelectorAll('[data-state]'));
    // Disabled is a state, not a failure: neutral, never the danger red.
    expect(disabled.querySelector('[aria-hidden]')!.className).not.toContain('bg-danger');
    expect(disabled.textContent).toBe('Disabled');
    expect(failed.querySelector('[aria-hidden]')!.className).toContain('bg-danger');
    expect(failed.textContent).toBe('2 of 3 failed');
  });

  it('an add-card is one dashed edge, not two', () => {
    render(<AddCard label="Add panel" onClick={() => {}} />);
    const cls = screen.getByRole('button', { name: 'Add panel' }).className;
    expect(cls).toMatch(/border-dashed/);
    expect(cls).not.toMatch(/border-2/);
  });
});

describe('TypeTag and Input adornments', () => {
  it('a removable tag owns its own dismiss, with a real name', async () => {
    const onRemove = vi.fn();
    render(
      <TypeTag onRemove={onRemove} removeLabel="Remove scope files:global:own">
        files:global:own
      </TypeTag>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Remove scope files:global:own' }));
    expect(onRemove).toHaveBeenCalled();
  });

  it('a plain tag has no control in it at all', () => {
    render(<TypeTag>repository</TypeTag>);
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('a field makes room for its own adornment, so long text cannot run under it', () => {
    render(
      <Field label="Search">
        <Input prefix={<span>⌕</span>} suffix={<Button size="icon-sm" variant="ghost" aria-label="Clear" />} />
      </Field>,
    );
    const input = screen.getByLabelText('Search');
    expect(input.className).toMatch(/pl-9/);
    expect(input.className).toMatch(/pr-10/);
    expect(screen.getByRole('button', { name: 'Clear' })).toBeTruthy();
  });
});

describe('SplitPane', () => {
  /**
   * The primitive exists because the one drag-resize in the product had no
   * keyboard at all: the handle was a `<div>` with a `mousedown` listener, so
   * a keyboard user could not move it and a screen reader met an unnamed box.
   */
  it('is a named, valued, focusable separator — not a div with a mousedown', async () => {
    render(
      <SplitPane label="Preview width" min={100} max={400} defaultWidth={200} stackBelow={0} secondary={<p>pane</p>}>
        <p>page</p>
      </SplitPane>,
    );
    const sep = screen.getByRole('separator', { name: 'Preview width' });
    expect(sep.getAttribute('aria-orientation')).toBe('vertical');
    expect(sep.getAttribute('aria-valuenow')).toBe('200');
    expect(sep.getAttribute('aria-valuemin')).toBe('100');
    expect(sep.getAttribute('aria-valuemax')).toBe('400');
    expect(sep.getAttribute('tabindex')).toBe('0');
  });

  it('resizes from the keyboard, and clamps at its own limits', async () => {
    render(
      <SplitPane label="Preview width" min={100} max={400} defaultWidth={200} stackBelow={0} secondary={<p>pane</p>}>
        <p>page</p>
      </SplitPane>,
    );
    const sep = screen.getByRole('separator', { name: 'Preview width' });
    sep.focus();
    await userEvent.keyboard('{ArrowLeft}');
    expect(sep.getAttribute('aria-valuenow')).toBe('224');
    await userEvent.keyboard('{ArrowRight}{ArrowRight}');
    expect(sep.getAttribute('aria-valuenow')).toBe('176');
    await userEvent.keyboard('{End}');
    expect(sep.getAttribute('aria-valuenow')).toBe('100');
  });

  it('renders the page alone, with no separator, when there is no second pane', () => {
    render(<SplitPane label="Preview width" secondary={null}><p>page</p></SplitPane>);
    expect(screen.queryByRole('separator')).toBeNull();
    expect(screen.getByText('page')).toBeTruthy();
  });

  describe('minPrimary (opt-in)', () => {
    let containerWidth = 0;
    const realClientWidth = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientWidth');
    const resizeTo = (n: number) => { containerWidth = n; act(() => { window.dispatchEvent(new Event('resize')); }); };
    beforeEach(() => {
      vi.stubGlobal('ResizeObserver', undefined);
      Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get: () => containerWidth });
    });
    afterEach(() => {
      vi.unstubAllGlobals();
      if (realClientWidth) Object.defineProperty(HTMLElement.prototype, 'clientWidth', realClientWidth);
      window.localStorage.clear();
    });
    const pane = (props: { minPrimary?: number } = {}) => (
      <SplitPane label="Agents width" min={320} max={1200} defaultWidth={560} stackBelow={0} storageKey="split.test" secondary={<p>pane</p>} {...props}>
        <p>page</p>
      </SplitPane>
    );
    const panel = () => screen.getByText('pane').parentElement as HTMLElement;

    it('clamps the first render so the first pane keeps its minimum, without forgetting the remembered width', () => {
      containerWidth = 1048;
      window.localStorage.setItem('split.test', '700');
      render(pane({ minPrimary: 480 }));
      const sep = screen.getByRole('separator', { name: 'Agents width' });
      // 1048 - 480 - 4 (separator) = 564, below the remembered 700.
      expect(sep.getAttribute('aria-valuenow')).toBe('564');
      expect(panel().style.width).toBe('564px');
      expect(window.localStorage.getItem('split.test')).toBe('700');
    });

    it('re-clamps when the container resizes, and gives the width back when there is room', () => {
      containerWidth = 1600;
      render(pane({ minPrimary: 480 }));
      const sep = screen.getByRole('separator', { name: 'Agents width' });
      expect(sep.getAttribute('aria-valuenow')).toBe('560');
      resizeTo(900);
      expect(sep.getAttribute('aria-valuenow')).toBe('416');
      expect(panel().style.width).toBe('416px');
      resizeTo(1600);
      expect(sep.getAttribute('aria-valuenow')).toBe('560');
    });

    it('stacks instead of squeezing when both minimums do not fit, and comes back beside it when they do', () => {
      containerWidth = 1200;
      const { container } = render(pane({ minPrimary: 480 }));
      expect(screen.getByRole('separator')).toBeTruthy();
      resizeTo(792); // 792 - 480 - 4 = 308 < the pane's 320
      expect(screen.queryByRole('separator')).toBeNull();
      expect((container.firstChild as HTMLElement).className).toContain('flex-col');
      expect(screen.getByText('pane')).toBeTruthy();
      resizeTo(804); // exactly 480 + 4 + 320
      expect(screen.getByRole('separator').getAttribute('aria-valuenow')).toBe('320');
    });

    it('keeps the keyboard inside the clamp', async () => {
      containerWidth = 1000;
      render(pane({ minPrimary: 480 }));
      const sep = screen.getByRole('separator', { name: 'Agents width' });
      expect(sep.getAttribute('aria-valuenow')).toBe('516');
      sep.focus();
      await userEvent.keyboard('{ArrowLeft}');
      expect(sep.getAttribute('aria-valuenow')).toBe('516');
      await userEvent.keyboard('{ArrowRight}');
      expect(sep.getAttribute('aria-valuenow')).toBe('492');
    });

    it('reports the real ceiling in aria-valuemax', () => {
      containerWidth = 1000;
      render(pane({ minPrimary: 480 }));
      // 1000 - 480 - 4 = 516, not the caller's 1200.
      expect(screen.getByRole('separator').getAttribute('aria-valuemax')).toBe('516');
    });

    it('stores the viewer\'s intent, not the width the window clamped it to', async () => {
      containerWidth = 1000;
      window.localStorage.setItem('split.test', '700');
      render(pane({ minPrimary: 480 }));
      const sep = screen.getByRole('separator', { name: 'Agents width' });
      sep.focus();
      await userEvent.keyboard('{ArrowLeft}'); // pushes at the 516 ceiling
      expect(window.localStorage.getItem('split.test')).toBe('700');
      await userEvent.keyboard('{ArrowRight}'); // a real choice below it
      expect(window.localStorage.getItem('split.test')).toBe('492');
      resizeTo(1600);
      expect(sep.getAttribute('aria-valuenow')).toBe('492');
    });

    // Card 280, conversation 480, ReadoutSplit's 16 px gap.
    // Threshold 480 + 16 + 280 = 776, so 1024 with the nav open (~792) is side by side.
    const card = (extra: { storageKey?: string } = {}) => (
      <SplitPane label="Agents width" min={280} max={1200} defaultWidth={560} stackBelow={0} storageKey="split.test" minPrimary={480} gap={16} secondary={<p>pane</p>} {...extra}>
        <p>page</p>
      </SplitPane>
    );

    it('with a gap, fits side by side down to minPrimary + gap + min and stacks below it', () => {
      containerWidth = 792;
      render(card());
      const sep = screen.getByRole('separator', { name: 'Agents width' });
      expect(sep.getAttribute('aria-valuenow')).toBe('296'); // 792 - 480 - 16
      expect(sep.style.width).toBe('16px');
      resizeTo(776);
      expect(screen.getByRole('separator').getAttribute('aria-valuenow')).toBe('280');
      resizeTo(775);
      expect(screen.queryByRole('separator')).toBeNull();
      expect(screen.getByText('pane')).toBeTruthy();
    });

    it('reads the width remembered under a new storage key when the caller switches keys', () => {
      containerWidth = 1600;
      window.localStorage.setItem('split.a', '400');
      window.localStorage.setItem('split.b', '600');
      const { rerender } = render(card({ storageKey: 'split.a' }));
      expect(screen.getByRole('separator').getAttribute('aria-valuenow')).toBe('400');
      rerender(card({ storageKey: 'split.b' }));
      expect(screen.getByRole('separator').getAttribute('aria-valuenow')).toBe('600');
    });

    it('hosts that keep one key (or none) keep the chosen width across re-renders', () => {
      containerWidth = 1600;
      // A fixed key, as a single-pane host uses it: a keyboard resize sticks through a re-render.
      const { rerender, unmount } = render(card({ storageKey: 'split.fixed' }));
      const sep = () => screen.getByRole('separator');
      sep().focus();
      fireEvent.keyDown(sep(), { key: 'ArrowLeft' });
      const chosen = sep().getAttribute('aria-valuenow');
      expect(chosen).not.toBe('560');
      rerender(card({ storageKey: 'split.fixed' }));
      expect(sep().getAttribute('aria-valuenow')).toBe(chosen);
      expect(window.localStorage.getItem('split.fixed')).toBe(chosen);
      unmount();
      // No key at all (the kit gallery's specimen): nothing is read or written, and the width holds.
      const plain = (label: string) => (
        <SplitPane label="Gallery pane width" min={80} max={260} defaultWidth={160} stackBelow={0} secondary={<p>{label}</p>}>
          <p>page</p>
        </SplitPane>
      );
      const view = render(plain('one'));
      fireEvent.keyDown(sep(), { key: 'ArrowLeft' });
      const plainChosen = sep().getAttribute('aria-valuenow');
      expect(plainChosen).not.toBe('160');
      view.rerender(plain('two'));
      expect(sep().getAttribute('aria-valuenow')).toBe(plainChosen);
      expect(Object.keys(window.localStorage).filter(k => k !== 'split.fixed')).toEqual([]);
    });

    it('measures the content box, so padding (a page gutter) is outside both minimums', () => {
      containerWidth = 792;
      const { container } = render(card());
      const root = container.firstChild as HTMLElement;
      root.style.paddingLeft = '25.6px';
      root.style.paddingRight = '25.6px';
      resizeTo(792); // 792 - 51.2 = 740.8 visible; 740.8 - 480 - 16 = 244.8 < 280
      expect(screen.queryByRole('separator')).toBeNull();
      resizeTo(827.2); // 776 visible
      expect(screen.getByRole('separator').getAttribute('aria-valuenow')).toBe('280');
    });

    it('shows a short grip in the gap at rest', () => {
      containerWidth = 1600;
      render(card());
      const grip = screen.getByRole('separator').querySelector('[data-split-grip]') as HTMLElement;
      expect(grip.className).toContain('h-8');
      expect(grip.className).not.toMatch(/(^| )h-full/);
    });

    it('stores a drag once, when it ends', () => {
      containerWidth = 1600;
      const setItem = vi.spyOn(Storage.prototype, 'setItem');
      render(card());
      const sep = screen.getByRole('separator', { name: 'Agents width' });
      fireEvent.mouseDown(sep, { clientX: 1000 });
      fireEvent.mouseMove(window, { clientX: 990 });
      fireEvent.mouseMove(window, { clientX: 980 });
      fireEvent.mouseMove(window, { clientX: 960 });
      expect(setItem).not.toHaveBeenCalled();
      expect(sep.getAttribute('aria-valuenow')).toBe('600');
      fireEvent.mouseUp(window);
      expect(setItem).toHaveBeenCalledTimes(1);
      expect(window.localStorage.getItem('split.test')).toBe('600');
      setItem.mockRestore();
    });

    it('changes nothing for callers that do not opt in', () => {
      containerWidth = 792;
      render(pane());
      const sep = screen.getByRole('separator', { name: 'Agents width' });
      expect(sep.getAttribute('aria-valuenow')).toBe('560');
      expect(panel().style.width).toBe('560px');
    });
  });
});

describe('the kit as a whole has no accessibility violations', () => {
  it('passes axe over every new primitive at once', async () => {
    const { container } = render(
      <div>
        <Tabs label="Sections" value="a" onChange={() => {}} tabs={[{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }]} />
        <Button variant="ghost" size="icon-sm" tone="danger" reveal aria-label="Remove" />
        <Button pressed onClick={() => {}}>Toggle</Button>
        <ClickableCard onClick={() => {}}>A card</ClickableCard>
        <NavItem active href="/app/a" onClick={() => {}}>A row</NavItem>
        <AddCard label="Add one" onClick={() => {}} />
        <TypeTag onRemove={() => {}} removeLabel="Remove tag">tag</TypeTag>
        <MenuButton label="Menu">{() => <MenuItem onSelect={() => {}}>One</MenuItem>}</MenuButton>
        <SplitPane label="Preview width" stackBelow={0} secondary={<p>pane</p>}><p>page</p></SplitPane>
      </div>,
    );
    const results = await axe.run(container, {
      runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] },
    });
    expect(results.violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);
  });
});
