// @vitest-environment jsdom
/**
 * Each tested for what it promises a reader.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { useState } from 'react';
import {
  AttemptWaterfall, Meter, ReleaseCell, ReleaseChips, ReleaseLegend, ReorderList, SentenceRows, Term, TimelineLanes,
  attemptOutcome, barLook, formatDuration, moveItem, releaseWord, type ReorderItem,
} from './index';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('ReleaseCell', () => {
  it('says the stage and the word, never colour alone', () => {
    render(<ReleaseCell state="waiting" stage="prod" />);
    const cell = document.querySelector('[data-release-cell="waiting"]') as HTMLElement;
    expect(cell.textContent).toContain('prod: ');
    expect(cell.textContent).toContain('waiting');
    expect(cell.getAttribute('title')).toBe('prod: waiting');
    expect(cell.className).toContain('bg-violet-bg');
  });

  it('draws some amber, promoting as a violet outline and before as a hatch', () => {
    const { container } = render(<>
      <ReleaseCell state="promoting" /><ReleaseCell state="some" /><ReleaseCell state="before" /><ReleaseCell state="none" />
    </>);
    const promoting = container.querySelector('[data-release-cell="promoting"]')!.className;
    expect(promoting).toContain('violet');
    expect(promoting).toContain('bg-panel');
    const some = container.querySelector('[data-release-cell="some"]')!;
    expect(some.className).toContain('bg-warning-bg');
    expect(some.className).not.toContain('success');
    expect((container.querySelector('[data-release-cell="before"]') as HTMLElement).style.backgroundImage).toContain('repeating-linear-gradient');
    expect(container.querySelector('[data-release-cell="none"]')!.textContent).toContain('Not here');
  });

  it('takes a matrix\'s own words', () => {
    expect(releaseWord('waiting', { waiting: 'Needs you' })).toBe('Needs you');
    expect(releaseWord('running')).toBe('Running');
  });

  it('counts chips past max as +N more', () => {
    render(<ReleaseChips label="Versions" releases={[
      { name: 'payments', version: '1.3.2' }, { name: 'invoices', version: '2.0.4', state: 'waiting' }, { name: 'web', version: '0.9.0' },
    ]} />);
    const g = screen.getByRole('group', { name: 'Versions' });
    expect(g.textContent).toContain('payments 1.3.2');
    expect(g.textContent).toContain('invoices 2.0.4, waiting');
    expect(g.textContent).toContain('+1 more');
    expect(g.textContent).not.toContain('web 0.9.0');
  });

  it('labels the legend', () => {
    render(<ReleaseLegend states={['running', 'waiting']} />);
    const list = screen.getByRole('list', { name: 'Release states' });
    expect(within(list).getAllByRole('listitem').map((li) => li.textContent)).toEqual([expect.stringContaining('running'), expect.stringContaining('waiting')]);
  });
});

describe('Meter borrowed and marks', () => {
  it('draws exactly as before without the new props', () => {
    const { container } = render(<Meter label="CPU" value={2} max={8} valueText="2 of 8" />);
    expect(container.querySelector('[data-meter-marked]')).toBeNull();
    expect(screen.getByRole('meter', { name: 'CPU' }).getAttribute('aria-describedby')).toBeNull();
  });

  it('hatches the borrowed stretch past the guarantee and says it', () => {
    const { container } = render(<Meter label="GPUs in use" value={72} max={90} guaranteed={64} formatValue={(n) => `${n} GPUs`} valueText="72 of 64 guaranteed" />);
    const m = screen.getByRole('meter', { name: 'GPUs in use' });
    const desc = document.getElementById(m.getAttribute('aria-describedby')!)!;
    expect(desc.textContent).toBe('Guaranteed 64 GPUs. 8 GPUs borrowed');
    const borrowed = container.querySelector('[data-meter-borrowed]') as HTMLElement;
    expect(borrowed.style.backgroundImage).toContain('--tone-warning-fg');
    expect(borrowed.style.left).toBe('71.1%');
    expect(container.querySelector('[data-meter-guaranteed]')).not.toBeNull();
    // Past the guarantee is borrowing, never danger.
    expect(container.innerHTML).not.toContain('bg-danger');
  });

  it('draws the lent part dashed, inside the guarantee', () => {
    const { container } = render(<Meter label="L4" value={3} max={8} guaranteed={8} lent={9} valueText="3 of 8" />);
    const lent = container.querySelector('[data-meter-lent]') as HTMLElement;
    expect(lent.className).toContain('border-dashed');
    expect(lent.style.width).toBe('62.5%');
  });

  it('draws alert ticks and a limit line, labelled', () => {
    const { container } = render(<Meter label="Spend" value={286} max={560} formatValue={(n) => `$${n}`} valueText="$286 of $500" marks={[
      { value: 250, label: '50%' }, { value: 500, label: 'Limit $500', kind: 'limit' },
    ]} />);
    expect(container.querySelectorAll('[data-meter-mark="tick"]').length).toBe(1);
    expect(container.querySelectorAll('[data-meter-mark="limit"]').length).toBe(1);
    expect(container.textContent).toContain('Limit $500');
    const m = screen.getByRole('meter', { name: 'Spend' });
    expect(document.getElementById(m.getAttribute('aria-describedby')!)!.textContent).toContain('limit Limit $500 at $500');
  });
});

describe('TimelineLanes and AttemptWaterfall', () => {
  it('writes durations', () => {
    expect(formatDuration(420)).toBe('420 ms');
    expect(formatDuration(1300)).toBe('1.3 s');
    expect(formatDuration(200_000)).toBe('3 min 20 s');
    expect(formatDuration(2 * 3_600_000 + 5 * 60_000)).toBe('2 h 05 min');
  });

  it('tones bars by the one status map, never the chart palette', () => {
    expect(barLook({ state: 'running' }).tone).toBe('info');
    expect(barLook({ state: 'succeeded' }).tone).toBe('success');
    expect(barLook({ state: 'deploying' }).tone).toBe('violet');
    expect(barLook({ state: 'failed' }).tone).toBe('danger');
    expect(barLook({ state: 'running', tone: 'violet' }).tone).toBe('violet');
  });

  it('says every bar in words and lists the lines', () => {
    const { container } = render(<TimelineLanes title="Waiting" x="elapsed" domain={[0, 10_000]}
      lanes={[
        { id: 'a', label: 'running', bars: [{ id: 'b1', from: 0, to: 4000, label: 'train', state: 'running' }] },
        { id: 'b', label: 'head', bars: [{ id: 'b2', from: 4000, to: 9000, label: 'sft', state: 'queued', word: 'Reserved', planned: true }] },
      ]}
      lines={[{ at: 4000, label: '14:20', kind: 'reserved', name: 'Reserved start' }]}
    />);
    const fig = screen.getByRole('list', { name: 'Waiting' });
    expect(within(fig).getByRole('list', { name: 'running' }).textContent).toContain('train, running, 0 ms to 4.0 s');
    expect(within(fig).getByRole('list', { name: 'head' }).textContent).toContain('sft, reserved, 4.0 s to 9.0 s');
    expect(container.querySelector('[data-planned]')).not.toBeNull();
    expect(container.querySelector('[data-line="reserved"]')).not.toBeNull();
    expect(container.textContent).toContain('Reserved start: 4.0 s');
    expect(container.innerHTML).not.toMatch(/--c[1-6]/);
  });

  it('makes bars buttons with onSelect', () => {
    const onSelect = vi.fn();
    render(<TimelineLanes title="Jobs" x="elapsed" selectedId="j1" onSelect={onSelect} lanes={[
      { id: 'build', label: 'build', bars: [{ id: 'j1', from: 0, to: 1000, label: 'build', state: 'succeeded' }] },
      { id: 'test', label: 'test', bars: [{ id: 'j2', from: 1000, to: 3000, label: 'test', state: 'failed' }] },
    ]} />);
    const build = screen.getByRole('button', { name: /^build, succeeded/ });
    expect(build.getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(screen.getByRole('button', { name: /^test, failed/ }));
    expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ id: 'j2' }), expect.objectContaining({ id: 'test' }));
  });

  it('draws one lane per attempt, toned by outcome', () => {
    expect(attemptOutcome({ status: 200 })).toBe('answered');
    expect(attemptOutcome({ status: 429 })).toBe('failed');
    expect(attemptOutcome({ status: 'timeout' })).toBe('failed');
    const { container } = render(<AttemptWaterfall attempts={[
      { id: 'a1', provider: 'anthropic', startMs: 0, durationMs: 420, status: 429 },
      { id: 'a2', provider: 'vertex', startMs: 450, durationMs: 1300, status: 200 },
    ]} />);
    const lanes = screen.getByRole('list', { name: 'Attempts' });
    expect(within(lanes).getByRole('list', { name: '1 · anthropic' }).textContent).toContain('Attempt 1, anthropic, 429, 420 ms, failed');
    expect(container.querySelector('[data-bar="a1"]')!.getAttribute('data-tone')).toBe('danger');
    expect(container.querySelector('[data-bar="a2"]')!.getAttribute('data-tone')).toBe('success');
  });
});

describe('SentenceRows', () => {
  const rows = [
    { id: 'dev', name: 'dev', sentence: <><Term>dev</Term> gets every release</> },
    { id: 'prod', name: 'prod', sentence: <><Term>prod</Term> needs approval</>, fields: <input aria-label="Approvers" /> },
  ];

  it('reads as sentences with an Edit per editable rule', () => {
    const onEditRow = vi.fn();
    render(<SentenceRows label="Stages" rows={rows} onEditRow={onEditRow} />);
    const list = screen.getByRole('list', { name: 'Stages' });
    expect(within(list).getAllByRole('listitem')[0].textContent).toContain('dev gets every release');
    expect(screen.queryByRole('button', { name: 'Edit dev' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Edit prod' }));
    expect(onEditRow).toHaveBeenCalledWith('prod');
  });

  it('turns the edited row into a named fieldset and marks edited rows', () => {
    const { container } = render(<SentenceRows label="Stages" rows={rows} editing="prod" editedKeys={['prod']} />);
    expect(screen.getByRole('group', { name: 'prod' })).toBeTruthy();
    expect(screen.getByRole('textbox', { name: 'Approvers' })).toBeTruthy();
    expect(container.querySelector('[data-edited]')).not.toBeNull();
    expect(screen.queryByRole('button', { name: /^Edit/ })).toBeNull();
  });

  it('reads the preview out politely', () => {
    render(<SentenceRows label="Rules" rows={rows} preview={<span>+4 people gain grafana</span>} />);
    const well = screen.getByRole('group', { name: 'What this changes' });
    const live = within(well).getByRole('status');
    expect(live.getAttribute('aria-live')).toBe('polite');
    expect(live.textContent).toBe('+4 people gain grafana');
  });

  it('shows the empty state with no rows', () => {
    render(<SentenceRows label="Rules" rows={[]} empty={<p>No rules yet.</p>} />);
    expect(screen.getByText('No rules yet.')).toBeTruthy();
    expect(screen.queryByRole('list')).toBeNull();
  });
});

describe('ReorderList', () => {
  const ITEMS: ReorderItem[] = [
    { id: 'production', label: 'production', pinned: true, pinnedNote: 'always first' },
    { id: 'ci', label: 'ci' }, { id: 'research', label: 'research' }, { id: 'batch', label: 'batch' },
  ];

  it('never moves past an end or across a pinned row', () => {
    expect(moveItem(ITEMS, 'ci', -1)).toBe(ITEMS);
    expect(moveItem(ITEMS, 'batch', 1)).toBe(ITEMS);
    expect(moveItem(ITEMS, 'production', 1)).toBe(ITEMS);
    expect(moveItem(ITEMS, 'research', -1).map((i) => i.id)).toEqual(['production', 'research', 'ci', 'batch']);
  });

  function Harness() {
    const [items, setItems] = useState(ITEMS);
    return <ReorderList label="Priority" items={items} onChange={setItems} savedOrder={ITEMS.map((i) => i.id)} />;
  }

  it('moves with the buttons, disabling them beside a pinned row', () => {
    const { container } = render(<Harness />);
    expect((screen.getByRole('button', { name: 'Move ci up' }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.queryByRole('button', { name: /Move production/ })).toBeNull();
    expect(screen.getByText('always first')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Move ci down' }));
    const names = within(screen.getByRole('list', { name: 'Priority' })).getAllByRole('listitem').map((li) => li.textContent);
    expect(names[1]).toContain('research');
    expect(names[2]).toContain('ci');
    expect(container.querySelectorAll('[data-edited]').length).toBe(2);
    expect(screen.getByRole('status').textContent).toBe('ci, moved to 3 of 4');
  });

  it('moves the focused row with Alt+↑ / Alt+↓ and keeps focus on it', () => {
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => { cb(0); return 0; });
    render(<Harness />);
    const row = screen.getByRole('listitem', { name: 'batch, 4 of 4' });
    expect(row.getAttribute('aria-keyshortcuts')).toBe('Alt+ArrowUp Alt+ArrowDown');
    row.focus();
    act(() => { fireEvent.keyDown(row, { key: 'ArrowUp', altKey: true }); });
    const moved = screen.getByRole('listitem', { name: 'batch, 3 of 4' });
    expect(document.activeElement).toBe(moved);
    // Without Alt, the arrow keys are left to the page.
    fireEvent.keyDown(moved, { key: 'ArrowUp' });
    expect(screen.getByRole('listitem', { name: 'batch, 3 of 4' })).toBeTruthy();
  });
});
