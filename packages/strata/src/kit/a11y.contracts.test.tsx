// @vitest-environment jsdom
/**
 * The keyboard and naming contracts of the pickers, the popover, the context
 * menu, the status bar legend, the clickable table and the live log, each
 * checked the way a keyboard or screen-reader user meets it.
 */
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useState } from 'react';
import { Field, FileInput, Input, Switch } from './Field';
import { Listbox } from './Listbox';
import { MultiSearchSelect, SearchSelect } from './SearchSelect';
import { Popover } from './Popover';
import { Menu } from './Menu';
import { StatusBar } from './StatusBar';
import { CommandBlock } from './CommandBlock';
import { Tabs } from './Tabs';
import { DataTable } from './DataTable';
import { LogView, ANNOUNCE_EVERY_MS } from './LogView';
import { TimeSeriesChart } from './charts/TimeSeriesChart';
import { axeCheck, focusableInsideAriaHidden, labelInNameMismatches } from './testing';
import { inertProps } from './testutil/inertProps';

afterEach(() => { cleanup(); vi.useRealTimers(); vi.restoreAllMocks(); });

const REGIONS = [
  { value: 'us-east-1', label: 'us-east-1' },
  { value: 'eu-west-1', label: 'eu-west-1', disabled: true },
  { value: 'eu-central-1', label: 'eu-central-1' },
  { value: 'ap-south-1', label: 'ap-south-1' },
];

function Region({ inField = true, onChange = vi.fn() }: { inField?: boolean; onChange?: (v: string) => void }) {
  const [v, setV] = useState('us-east-1');
  const box = <Listbox value={v} onChange={(x) => { setV(x); onChange(x); }} options={REGIONS} ariaLabel={inField ? undefined : 'Region'} />;
  return <>{inField ? <Field label="Region">{box}</Field> : box}<button type="button">After</button></>;
}

describe('Listbox is a select-only combobox', () => {
  it('is named by its label and then the value it shows', () => {
    render(<Region />);
    const cb = screen.getByRole('combobox', { name: 'Region us-east-1' });
    expect(cb).toHaveAttribute('aria-expanded', 'false');
    expect(labelInNameMismatches(document.body, { startsWith: false })).toEqual([]);
  });

  it('takes ariaLabel when there is no Field, and still says the value', () => {
    render(<Region inField={false} />);
    expect(screen.getByRole('combobox', { name: 'Region us-east-1' })).toBeInTheDocument();
  });

  it('opens on the selected option, walks enabled options, and Enter picks with focus kept on the trigger', async () => {
    const onChange = vi.fn();
    render(<Region onChange={onChange} />);
    const cb = screen.getByRole('combobox');
    cb.focus();
    await userEvent.keyboard('{ArrowDown}');
    expect(cb).toHaveAttribute('aria-expanded', 'true');
    const active = () => document.getElementById(cb.getAttribute('aria-activedescendant') ?? '')?.textContent;
    expect(active()).toContain('us-east-1');
    await userEvent.keyboard('{ArrowDown}');
    expect(active()).toContain('eu-central-1'); // the disabled eu-west-1 is skipped
    await userEvent.keyboard('{End}');
    expect(active()).toContain('ap-south-1');
    await userEvent.keyboard('{Home}');
    expect(active()).toContain('us-east-1');
    await userEvent.keyboard('{ArrowDown}{Enter}');
    expect(onChange).toHaveBeenLastCalledWith('eu-central-1');
    expect(cb).toHaveAttribute('aria-expanded', 'false');
    expect(cb).toHaveFocus();
    expect(cb).toHaveAccessibleName('Region eu-central-1');
  });

  it('marks the chosen option selected and every other option not selected, and moves the mark with a pick', async () => {
    render(<Region />);
    const cb = screen.getByRole('combobox');
    cb.focus();
    await userEvent.keyboard('{ArrowDown}');
    const states = () => screen.getAllByRole('option').map((o) => [o.textContent?.trim(), o.getAttribute('aria-selected')]);
    expect(states()).toEqual([['us-east-1', 'true'], ['eu-west-1', 'false'], ['eu-central-1', 'false'], ['ap-south-1', 'false']]);
    expect(screen.getByRole('option', { selected: true })).toHaveTextContent('us-east-1');
    await userEvent.keyboard('{ArrowDown}{Enter}');
    await userEvent.keyboard('{ArrowDown}');
    expect(screen.getByRole('option', { selected: true })).toHaveTextContent('eu-central-1');
    expect(states().filter(([, s]) => s === 'true')).toHaveLength(1);
  });

  it('type-ahead moves to the option starting with the typed letters', async () => {
    render(<Region />);
    const cb = screen.getByRole('combobox');
    cb.focus();
    await userEvent.keyboard('{Enter}');
    await userEvent.keyboard('ap');
    expect(document.getElementById(cb.getAttribute('aria-activedescendant') ?? '')?.textContent).toContain('ap-south-1');
    await userEvent.keyboard(' ');
    expect(cb).toHaveAccessibleName('Region ap-south-1');
  });

  it('Escape closes without picking and focus stays on the trigger', async () => {
    const onChange = vi.fn();
    render(<Region onChange={onChange} />);
    const cb = screen.getByRole('combobox');
    cb.focus();
    await userEvent.keyboard('{ArrowDown}{ArrowDown}{Escape}');
    expect(cb).toHaveAttribute('aria-expanded', 'false');
    expect(cb).toHaveFocus();
    expect(onChange).not.toHaveBeenCalled();
  });

  it('options are not tab stops', async () => {
    render(<Region />);
    const cb = screen.getByRole('combobox');
    cb.focus();
    await userEvent.keyboard('{ArrowDown}');
    for (const o of screen.getAllByRole('option')) expect(o).not.toHaveAttribute('tabindex', '0');
  });

  it('passes axe open and closed', async () => {
    render(<Region />);
    expect(await axeCheck(document.body)).toEqual([]);
    screen.getByRole('combobox').focus();
    await userEvent.keyboard('{ArrowDown}');
    expect(await axeCheck(document.body)).toEqual([]);
  });
});

describe('SearchSelect', () => {
  it('takes its Field label and then its value as its name', () => {
    render(<Field label="Repository"><SearchSelect value="api" onChange={() => {}} options={[{ value: 'api', label: 'api' }]} /></Field>);
    expect(screen.getByRole('button', { name: 'Repository api' })).toBeInTheDocument();
    expect(labelInNameMismatches(document.body)).toEqual([]);
  });
});

describe('SearchSelect clears from the keyboard', () => {
  const OPTS = [{ value: 'api', label: 'api' }, { value: 'web', label: 'web' }];
  function Repo({ onChange = vi.fn() }: { onChange?: (v: string) => void }) {
    const [v, setV] = useState('api');
    return <Field label="Repository"><SearchSelect value={v} onChange={(x) => { setV(x); onChange(x); }} options={OPTS} /></Field>;
  }

  it('the clear control is its own named button, outside the trigger, and returns focus to the trigger', async () => {
    const onChange = vi.fn();
    render(<Repo onChange={onChange} />);
    const trigger = screen.getByRole('button', { name: 'Repository api' });
    const clear = screen.getByRole('button', { name: 'Clear Repository' });
    expect(trigger.contains(clear)).toBe(false);
    expect(trigger.querySelector('button, [role="button"], svg[onclick]')).toBeNull();
    trigger.focus();
    await userEvent.tab();
    expect(clear).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    expect(onChange).toHaveBeenCalledWith('');
    expect(screen.getByRole('button', { name: /^Repository/ })).toHaveFocus();
    expect(screen.queryByRole('button', { name: 'Clear Repository' })).toBeNull();
  });

  it('Delete and Backspace on the trigger clear it, and focus stays on the trigger', async () => {
    const onChange = vi.fn();
    render(<Repo onChange={onChange} />);
    const trigger = screen.getByRole('button', { name: 'Repository api' });
    trigger.focus();
    await userEvent.keyboard('{Delete}');
    expect(onChange).toHaveBeenLastCalledWith('');
    expect(trigger).toHaveFocus();
    cleanup();
    render(<Repo onChange={onChange} />);
    screen.getByRole('button', { name: 'Repository api' }).focus();
    await userEvent.keyboard('{Backspace}');
    expect(onChange).toHaveBeenLastCalledWith('');
  });

  it('a disabled picker offers no clear, and ariaLabel names the clear when there is no Field', () => {
    render(<SearchSelect value="api" onChange={() => {}} options={OPTS} disabled ariaLabel="Repository" />);
    expect(screen.queryByRole('button', { name: /^Clear/ })).toBeNull();
    cleanup();
    render(<SearchSelect value="api" onChange={() => {}} options={OPTS} ariaLabel="Repository" />);
    expect(screen.getByRole('button', { name: 'Clear Repository' })).toBeInTheDocument();
  });

  it('Tab out of the open search closes it, and typing says how many rows match', async () => {
    render(<><Repo /><button type="button">After</button></>);
    await userEvent.click(screen.getByRole('button', { name: 'Repository api' }));
    const search = screen.getByRole('combobox');
    await userEvent.type(search, 'we');
    expect(screen.getAllByRole('status').map((n) => n.textContent)).toContain('1 match');
    await userEvent.tab();
    expect(screen.queryByRole('listbox')).toBeNull();
  });

  it('passes axe with a value, closed and open', async () => {
    render(<Repo />);
    expect(await axeCheck(document.body)).toEqual([]);
    await userEvent.click(screen.getByRole('button', { name: 'Repository api' }));
    expect(await axeCheck(document.body)).toEqual([]);
  });
});

describe('MultiSearchSelect chips', () => {
  const PEOPLE = [{ value: 'lee', label: 'Lee Wong' }, { value: 'ana', label: 'Ana Ruiz' }, { value: 'sam', label: 'Sam Ito' }];
  function Reviewers({ start = ['lee', 'ana', 'sam'] }: { start?: string[] }) {
    const [v, setV] = useState(start);
    return <><Field label="Reviewers"><MultiSearchSelect values={v} onChange={setV} options={PEOPLE} placeholder="Add a reviewer…" /></Field><button type="button">After</button></>;
  }

  it('are a list named by the label, and the picker\'s name says what is chosen', () => {
    render(<Reviewers start={['lee', 'ana']} />);
    const list = screen.getByRole('list', { name: 'Reviewers' });
    expect(list.querySelectorAll('li')).toHaveLength(2);
    expect(screen.getByRole('button', { name: 'Reviewers 2 chosen: Lee Wong, Ana Ruiz. Add a reviewer…' })).toBeInTheDocument();
    expect(labelInNameMismatches(document.body)).toEqual([]);
  });

  it('a remove target is 24 by 24', () => {
    render(<Reviewers />);
    for (const b of screen.getAllByRole('button', { name: /^Remove / })) expect(b.className).toMatch(/\bh-6\b.*\bw-6\b|\bw-6\b.*\bh-6\b/);
  });

  it('after a removal focus goes to the next chip, else the previous, else the picker', async () => {
    render(<Reviewers />);
    await userEvent.click(screen.getByRole('button', { name: 'Remove Ana Ruiz' }));
    expect(screen.getByRole('button', { name: 'Remove Sam Ito' })).toHaveFocus();
    expect(screen.getAllByRole('status').map((n) => n.textContent)).toContain('Removed Ana Ruiz');
    await userEvent.keyboard('{Enter}');
    expect(screen.getByRole('button', { name: 'Remove Lee Wong' })).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    expect(screen.getByRole('button', { name: /^Reviewers/ })).toHaveFocus();
    expect(document.activeElement).not.toBe(document.body);
  });

  it('passes axe with chips', async () => {
    render(<Reviewers />);
    expect(await axeCheck(document.body)).toEqual([]);
  });
});

describe('Popover is a non-modal dialog', () => {
  function Filters() {
    return (
      <>
        <Popover label="Filters">{(close) => <><Input aria-label="Owner" value="" onChange={() => {}} /><button type="button" onClick={close}>Apply</button></>}</Popover>
        <button type="button">Next</button>
      </>
    );
  }

  it('moves focus in on open, is named by its trigger, and Escape returns focus', async () => {
    render(<Filters />);
    const trigger = screen.getByRole('button', { name: 'Filters' });
    await userEvent.click(trigger);
    const dialog = await screen.findByRole('dialog', { name: 'Filters' });
    await vi.waitFor(() => expect(screen.getByRole('textbox', { name: 'Owner' })).toHaveFocus());
    expect(dialog).toContainElement(document.activeElement as HTMLElement);
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(trigger).toHaveFocus();
  });

  it('Tab from the trigger goes into the panel', async () => {
    render(<Filters />);
    const trigger = screen.getByRole('button', { name: 'Filters' });
    await userEvent.click(trigger);
    await screen.findByRole('dialog');
    trigger.focus();
    await userEvent.tab();
    expect(screen.getByRole('dialog')).toContainElement(document.activeElement as HTMLElement);
  });

  it('a title names the dialog', async () => {
    render(<Popover label="Filters" title="Filter the runs">{() => <button type="button">Apply</button>}</Popover>);
    await userEvent.click(screen.getByRole('button', { name: 'Filters' }));
    expect(await screen.findByRole('dialog', { name: 'Filter the runs' })).toBeInTheDocument();
  });
});

describe('ContextMenu target', () => {
  it('keeps no aria-expanded or popup state, is a named group, and opens with Shift+F10', async () => {
    render(<Menu trigger="context" aria-label="Run actions" items={[{ label: 'Rerun', onSelect: () => {} }]}><span>run 42</span></Menu>);
    const target = screen.getByRole('group', { name: 'Run actions' });
    expect(target).not.toHaveAttribute('aria-expanded');
    expect(target).not.toHaveAttribute('aria-haspopup');
    expect(target).toHaveAttribute('aria-keyshortcuts', 'Shift+F10 ContextMenu');
    target.focus();
    fireEvent.keyDown(target, { key: 'F10', shiftKey: true });
    expect(await screen.findByRole('menu', { name: 'Run actions' })).toBeInTheDocument();
  });
});

describe('Menu from a button', () => {
  it('is named by its trigger', async () => {
    render(<Menu label="Actions" items={[{ label: 'Rename', onSelect: () => {} }, { label: 'Delete', onSelect: () => {} }]} />);
    await userEvent.click(screen.getByRole('button', { name: 'Actions' }));
    expect(await screen.findByRole('menu', { name: 'Actions' })).toBeInTheDocument();
  });

  it('an icon trigger names its menu with its aria-label', async () => {
    render(<Menu size="icon" aria-label="More for run 42" items={[{ label: 'Rerun', onSelect: () => {} }]} />);
    await userEvent.click(screen.getByRole('button', { name: 'More for run 42' }));
    expect(await screen.findByRole('menu', { name: 'More for run 42' })).toBeInTheDocument();
  });
});

describe('FileInput Remove', () => {
  it('shows only with a file, comes after the drop area, and is named with the file', () => {
    render(<FileInput label="Logo" onSelect={() => {}} onClear={() => {}} />);
    expect(screen.queryByRole('button', { name: /Remove/ })).toBeNull();
    cleanup();
    render(<FileInput label="Logo" fileName="acme.svg" onSelect={() => {}} onClear={() => {}} />);
    const input = screen.getByLabelText('Logo');
    const remove = screen.getByRole('button', { name: 'Remove acme.svg' });
    expect(input.compareDocumentPosition(remove) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(remove.className).toMatch(/\bmin-h-6\b/);
    expect(labelInNameMismatches(document.body, { startsWith: true })).toEqual([]);
  });
});

describe('Tabs with a count', () => {
  it('names the tab with the label and the count apart', () => {
    render(<Tabs label="Repository" value="code" onChange={() => {}} tabs={[{ value: 'code', label: 'Code' }, { value: 'pulls', label: 'Pull requests', count: 3 }]} />);
    expect(screen.getByRole('tab', { name: 'Pull requests 3' })).toBeInTheDocument();
  });
});

describe('CommandBlock download', () => {
  it('saves the given text, with its type and file name, not the page', async () => {
    const blobs: Blob[] = [];
    const created = vi.fn((b: Blob) => { blobs.push(b); return 'blob:config'; });
    Object.assign(URL, { createObjectURL: created, revokeObjectURL: vi.fn() });
    let saved: { href: string; download: string } | null = null;
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) { saved = { href: this.getAttribute('href') ?? '', download: this.download }; });
    render(<CommandBlock label="Configure the CLI" command="acme login" download={{ label: 'Download config', filename: 'acme.yaml', text: 'org: acme\n', type: 'application/yaml' }} />);
    await userEvent.click(screen.getByRole('button', { name: 'Download config' }));
    expect(saved).toEqual({ href: 'blob:config', download: 'acme.yaml' });
    expect(blobs[0].type).toBe('application/yaml');
    const text = await new Promise<string>((done) => { const r = new FileReader(); r.onload = () => done(String(r.result)); r.readAsText(blobs[0]); });
    expect(text).toBe('org: acme\n');
  });
});

describe('StatusBar legend', () => {
  it('each legend entry\'s name starts with its visible words', () => {
    render(<StatusBar label="Rollout" total={4} onSelect={() => {}} segments={[{ state: 'up_to_date', count: 3, label: 'Up to date' }, { state: 'blocked', count: 1, label: 'Blocked' }]} />);
    expect(labelInNameMismatches(document.body, { startsWith: true })).toEqual([]);
  });

  it('each filter button is at least 24 px high (target size)', () => {
    render(<StatusBar label="Rollout" total={4} onSelect={() => {}} segments={[{ state: 'up_to_date', count: 3, label: 'Up to date' }, { state: 'blocked', count: 1, label: 'Blocked' }]} />);
    const legend = screen.getByRole('list', { name: 'Rollout, by state' });
    const buttons = legend.querySelectorAll('button');
    expect(buttons.length).toBe(2);
    for (const b of buttons) expect(b.className).toMatch(/\bmin-h-6\b/);
  });
});

describe('DataTable with a control inside a clickable row', () => {
  it('warns once in development and names the supported patterns', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    render(
      <DataTable
        caption="Runs"
        rows={[{ id: 'a' }, { id: 'b' }]}
        rowKey={(r) => r.id}
        onRowClick={() => {}}
        columns={[{ key: 'id', header: 'Run', render: (r) => <a href={`#/${r.id}`}>{r.id}</a> }]}
      />,
    );
    const msgs = warn.mock.calls.map((c) => String(c[0])).filter((m) => m.startsWith('DataTable:'));
    expect(msgs).toHaveLength(1);
    expect(msgs[0]).toMatch(/rowHref/);
    expect(msgs[0]).toMatch(/rowTarget="inner"/);
  });

  it('rowHref makes the link the target: no row is a button', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    render(
      <DataTable
        caption="Runs"
        rows={[{ id: 'a' }]}
        rowKey={(r) => r.id}
        onRowClick={() => {}}
        rowHref={(r) => `#/${r.id}`}
        columns={[{ key: 'id', header: 'Run', render: (r) => r.id }]}
      />,
    );
    expect(document.querySelector('tbody tr[role="button"]')).toBeNull();
    expect(warn.mock.calls.filter((c) => String(c[0]).startsWith('DataTable:'))).toEqual([]);
  });
});

describe('LogView live announcements', () => {
  it('says a rate-limited summary, not every line', () => {
    vi.useFakeTimers();
    const line = (i: number, text = `line ${i}`) => ({ id: String(i), text });
    const { rerender, container } = render(<LogView live lines={[line(0)]} />);
    const note = () => container.querySelector('[data-log-announce]')!.textContent;
    expect(container.querySelector('[role="log"], [aria-live="polite"]:not([data-log-announce])')?.getAttribute('aria-live') ?? 'off').toBe('off');
    rerender(<LogView live lines={[line(0), line(1), line(2, 'ERROR boom')]} />);
    expect(note()).toBe('2 new lines, 1 error. Latest: ERROR boom');
    rerender(<LogView live lines={[line(0), line(1), line(2, 'ERROR boom'), line(3)]} />);
    expect(note()).toBe('2 new lines, 1 error. Latest: ERROR boom'); // held until the interval passes
    act(() => { vi.advanceTimersByTime(ANNOUNCE_EVERY_MS); });
    expect(note()).toBe('1 new line. Latest: line 3');
  });

  it('announce="off" renders no note', () => {
    const { container } = render(<LogView live announce="off" lines={[{ id: '0', text: 'x' }]} />);
    expect(container.querySelector('[data-log-announce]')).toBeNull();
  });
});

describe('charts take a written description', () => {
  it('reads ariaDescription before the generated sentence', () => {
    const days = [1, 2, 3].map((d) => Date.parse(`2026-09-0${d}T00:00:00Z`));
    render(<TimeSeriesChart title="Requests" ariaDescription="Requests per minute against the 500 limit" x={days} series={[{ id: 'r', label: 'Requests', values: [1, 2, 3] }]} />);
    const fig = screen.getByRole('figure', { name: 'Requests' });
    const desc = document.getElementById(fig.getAttribute('aria-describedby') ?? '')!.textContent!;
    expect(desc.startsWith('Requests per minute against the 500 limit. ')).toBe(true);
  });
});

describe('Switch off state', () => {
  it('is an outlined track with a muted knob (3:1 non-text; token pairs in test/contrast.test.ts)', () => {
    render(<Switch checked={false} onChange={() => {}} label="Require MFA" />);
    const sw = screen.getByRole('switch', { name: 'Require MFA' });
    expect(sw.className).toMatch(/\bborder-edge-control\b/);
    expect(sw.className).not.toMatch(/\bbg-neutral-border\b/);
    expect(sw.querySelector('span')!.className).toMatch(/\bbg-ink-muted\b/);
  });
});

describe('the kit/testing checks find what they are for', () => {
  it('focusableInsideAriaHidden reports a button in a hidden picture, and not one that is inert', () => {
    const { container } = render(<div><div aria-hidden><button type="button">Dismiss</button></div><div aria-hidden {...inertProps}><button type="button">Ok</button></div></div>);
    expect(focusableInsideAriaHidden(container)).toEqual(['<button> "Dismiss"']);
  });
  it('labelInNameMismatches reports a name that does not contain the visible words', () => {
    const { container } = render(<button type="button" aria-label="12 of 16">Up to date</button>);
    expect(labelInNameMismatches(container)).toHaveLength(1);
  });
  it('axeCheck reports a serious violation', async () => {
    const { container } = render(<div><button type="button" aria-label="" /></div>);
    expect((await axeCheck(container)).map((f) => f.rule)).toContain('button-name');
  });
});
