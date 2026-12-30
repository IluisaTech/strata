import { useState } from 'react';
import { DataGrid, type GridColumn, type GridView, type GridViewState } from '@iluisa/strata/kit';

type Message = { id: string; from: string; subject: string; received: string; attachments: number; flagged: boolean };

const senders = ['Dana Ruiz', 'Sam Okafor', 'Priya Nair', 'Lee Chen', 'Ava Brooks'];
const subjects = ['Invoice for November', 'Site visit notes', 'Change order 14', 'Delivery window', 'Revised drawings'];
const rows: Message[] = Array.from({ length: 1200 }, (_, i) => ({
  id: `m${i}`,
  from: senders[i % senders.length],
  subject: `${subjects[i % subjects.length]} #${1200 - i}`,
  received: new Date(Date.UTC(2026, 10, 30) - i * 3_600_000 * 7).toISOString().slice(0, 10),
  attachments: (i * 7) % 5,
  flagged: i % 9 === 0,
}));

const columns: GridColumn<Message>[] = [
  { key: 'from', header: 'From', width: 150 },
  { key: 'subject', header: 'Subject', width: 260 },
  { key: 'received', header: 'Received', kind: 'date' },
  { key: 'attachments', header: 'Attachments', kind: 'number' },
  { key: 'flagged', header: 'Flagged', kind: 'boolean' },
];

/** 1,200 synced messages, read-only, with the filter bar, the column menu and saved views. Only the visible rows are drawn. */
export default function FiltersAndViews() {
  const [views, setViews] = useState<GridView[]>([
    { id: 'v1', name: 'With attachments', filters: [{ column: 'attachments', op: 'gt', value: '0' }], sort: { key: 'received', dir: 'desc' }, hidden: [] },
    { id: 'v2', name: 'Flagged', filters: [{ column: 'flagged', op: 'true' }], sort: null, hidden: ['attachments'] },
  ]);
  const [active, setActive] = useState<string | null>('v1');
  const update = (id: string, state: GridViewState) => setViews((vs) => vs.map((v) => (v.id === id ? { ...v, ...state } : v)));
  return (
    <DataGrid<Message>
      label="Outlook messages"
      rows={rows}
      rowKey={(r) => r.id}
      rowLabel={(r) => r.subject}
      columns={columns}
      height={320}
      readOnly="Synced from Outlook"
      noun={['message', 'messages']}
      views={views}
      activeViewId={active}
      onSelectView={setActive}
      onSaveView={(name, state) => {
        const id = `v${views.length + 1}`;
        setViews((vs) => [...vs, { id, name, ...state }]);
        setActive(id);
      }}
      onUpdateView={update}
      onDeleteView={(id) => { setViews((vs) => vs.filter((v) => v.id !== id)); setActive(null); }}
      onRowOpen={() => {}}
    />
  );
}
