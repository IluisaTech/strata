import { useState } from 'react';
import { Button, DataGrid, Field, Select, type GridColumn, type GridEdits, type GridSaveResult } from '@iluisa/strata/kit';

type Row = { id: string; name: string; rows: number; updated: string };
const data: Row[] = [
  { id: 'a', name: 'invoices', rows: 18240, updated: '2026-11-30' },
  { id: 'b', name: 'vendors', rows: 412, updated: '2026-11-29' },
  { id: 'c', name: 'line_items', rows: 96115, updated: '2026-11-30' },
];
const columns: GridColumn<Row>[] = [
  { key: 'name', header: 'Name', width: 200, mono: true },
  { key: 'rows', header: 'Rows', kind: 'number' },
  { key: 'updated', header: 'Updated', kind: 'date' },
];

type State = 'loading' | 'empty' | 'error' | 'read-only' | 'editing' | 'conflict' | 'saving';

/**
 * Every state the grid draws, in its own frame; the toolbar and header stay put. Editing, Conflict and Saving
 * start with one staged edit: press Save to see the conflict bar or the busy bar.
 */
export default function States() {
  const [state, setState] = useState<State>('loading');
  const [edits, setEdits] = useState<GridEdits>({});
  const pick = (next: State) => {
    setState(next);
    setEdits(next === 'editing' || next === 'conflict' || next === 'saving' ? { b: { rows: 420 } } : {});
  };
  const save = (): Promise<GridSaveResult> =>
    state === 'saving'
      ? new Promise(() => {})
      : Promise.resolve(state === 'conflict' ? { saved: [], conflicts: ['b'], failed: [] } : { saved: ['b'], conflicts: [], failed: [] });
  return (
    <div className="grid gap-3">
      <div className="w-56">
        <Field label="State" htmlFor="grid-state">
          <Select id="grid-state" value={state} onChange={(e) => pick(e.target.value as State)}>
            <option value="loading">Loading</option>
            <option value="empty">Empty</option>
            <option value="error">Error</option>
            <option value="read-only">Read-only</option>
            <option value="editing">Editing</option>
            <option value="conflict">Conflict</option>
            <option value="saving">Saving</option>
          </Select>
        </Field>
      </div>
      <DataGrid<Row>
        key={state}
        label="Tables"
        rows={state === 'empty' ? [] : data}
        rowKey={(r) => r.id}
        columns={columns}
        height={200}
        status={state === 'loading' ? 'loading' : state === 'error' ? 'error' : 'ready'}
        error={new Error('The dataset could not be read. The service did not answer.')}
        onRetry={() => pick('read-only')}
        empty="No tables yet."
        emptyAction={<Button size="sm" variant="secondary">Add data</Button>}
        readOnly={state === 'read-only' ? 'Rows in an app database change through its migrations' : undefined}
        edits={edits}
        onEditsChange={setEdits}
        onSave={state === 'read-only' ? undefined : save}
        onReloadRows={async () => {}}
      />
    </div>
  );
}
