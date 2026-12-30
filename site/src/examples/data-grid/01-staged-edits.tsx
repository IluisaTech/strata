import { useState } from 'react';
import { DataGrid, type GridColumn, type GridEdits, type GridSaveResult } from '@iluisa/strata/kit';

type Invoice = { id: string; vendor: string; amount: number; paid: boolean; due: string; status: string; source: string };

const start: Invoice[] = [
  { id: 'i1', vendor: 'Northwind steel', amount: 12400, paid: false, due: '2026-12-04', status: 'Open', source: 'AAMkAGI2-01' },
  { id: 'i2', vendor: 'Harbor concrete', amount: 8250, paid: true, due: '2026-11-18', status: 'Closed', source: 'AAMkAGI2-02' },
  { id: 'i3', vendor: 'Ridge electrical', amount: 3100, paid: false, due: '2026-12-11', status: 'Open', source: 'AAMkAGI2-03' },
  { id: 'i4', vendor: 'Summit glazing', amount: 19800, paid: false, due: '2026-12-20', status: 'Open', source: 'AAMkAGI2-04' },
  { id: 'i5', vendor: 'Cedar plumbing', amount: 2240, paid: true, due: '2026-11-02', status: 'Closed', source: 'AAMkAGI2-05' },
];

const columns: GridColumn<Invoice>[] = [
  { key: 'vendor', header: 'Vendor', width: 200 },
  { key: 'amount', header: 'Amount', kind: 'number' },
  { key: 'paid', header: 'Paid', kind: 'boolean' },
  { key: 'due', header: 'Due', kind: 'date' },
  { key: 'status', header: 'Status', kind: 'select', options: ['Open', 'Closed'] },
  { key: 'source', header: 'Message id', readOnly: 'Synced from Outlook', mono: true, width: 140 },
];

/**
 * Edits stage until Save. One edit is already staged on "Summit glazing", which someone else changed since
 * it was read: Save keeps that row staged under the conflict bar.
 */
export default function StagedEdits() {
  const [rows, setRows] = useState(start);
  const [edits, setEdits] = useState<GridEdits>({ i4: { amount: 21000 } });
  const save = async (staged: GridEdits): Promise<GridSaveResult> => {
    await new Promise((done) => setTimeout(done, 600));
    const keys = Object.keys(staged);
    const conflicts: string[] = keys.filter((k) => k === 'i4');
    const saved = keys.filter((k) => !conflicts.includes(k));
    setRows((all) => all.map((r) => (saved.includes(r.id) ? ({ ...r, ...staged[r.id] } as Invoice) : r)));
    return { saved, conflicts, failed: [] };
  };
  return (
    <DataGrid<Invoice>
      label="Invoices"
      rows={rows}
      rowKey={(r) => r.id}
      rowLabel={(r) => r.vendor}
      columns={columns}
      height={240}
      edits={edits}
      onEditsChange={setEdits}
      onSave={save}
      onReloadRows={async () => { await new Promise((done) => setTimeout(done, 300)); }}
    />
  );
}
