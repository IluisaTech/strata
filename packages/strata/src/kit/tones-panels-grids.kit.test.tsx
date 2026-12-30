// @vitest-environment jsdom
/**
 * The violet tone, the ink segment, and the instrument components, each tested
 * for what it promises a reader.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { useState } from 'react';
import {
  CheckList, DataTable, KeyValue, KeyValues, OfferList, Panel, RunHeader, SegmentedControl, SliderField,
  Stepper, ToggleChips, UnitGrid, Well, formatMoneyRange, STATUS, statusOf, TONE_DOT, TONE_TEXT,
} from './index';

afterEach(cleanup);

describe('the violet tone', () => {
  it('is the tone of a thing on its way', () => {
    for (const s of ['joining', 'provisioning', 'queued'] as const) expect(STATUS[s].tone).toBe('violet');
    // A running check is running (info), one colour per word.
    expect(STATUS.checking.tone).toBe('info');
    expect(statusOf('Provisioning')).toBe('provisioning');
    expect(TONE_TEXT.violet).toBe('text-violet');
    expect(TONE_DOT.violet).toBe('bg-violet');
  });
});

describe('SegmentedControl', () => {
  it('fills the selected segment with ink on a canvas well', () => {
    render(<SegmentedControl label="Nodes" value="b" onChange={() => {}} segments={[{ value: 'a', label: 'Exactly 20' }, { value: 'b', label: 'At least 16' }]} />);
    const on = screen.getByRole('radio', { name: 'At least 16' });
    expect(on.getAttribute('aria-checked')).toBe('true');
    expect(on.className).toContain('bg-action');
    expect(on.className).toContain('text-action-fg');
    expect(screen.getByRole('radiogroup', { name: 'Nodes' }).className).toContain('bg-canvas');
  });

  it('is an APG radio group: one Tab stop on the selection, arrows move and choose and skip a disabled one', () => {
    function Range() {
      const [v, setV] = useState('7d');
      return <SegmentedControl label="Range" value={v} onChange={setV} segments={[
        { value: '1d', label: 'Day' }, { value: '7d', label: 'Week' },
        { value: '30d', label: 'Month', disabled: true, disabledReason: 'Kept for 7 days' },
      ]} />;
    }
    render(<Range />);
    const r = (name: string) => screen.getByRole('radio', { name });
    expect(['Day', 'Week', 'Month'].map((n) => r(n).tabIndex)).toEqual([-1, 0, -1]);
    r('Week').focus();
    fireEvent.keyDown(r('Week'), { key: 'ArrowLeft' });
    expect(document.activeElement).toBe(r('Day'));
    expect(r('Day').getAttribute('aria-checked')).toBe('true');
    expect(r('Day').tabIndex).toBe(0);
    // The arrows skip the disabled segment (APG): End lands on the last that can be chosen.
    fireEvent.keyDown(r('Day'), { key: 'End' });
    expect(document.activeElement).toBe(r('Week'));
    expect(r('Week').getAttribute('aria-checked')).toBe('true');
    expect(r('Month').getAttribute('aria-checked')).toBe('false');
    fireEvent.keyDown(r('Week'), { key: 'ArrowRight' });
    expect(document.activeElement).toBe(r('Day'));
    fireEvent.keyDown(r('Day'), { key: 'ArrowLeft' });
    expect(document.activeElement).toBe(r('Week'));
    expect(r('Month').getAttribute('aria-checked')).toBe('false');
  });
});

describe('KeyValues rows', () => {
  it('draws each pair as a ruled row inside the definition list', () => {
    const { container } = render(<KeyValues variant="rows"><KeyValue label="Cap">$14,000</KeyValue><KeyValue label="Billed">$2,975</KeyValue></KeyValues>);
    const rows = container.querySelectorAll('dl > div');
    expect(rows).toHaveLength(2);
    expect(rows[0].className).toContain('border-b');
    expect(rows[0].querySelector('dd')?.className).toContain('tabular-nums');
  });
});

describe('Panel, Well and RunHeader', () => {
  it('a panel is a section named by its title; a well is a group when labelled', () => {
    render(<Panel title="Run" status="Running on 17 of 20"><Well label="Readout">x</Well></Panel>);
    // On its own a panel's title is h3, as in 0.1.0 (it sits inside a page section).
    expect(screen.getByRole('heading', { level: 3, name: 'Run' })).toBeTruthy();
    expect(screen.getByRole('group', { name: 'Readout' })).toBeTruthy();
  });

  it('a run header names the run, its state in words and how long', () => {
    render(<RunHeader crumbs={['Compute', 'Jobs']} title="pretrain-7b" state="joining" elapsed="1 h 31 min" status="2 join in 15 min" />);
    expect(screen.getByRole('heading', { level: 2, name: 'pretrain-7b' })).toBeTruthy();
    // Dot + word, no tinted capsule.
    const tag = screen.getByText('Joining').closest('[data-state]') as HTMLElement;
    expect(tag.className).not.toMatch(/bg-violet-bg|rounded-full/);
    expect(tag.querySelector('.bg-violet')).toBeTruthy();
    expect(screen.getByText('1 h 31 min')).toBeTruthy();
  });
});

describe('UnitGrid', () => {
  const units = [
    { id: 'a', name: 'Node 1', state: 'running' },
    { id: 'b', name: 'Node 2', state: 'joining' },
    { id: 'c', name: 'Node 3', state: 'empty' },
  ];
  it('names every unit with its state and the group with its counts', () => {
    render(<UnitGrid label="Nodes" units={units} words={{ running: 'Training' }} />);
    expect(screen.getByRole('group', { name: 'Nodes: 1 training, 1 joining, 1 not yet of 3' })).toBeTruthy();
    expect(screen.getByRole('img', { name: 'Node 2, joining' }).className).toContain('bg-violet');
  });

  it('makes units buttons when they can be chosen', () => {
    const onSelect = vi.fn();
    render(<UnitGrid label="Nodes" size="cell" units={units} onSelect={onSelect} selectedId="a" />);
    fireEvent.click(screen.getByRole('button', { name: 'Node 3, not yet' }));
    expect(onSelect).toHaveBeenCalledWith('c');
    expect(screen.getByRole('button', { name: 'Node 1, running' }).getAttribute('aria-pressed')).toBe('true');
  });
});

describe('Stepper segments', () => {
  const steps = [{ id: 'a', label: 'New run' }, { id: 'b', label: 'Plan' }, { id: 'c', label: 'Waiting' }];
  it('marks the current step and moves with the arrow keys', () => {
    const onSelect = vi.fn();
    render(<Stepper variant="segments" label="Run stages" current="b" steps={steps} onSelect={onSelect} />);
    const items = within(screen.getByRole('navigation', { name: 'Run stages' })).getAllByRole('listitem');
    expect(items[1].getAttribute('aria-current')).toBe('step');
    fireEvent.keyDown(screen.getByRole('button', { name: /Plan/ }), { key: 'ArrowRight' });
    expect(onSelect).toHaveBeenCalledWith('c');
    fireEvent.keyDown(screen.getByRole('button', { name: /Plan/ }), { key: 'Home' });
    expect(onSelect).toHaveBeenLastCalledWith('a');
  });
});

describe('CheckList and OfferList', () => {
  it('says each result in words, not only with a mark', () => {
    render(<CheckList label="Pre-run checks" items={[{ id: 'a', label: 'Fabric', state: 'passed', detail: '3.1 TB/s' }, { id: 'b', label: 'Data', state: 'checking', progress: 0.5 }]} />);
    expect(screen.getByRole('list', { name: 'Pre-run checks' }).textContent).toContain('Passed: Fabric');
    expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe('50');
  });

  it('lists offers as a table with the source as the row header', () => {
    render(<OfferList label="Capacity found" offers={[{ id: 'a', source: 'GCP us-central1-b', amount: '12 free', verdict: 'too few' }]} />);
    expect(screen.getByRole('rowheader', { name: 'GCP us-central1-b' })).toBeTruthy();
  });
});

describe('ToggleChips', () => {
  it('toggles any of its chips', () => {
    const onChange = vi.fn();
    render(<ToggleChips label="Benchmarks" value={['a']} onChange={onChange} options={[{ value: 'a', label: 'MMLU-Pro' }, { value: 'b', label: 'GSM8K' }]} />);
    expect(screen.getByRole('button', { name: 'MMLU-Pro' }).getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(screen.getByRole('button', { name: 'GSM8K' }));
    expect(onChange).toHaveBeenCalledWith(['a', 'b']);
    fireEvent.click(screen.getByRole('button', { name: 'MMLU-Pro' }));
    expect(onChange).toHaveBeenLastCalledWith([]);
  });
});

describe('DataTable sort', () => {
  type R = { n: string; c: number };
  const rows: R[] = [{ n: 'a', c: 2 }, { n: 'b', c: 9 }, { n: 'c', c: 5 }];
  const cols = [
    { key: 'n', header: 'Source', render: (r: R) => r.n },
    { key: 'c', header: 'Cost', align: 'right' as const, sort: (x: R, y: R) => x.c - y.c, sortFirst: 'desc' as const, render: (r: R) => String(r.c) },
  ];
  const order = () => screen.getAllByRole('row').slice(1).map((r) => r.textContent);
  it('sorts by a sortable header and says so with aria-sort', () => {
    render(<DataTable<R> columns={cols} rows={rows} rowKey={(r) => r.n} />);
    expect(order()).toEqual(['a2', 'b9', 'c5']);
    fireEvent.click(screen.getByRole('button', { name: 'Cost' }));
    expect(order()).toEqual(['b9', 'c5', 'a2']);
    expect(screen.getByRole('columnheader', { name: /Cost/ }).getAttribute('aria-sort')).toBe('descending');
    fireEvent.click(screen.getByRole('button', { name: /Cost/ }));
    expect(order()).toEqual(['a2', 'c5', 'b9']);
  });
});

describe('SliderField compact', () => {
  it('shows the worded value beside the label and keeps the slider named', () => {
    render(<SliderField variant="compact" label="Nodes" value={20} onChange={() => {}} min={1} max={64} unit={(v) => `${v} nodes`} />);
    expect(screen.getByRole('slider', { name: 'Nodes' }).getAttribute('aria-valuetext')).toBe('20 nodes');
    expect(screen.queryByRole('textbox')).toBeNull();
  });
});

describe('formatMoneyRange', () => {
  it('writes a range with an en dash and no spaces', () => {
    expect(formatMoneyRange(11800, 13900, 'USD', 'en-US')).toBe('$11,800–$13,900');
    expect(formatMoneyRange(13900, 11800, 'USD', 'en-US')).toBe('$11,800–$13,900');
    expect(formatMoneyRange(9.5, 12, 'USD', 'en-US')).toBe('$9.50–$12.00');
    expect(formatMoneyRange(14, 14, 'USD', 'en-US')).toBe('$14.00');
  });
});
