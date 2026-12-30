import {
  Button,
  DataTable,
  KitProvider,
  StateMessage,
  useKit,
  type Column,
} from '@iluisa/strata/kit';

type Row = { name: string; size: string };

const columns: Column<Row>[] = [
  { key: 'name', header: 'Name', flex: true, render: (r) => r.name },
  { key: 'size', header: 'Size', width: '6rem', align: 'right', render: (r) => r.size },
];

// One prop, `state`, for every state; `empty` says what this list holds and
// what to do next. The example shows the loading shape at once; a page keeps
// the 1 s delay before it.
export default function LoadingAndEmpty() {
  const kit = useKit();
  return (
    <KitProvider
      value={{
        ...kit,
        timing: { loadingDelayMs: 0, progressAfterMs: 1e9, backgroundAfterMs: 1e9 },
      }}
    >
      <div className="grid grid-cols-3 gap-4">
        <DataTable<Row>
          caption="Buckets (loading)"
          columns={columns}
          rows={[]}
          rowKey={(r) => r.name}
          state="loading"
          placeholderRows={3}
        />
        <DataTable<Row>
          caption="Buckets (empty)"
          columns={columns}
          rows={[]}
          rowKey={(r) => r.name}
          state="empty"
          empty={
            <StateMessage
              kind="empty"
              compact
              what="No buckets yet."
              action={<Button size="sm">Create a bucket</Button>}
            />
          }
        />
        <DataTable<Row>
          caption="Buckets (nothing matches)"
          columns={columns}
          rows={[]}
          rowKey={(r) => r.name}
          state="empty"
          empty={<StateMessage kind="empty-filtered" compact onClear={() => {}} />}
        />
      </div>
    </KitProvider>
  );
}
