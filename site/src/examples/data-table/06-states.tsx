import {
  Button,
  DataTable,
  KitProvider,
  StateMessage,
  NameCell,
  StatusTag,
  useKit,
  type Column,
  type KitState,
} from '@iluisa/strata/kit';

type Service = { name: string; env: string; state: 'ready' | 'pending' };

const rows: Service[] = [
  { name: 'payments', env: 'prod', state: 'ready' },
  { name: 'invoices', env: 'staging', state: 'pending' },
];

const columns: Column<Service>[] = [
  {
    key: 'name',
    header: 'Name',
    flex: true,
    render: (r) => <NameCell name={r.name} sub={r.env} />,
  },
  { key: 'state', header: 'State', width: '8rem', render: (r) => <StatusTag state={r.state} /> },
];

const STATES: KitState[] = ['ready', 'loading', 'refreshing', 'stale', 'empty', 'error', 'denied'];

// Each state is drawn inside the table's own frame: the header stays.
// The matrix shows the loading shape at once; a page keeps the 1 s delay.
export default function States() {
  const kit = useKit();
  return (
    <KitProvider
      value={{
        ...kit,
        timing: { loadingDelayMs: 0, progressAfterMs: 1e9, backgroundAfterMs: 1e9 },
      }}
    >
      <div className="grid grid-cols-2 gap-x-6 gap-y-5" data-states-matrix>
        {STATES.map((s) => (
          <div key={s} className="min-w-0 space-y-1.5">
            <div className="font-mono text-xs text-ink-muted">state="{s}"</div>
            <DataTable<Service>
              caption={`Services (${s})`}
              columns={columns}
              rows={s === 'empty' ? [] : rows}
              rowKey={(r) => r.name}
              state={s}
              error={new Error('The services could not be read.')}
              onRetry={() => {}}
              placeholderRows={2}
              empty={
                s === 'empty' ? (
                  <StateMessage
                    kind="empty"
                    compact
                    what="No services yet."
                    action={
                      <Button variant="secondary" size="sm">
                        Create a service
                      </Button>
                    }
                  />
                ) : undefined
              }
            />
          </div>
        ))}
      </div>
    </KitProvider>
  );
}
