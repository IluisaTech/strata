import { Search } from 'lucide-react';
import { Button, DataTable, Field, Input, Pager, SegmentedControl, StatusTag, type Column } from '@iluisa/strata/kit';
import { SelectionBar, useListState } from '@iluisa/strata/kit/state';

type Run = { id: string; name: string; status: 'succeeded' | 'failed' | 'running'; minutes: number };

const RUNS: Run[] = Array.from({ length: 34 }, (_, i) => ({
  id: `run-${1240 - i}`,
  name: ['payments', 'search', 'billing', 'gateway', 'notifier'][i % 5] + ` #${1240 - i}`,
  status: i % 7 === 2 ? 'failed' : i === 0 ? 'running' : 'succeeded',
  minutes: 3 + ((i * 7) % 11),
}));

const COLUMNS: Column<Run>[] = [
  { key: 'name', header: 'Run', flex: true, render: (r) => r.name, sort: (a, b) => a.name.localeCompare(b.name) },
  { key: 'status', header: 'Status', width: '8rem', render: (r) => <StatusTag state={r.status} /> },
  { key: 'minutes', header: 'Minutes', width: '6rem', align: 'right', mono: true, render: (r) => r.minutes, sort: (a, b) => a.minutes - b.minutes, sortFirst: 'desc' },
];

// The search, the status filter, the sort and the page live in the address
// (`url: { prefix }`), so the link in the address bar opens this exact view
// and Back steps through pages. Typing and filtering replace the entry; a
// page pushes one. The selection stays on this screen: a link never carries
// a half-finished bulk action. Changing the view clears it.
export default function AFilteredListInTheAddress() {
  const list = useListState<Run>({
    url: { prefix: 'runs.' },
    pageSize: 8,
    filters: { status: [] },
    sortKeys: ['name', 'minutes'],
    selectable: true,
    rowLabel: (r) => r.name,
  });
  const view = list.apply(RUNS, {
    columns: COLUMNS,
    match: (r, { query, filters }) =>
      r.name.includes(query.trim().toLowerCase()) && (filters.status.length === 0 || filters.status.includes(r.status)),
  });
  const status = list.filters.status[0] ?? 'all';
  return (
    <div className="page-content-read space-y-3">
      <div className="flex flex-wrap items-end gap-4">
        <Field label="Search runs">
          <Input type="search" value={list.query} onChange={(e) => list.setQuery(e.target.value)} prefix={<Search aria-hidden className="h-4 w-4" />} />
        </Field>
        <SegmentedControl
          label="Status"
          value={status}
          onChange={(v) => list.setFilter('status', v === 'all' ? [] : [v])}
          segments={[{ value: 'all', label: 'All' }, { value: 'failed', label: 'Failed' }, { value: 'succeeded', label: 'Succeeded' }]}
        />
      </div>
      <SelectionBar list={list} total={view.total} noun={['run', 'runs']}>
        <Button size="sm" variant="secondary">Re-run</Button>
      </SelectionBar>
      <DataTable caption="Runs" columns={COLUMNS} rows={view.rows} rowKey={(r) => r.id} list={list.table} empty="No runs match." />
      <Pager {...list.pager(view.total)} />
    </div>
  );
}
