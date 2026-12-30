import { useState } from 'react';
import { DataTable, StatusTag } from '@iluisa/strata/kit';

type Repo = { name: string; state: 'ready' | 'pending' };

const rows: Repo[] = [
  { name: 'payments', state: 'ready' },
  { name: 'invoices', state: 'pending' },
  { name: 'web', state: 'ready' },
];

export default function RowClickAndSelection() {
  const [selected, setSelected] = useState<string | null>('payments');
  return (
    <div className="space-y-2">
      <DataTable<Repo>
        caption="Repositories"
        rows={rows}
        rowKey={(r) => r.name}
        selectedKey={selected}
        onRowClick={(r) => setSelected(r.name)}
        columns={[
          { key: 'name', header: 'Name', flex: true, render: (r) => r.name },
          {
            key: 'state',
            header: 'State',
            width: '8rem',
            render: (r) => <StatusTag state={r.state} />,
          },
        ]}
      />
      <p className="text-small text-ink-muted">Selected: {selected ?? 'none'}</p>
    </div>
  );
}
