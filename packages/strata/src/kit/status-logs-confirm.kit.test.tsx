// @vitest-environment jsdom
/**
 * Each tested for what it promises a reader.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import {
  ActorLine, AttentionList, CommandBlock, DataTable, DiffRows, LogView, PendingChangesBar, ReadoutSplit,
  STATUS, StageCard, StageLanes, TypedConfirm, UnitGrid, UnitStrip, copyText, diffCounts, filterLogLines,
  firstErrorLine, formatActor, formatActorCaption, formatDiffSummary, healthOf, levelOf, parseLogQuery,
  parseLogText, statusOf, typedMatches, worstFirst, worstHealth,
} from './index';
import type { StatusState } from './status';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('status words', () => {
  it('draws every transition in violet, deploying included', () => {
    for (const s of ['deploying', 'launching', 'starting', 'moving', 'promoting', 'waking', 'waiting-for-dns', 'issuing-certificate'] as const) {
      expect(STATUS[s].tone).toBe('violet');
    }
    expect(statusOf('Deploying')).toBe('deploying');
    expect(statusOf('starting')).toBe('starting');
  });

  it('has Unavailable, Not reporting and Waiting for approval', () => {
    expect(STATUS.unavailable).toEqual({ tone: 'danger', label: 'Unavailable' });
    expect(STATUS['not-reporting'].label).toBe('Not reporting');
    expect(statusOf('stale')).toBe('not-reporting');
    expect(statusOf('waiting_for_approval')).toBe('waiting-for-approval');
    expect(statusOf('scaled_to_zero')).toBe('asleep');
  });

  it('rolls health up worst-of: Unavailable, Degraded, Unknown, Healthy', () => {
    expect(healthOf('running')).toBe('healthy');
    expect(healthOf('degraded')).toBe('degraded');
    expect(healthOf('failed')).toBe('unavailable');
    expect(healthOf('deploying')).toBe('unknown');
    expect(worstHealth(['healthy', 'degraded', 'unknown'])).toBe('degraded');
    expect(worstHealth(['healthy', 'unavailable', 'degraded'])).toBe('unavailable');
    expect(worstHealth([])).toBe('unknown');
  });
});

describe('the unit-grid colour rule', () => {
  it('tones units by the one status map', () => {
    const { container } = render(<UnitGrid label="Nodes" size="cell" legend={false} units={[
      { id: 'a', state: 'running' }, { id: 'b', state: 'succeeded' }, { id: 'c', state: 'deploying' },
    ]} />);
    const cells = container.querySelectorAll('[data-unit-grid] [role="img"], [data-unit-grid] span[title]');
    const html = container.innerHTML;
    expect(cells.length).toBeGreaterThan(0);
    expect(html).toContain('info');
    expect(html).toContain('success');
    expect(html).toContain('violet');
  });

  it('a strip is a solid fill counted in its name', () => {
    render(<UnitStrip label="Ring 2" units={[{ id: 'a', state: 'running' }, { id: 'b', state: 'deploying' }, { id: 'c', state: 'empty' }]} />);
    const img = screen.getByRole('img', { name: /Ring 2: / });
    expect(img.getAttribute('aria-label')).toMatch(/of 3$/);
    expect(img.querySelectorAll('span').length).toBe(3);
  });

  it('counts the overflow as +N', () => {
    render(<UnitStrip label="Nodes" max={4} units={Array.from({ length: 10 }, (_, i) => ({ id: String(i), state: 'running' }))} />);
    expect(screen.getByText('+6')).toBeTruthy();
  });
});

describe('StageLanes', () => {
  it('orders a lane worst first and hides empty lanes', () => {
    const items: { id: string; state: StatusState }[] = [
      { id: 'ok', state: 'healthy' }, { id: 'bad', state: 'failed' }, { id: 'go', state: 'deploying' },
    ];
    expect(worstFirst(items, (i) => i.state).map((i) => i.id)).toEqual(['bad', 'go', 'ok']);
    render(<StageLanes label="Env" itemKey={(i) => i.id} stateOf={(i) => i.state}
      lanes={[{ id: 'a', label: 'Serve', items }, { id: 'b', label: 'Jobs', items: [] }]}
      renderCard={(i) => <StageCard title={i.id} state={i.state} />} />);
    expect(screen.queryByRole('heading', { name: /Jobs/ })).toBeNull();
    const titles = screen.getAllByRole('heading', { level: 3 });
    expect(titles.length).toBe(1);
  });

  it('a selectable card is a pressed button', () => {
    const onSelect = vi.fn();
    render(<StageCard title="api" state="degraded" selected onSelect={onSelect} />);
    const b = screen.getByRole('button');
    expect(b.getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(b);
    expect(onSelect).toHaveBeenCalled();
  });
});

describe('PendingChangesBar and the edited mark', () => {
  it('counts what is not applied and offers Discard and the verb', () => {
    const onPrimary = vi.fn();
    const onDiscard = vi.fn();
    render(<PendingChangesBar count={2} noun={['variable', 'variables']} primaryLabel="Apply and restart" onPrimary={onPrimary} onDiscard={onDiscard} />);
    const region = screen.getByRole('region', { name: 'Changes not applied' });
    expect(region.textContent).toContain('2 variables not applied');
    fireEvent.click(screen.getByRole('button', { name: 'Discard' }));
    fireEvent.click(screen.getByRole('button', { name: 'Apply and restart' }));
    expect(onDiscard).toHaveBeenCalled();
    expect(onPrimary).toHaveBeenCalled();
  });

  it('draws nothing when nothing is pending', () => {
    const { container } = render(<PendingChangesBar count={0} primaryLabel="Save" onPrimary={() => {}} onDiscard={() => {}} />);
    expect(container.innerHTML).toBe('');
  });

  it('marks edited table rows in violet and in words', () => {
    render(<DataTable caption="Vars" rows={[{ k: 'A' }, { k: 'B' }]} rowKey={(r) => r.k} editedKeys={['B']}
      columns={[{ key: 'k', header: 'Name', flex: true, render: (r) => r.k }]} />);
    const row = screen.getByText('B').closest('tr')!;
    expect(row.hasAttribute('data-edited')).toBe(true);
    expect(row.textContent).toContain('Edited:');
    expect(screen.getByText('A').closest('tr')!.hasAttribute('data-edited')).toBe(false);
  });
});

describe('ReadoutSplit and arrow keys', () => {
  it('walks rows with ArrowDown and ArrowUp', () => {
    const onRowClick = vi.fn();
    render(
      <ReadoutSplit open title="node-a2" readout={<p>GPUs</p>} onClose={() => {}}>
        <DataTable caption="Nodes" rows={[{ k: 'a' }, { k: 'b' }, { k: 'c' }]} rowKey={(r) => r.k} onRowClick={onRowClick} arrowKeys
          columns={[{ key: 'k', header: 'Node', flex: true, render: (r) => r.k }]} />
      </ReadoutSplit>,
    );
    const first = screen.getByText('a').closest('tr')!;
    fireEvent.keyDown(first, { key: 'ArrowDown' });
    expect(onRowClick).toHaveBeenLastCalledWith({ k: 'b' });
    const second = screen.getByText('b').closest('tr')!;
    fireEvent.keyDown(second, { key: 'ArrowUp' });
    expect(onRowClick).toHaveBeenLastCalledWith({ k: 'a' });
    expect(screen.getByRole('button', { name: 'Close the readout' })).toBeTruthy();
    expect(screen.getByText('node-a2')).toBeTruthy();
  });
  it('passes over a row that cannot be opened', () => {
    const onRowClick = vi.fn();
    render(<DataTable caption="Nodes" rows={[{ k: 'a' }, { k: 'b' }, { k: 'c' }]} rowKey={(r) => r.k} onRowClick={onRowClick} rowClickable={(r) => r.k !== 'b'} arrowKeys
      columns={[{ key: 'k', header: 'Node', flex: true, render: (r) => r.k }]} />);
    fireEvent.keyDown(screen.getByText('a').closest('tr')!, { key: 'ArrowDown' });
    expect(onRowClick).toHaveBeenCalledTimes(1);expect(onRowClick).toHaveBeenLastCalledWith({ k: 'c' });
    expect(document.activeElement).toBe(screen.getByText('c').closest('tr'));
    fireEvent.keyDown(screen.getByText('c').closest('tr')!, { key: 'ArrowUp' });
    expect(onRowClick).toHaveBeenLastCalledWith({ k: 'a' });
  });
});

describe('AttentionList', () => {
  it('removes a row once its action succeeds, keeps it when it returns false', async () => {
    render(<AttentionList items={[
      { id: '1', state: 'waiting-for-approval', title: 'Promote api', action: { label: 'Approve', onClick: () => true } },
      { id: '2', state: 'failed', title: 'Retry build', action: { label: 'Retry', onClick: () => false } },
    ]} />);
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Approve' })); });
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Retry' })); });
    await waitFor(() => expect(screen.queryByText('Promote api')).toBeNull());
    expect(screen.getByText('Retry build')).toBeTruthy();
  });

  it('says its empty line when nothing needs a look', () => {
    render(<AttentionList items={[]} empty={<p>Nothing needs a look.</p>} />);
    expect(screen.getByText('Nothing needs a look.')).toBeTruthy();
  });
});

describe('ActorLine', () => {
  it('names the agent and the person it acted for', () => {
    expect(formatActor({ agent: 'Build CI', agentDetail: 'evals.yml', person: 'Lee Wong' })).toBe('Build CI (evals.yml) for Lee Wong');
    expect(formatActor({ person: 'Ana Ruiz' })).toBe('Ana Ruiz');
    expect(formatActor({ schedule: 'nightly' })).toBe('Schedule (nightly)');
    expect(formatActor(null)).toBe('');
    const now = Date.UTC(2026, 9, 20, 14, 0);
    expect(formatActorCaption({ agent: 'Build CI', person: 'Lee Wong' }, 'Deployed', now - 4 * 60_000, now)).toMatch(/^Deployed by Build CI for Lee Wong · /);
  });

  it('renders nothing without an actor, and a <time> with one', () => {
    const { container, rerender } = render(<ActorLine actor={null} />);
    expect(container.innerHTML).toBe('');
    rerender(<ActorLine verb="Deployed" actor={{ agent: 'Build CI', person: 'Lee Wong' }} when={Date.UTC(2026, 9, 20)} />);
    expect(container.querySelector('time')).toBeTruthy();
  });
});

describe('DiffRows', () => {
  const rows = [
    { id: '1', change: 'new' as const, label: 'A', after: '1' },
    { id: '2', change: 'edited' as const, label: 'B', before: '1', after: '2' },
    { id: '3', change: 'removed' as const, label: 'C', before: 'x' },
  ];
  it('counts and summarises the changes', () => {
    expect(diffCounts(rows)).toEqual({ new: 1, edited: 1, removed: 1 });
    expect(formatDiffSummary(rows)).toBe('1 new · 1 edited · 1 removed');
    expect(formatDiffSummary([])).toBe('No changes');
    expect(formatDiffSummary(rows, true)).toBe('+2 / −2');
  });

  it('says what changed in words, with del and ins', () => {
    const { container } = render(<DiffRows label="Changes" rows={rows} summary />);
    expect(screen.getByText('New')).toBeTruthy();
    expect(screen.getByText('Removed')).toBeTruthy();
    expect(container.querySelectorAll('del').length).toBe(2);
    expect(container.querySelectorAll('ins').length).toBe(2);
  });
});

describe('the log model and LogView', () => {
  const text = '2026-10-20T13:58:01Z Starting\n2026-10-20T13:58:04Z WARN slow\n2026-10-20T13:58:05Z ERROR failed to load\nplain line\n';

  it('parses times out and reads the level', () => {
    const lines = parseLogText(text);
    expect(lines).toHaveLength(4);
    expect(lines[0].text).toBe('Starting');
    expect(lines[0].ts).toBe(Date.parse('2026-10-20T13:58:01Z'));
    expect(lines[3].ts).toBeNull();
    expect(levelOf(lines[1])).toBe('warn');
    expect(levelOf(lines[2])).toBe('error');
    expect(levelOf({ text: 'all good', level: 'error' })).toBe('error');
    expect(firstErrorLine(lines)?.id).toBe('2');
  });

  it('reads the search box: text, /regex/ and key:value', () => {
    expect(parseLogQuery('replica:2 timeout', ['replica'])).toEqual({ text: 'timeout', facets: { replica: '2' } });
    expect(parseLogQuery('/fail(ed)?/g').regex?.flags).toBe('i');
    expect(parseLogQuery('/(/').invalid).toBeTruthy();
    const lines = parseLogText(text).map((l, i) => ({ ...l, facets: { replica: String(i % 2) } }));
    expect(filterLogLines(lines, { level: 'warn' }).map((l) => l.id)).toEqual(['1', '2']);
    expect(filterLogLines(lines, { level: 'error' }).map((l) => l.id)).toEqual(['2']);
    expect(filterLogLines(lines, { query: parseLogQuery('/^plain/') }).map((l) => l.id)).toEqual(['3']);
    expect(filterLogLines(lines, { chips: { replica: ['1'] } }).map((l) => l.id)).toEqual(['1', '3']);
  });

  it('pins the first error and filters by level', () => {
    render(<LogView label="Logs for api" lines={parseLogText(text)} />);
    const pinned = document.querySelector('[data-log-pinned]')!;
    expect(pinned.textContent).toContain('failed to load');
    const log = screen.getByRole('log', { name: 'Logs for api' });
    expect(within(log).getAllByRole('listitem')).toHaveLength(4);
    fireEvent.click(screen.getByRole('radio', { name: 'Errors' }));
    expect(within(log).getAllByRole('listitem')).toHaveLength(1);
    expect(screen.getByText('1 of 4 lines')).toBeTruthy();
  });

  it('says when a pattern is not valid', () => {
    render(<LogView lines={parseLogText(text)} pinned={null} />);
    fireEvent.change(screen.getByRole('textbox', { name: 'Search the logs' }), { target: { value: '/(/' } });
    expect(screen.getByRole('alert').textContent).toContain('not a valid regular expression');
    expect(document.querySelector('[data-log-pinned]')).toBeNull();
  });
});

describe('CommandBlock and copyText', () => {
  it('uses the async clipboard when it is there', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    expect(await copyText('helm install x')).toBe(true);
    expect(writeText).toHaveBeenCalledWith('helm install x');
  });

  it('falls back to a selected text area and execCommand', async () => {
    Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true });
    const exec = vi.fn().mockReturnValue(true);
    Object.defineProperty(document, 'execCommand', { value: exec, configurable: true });
    expect(await copyText('shop')).toBe(true);
    expect(exec).toHaveBeenCalledWith('copy');
    expect(document.querySelector('textarea')).toBeNull();
  });

  it('falls back when the clipboard refuses, and reports a failure', async () => {
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: vi.fn().mockRejectedValue(new Error('denied')) }, configurable: true });
    Object.defineProperty(document, 'execCommand', { value: vi.fn().mockReturnValue(false), configurable: true });
    expect(await copyText('x')).toBe(false);
  });

  it('says Copied after a copy, and draws a record with a Copy per field', async () => {
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: vi.fn().mockResolvedValue(undefined) }, configurable: true });
    render(<CommandBlock label="Run this" command="helm install x" />);
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Copy the command' })); });
    expect(await screen.findAllByText('Copied')).not.toHaveLength(0);
    cleanup();
    render(<CommandBlock record={{ type: 'CNAME', name: 'shop', value: 's-7f3a.edge' }} />);
    expect(screen.getByRole('button', { name: 'Copy the name' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Copy the value' })).toBeTruthy();
  });
});

describe('TypedConfirm', () => {
  it('matches the name exactly, forgiving spaces at the ends', () => {
    expect(typedMatches('rack-07', 'rack-07')).toBe(true);
    expect(typedMatches(' rack-07 ', 'rack-07')).toBe(true);
    expect(typedMatches('Rack-07', 'rack-07')).toBe(false);
    expect(typedMatches('', '')).toBe(false);
  });

  it('keeps the action disabled until the name is typed', () => {
    const onConfirm = vi.fn();
    render(<TypedConfirm open title="Delete rack-07?" name="rack-07" confirmLabel="Delete cluster" onConfirm={onConfirm} onCancel={() => {}} />);
    const action = screen.getByRole('button', { name: 'Delete cluster' }) as HTMLButtonElement;
    expect(action.disabled).toBe(true);
    const field = screen.getByRole('textbox', { name: /Type rack-07 to confirm/ });
    fireEvent.change(field, { target: { value: 'rack-0' } });
    expect(action.disabled).toBe(true);
    fireEvent.change(field, { target: { value: 'rack-07' } });
    expect(action.disabled).toBe(false);
    fireEvent.keyDown(field, { key: 'Enter' });
    expect(onConfirm).toHaveBeenCalledTimes(1);
    fireEvent.click(action);
    expect(onConfirm).toHaveBeenCalledTimes(2);
  });

  it('owns no form element, and Enter does nothing until the name matches', () => {
    const onConfirm = vi.fn();
    const { baseElement } = render(<TypedConfirm open title="Delete rack-07?" name="rack-07" confirmLabel="Delete cluster" onConfirm={onConfirm} onCancel={() => {}} />);
    expect(baseElement.querySelector('form')).toBeNull();
    expect((screen.getByRole('button', { name: 'Delete cluster' }) as HTMLButtonElement).type).toBe('button');
    const field = screen.getByRole('textbox');
    fireEvent.change(field, { target: { value: 'rack-0' } });
    fireEvent.keyDown(field, { key: 'Enter' });
    expect(onConfirm).not.toHaveBeenCalled();
  });
});
