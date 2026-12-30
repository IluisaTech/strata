import { DataTable, NameCell, StatusTag, type Column } from '@iluisa/strata/kit';
import { stateExtras, stateOf, type ConfiguratorConfig } from './types';

const extras = (v: string | boolean | undefined) => stateExtras(v, 'services', 'Create a service');

// The demo data, written into the snippet as the same consts.
type Service = { name: string; env: string; state: 'ready' | 'pending' | 'failed'; replicas: number };
const rows: Service[] = [
  { name: 'payments', env: 'prod', state: 'ready', replicas: 3 },
  { name: 'invoices', env: 'prod', state: 'pending', replicas: 2 },
  { name: 'notifier', env: 'staging', state: 'failed', replicas: 1 },
];
const columns: Column<Service>[] = [
  { key: 'name', header: 'Name', flex: true, render: (r) => <NameCell name={r.name} sub={r.env} /> },
  { key: 'state', header: 'State', width: '9rem', render: (r) => <StatusTag state={r.state} /> },
  { key: 'replicas', header: 'Replicas', width: '6rem', align: 'right', render: (r) => r.replicas },
];
// The snippet declares the row type first, then the data, as a reader writes it.
const DATA = `type Service = { name: string; env: string; state: 'ready' | 'pending' | 'failed'; replicas: number };
const rows: Service[] = [
  { name: 'payments', env: 'prod', state: 'ready', replicas: 3 },
  { name: 'invoices', env: 'prod', state: 'pending', replicas: 2 },
  { name: 'notifier', env: 'staging', state: 'failed', replicas: 1 },
];
const columns: Column<Service>[] = [
  { key: 'name', header: 'Name', flex: true, render: (r) => <NameCell name={r.name} sub={r.env} /> },
  { key: 'state', header: 'State', width: '9rem', render: (r) => <StatusTag state={r.state} /> },
  { key: 'replicas', header: 'Replicas', width: '6rem', align: 'right', render: (r) => r.replicas },
];`;

export const config: ConfiguratorConfig = {
  slug: 'data-table',
  tag: 'DataTable',
  imports: "import { Button, DataTable, NameCell, StateMessage, StatusTag, type Column } from '@iluisa/strata/kit';",
  controls: [
    { name: 'caption', required: true, kind: 'text', default: 'Services' },
    { name: 'state', kind: 'enum', options: ['ready', 'loading', 'refreshing', 'stale', 'empty', 'error', 'denied'], default: 'ready', componentDefault: 'ready' },
    { name: 'dense', kind: 'boolean', default: false },
    { name: 'boxed', kind: 'boolean', default: true },
  ],
  fixed: (v) => ['rows={rows}', 'columns={columns}', 'rowKey={(r) => r.name}', ...extras(v.state).attrs],
  render: (v) => (
    <div className="w-full">
      <DataTable
        rows={rows}
        columns={columns}
        rowKey={(r) => r.name}
        caption={String(v.caption)}
        state={stateOf(v.state)}
        {...extras(v.state).props}
        dense={v.dense === true}
        boxed={v.boxed === true}
      />
    </div>
  ),
  wrap: (jsx) => `${DATA}\n\nexport default function Services() {\n  return (\n${jsx.split('\n').map((l) => `    ${l}`).join('\n')}\n  );\n}`,
};
