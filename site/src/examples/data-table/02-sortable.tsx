import { DataTable, formatUsd } from '@iluisa/strata/kit';

type CostRow = { source: string; nodes: number; hours: number; cost: number };

const rows: CostRow[] = [
  { source: 'AWS us-east-1', nodes: 12, hours: 288.0, cost: 8064 },
  { source: 'GCP us-central1-b', nodes: 4, hours: 96.5, cost: 2702 },
  { source: 'On-prem rack 2', nodes: 4, hours: 96.0, cost: 0 },
];

export default function Sortable() {
  return (
    <DataTable<CostRow>
      caption="Cost by source"
      defaultSort={{ key: 'cost', dir: 'desc' }}
      rows={rows}
      rowKey={(r) => r.source}
      columns={[
        {
          key: 'source',
          header: 'Source',
          flex: true,
          sort: (a, b) => a.source.localeCompare(b.source),
          render: (r) => r.source,
        },
        {
          key: 'nodes',
          header: 'Nodes',
          width: '5rem',
          align: 'right',
          sort: (a, b) => a.nodes - b.nodes,
          sortFirst: 'desc',
          render: (r) => r.nodes,
        },
        {
          key: 'hours',
          header: 'Node-hours',
          width: '7rem',
          align: 'right',
          sort: (a, b) => a.hours - b.hours,
          sortFirst: 'desc',
          render: (r) => r.hours.toFixed(1),
        },
        {
          key: 'cost',
          header: 'Cost',
          width: '6rem',
          align: 'right',
          sort: (a, b) => a.cost - b.cost,
          sortFirst: 'desc',
          render: (r) => formatUsd(r.cost, { whole: true }),
        },
      ]}
    />
  );
}
