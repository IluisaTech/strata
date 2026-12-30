import { useState } from 'react';
import { MoreHorizontal, Search } from 'lucide-react';
import {
  Button,
  DataTable,
  Input,
  Menu,
  NameCell,
  PageHeading,
  Pager,
  StateMessage,
  StatusTag,
  confirmDialog,
  useNotice,
  type Column,
  type KitState,
} from '@iluisa/strata/kit';

type Service = {
  name: string;
  env: string;
  state: 'ready' | 'pending' | 'failed';
  replicas: number;
};

const SEED: Service[] = Array.from({ length: 23 }, (_, i) => ({
  name:
    ['payments', 'invoices', 'notifier', 'search', 'billing', 'gateway'][i % 6] +
    (i < 6 ? '' : `-${Math.floor(i / 6) + 1}`),
  env: i % 3 === 0 ? 'staging' : 'prod',
  state: i % 7 === 3 ? 'failed' : i % 5 === 1 ? 'pending' : 'ready',
  replicas: (i % 4) + 1,
}));
const PER_PAGE = 8;

// Your API call. This one answers after a moment with the same rows.
const readServices = () => new Promise<Service[]>((done) => window.setTimeout(() => done(SEED), 1600));

// A list page: the heading with its one primary action, a filter, the table
// with a row-actions menu, its states through `state`, and the pager under
// it. A row opens its service: `rowHref` makes the name a real link (new tab,
// copy link) and keeps the row from being a button around the menu, and a
// plain click goes to `onRowClick`, your router. The menu's clicks and keys
// stay the menu's. Delete asks first: confirmDialog, with the name typed, opens in the
// app root's DialogHost (Get started, step 5), and a toast says it is done (read
// out by the ToastRegion, a polite live region). A failed read shows the
// error and its Retry in place of the rows.
export default function ListPage() {
  const [all, setAll] = useState(SEED);
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [state, setState] = useState<KitState>('ready');
  const [error, setError] = useState<unknown>(null);
  const [opened, setOpened] = useState<string | null>(null);
  const notice = useNotice();

  const matches = all.filter((s) => s.name.includes(query.trim().toLowerCase()));
  const pages = Math.max(1, Math.ceil(matches.length / PER_PAGE));
  const shown = matches.slice((page - 1) * PER_PAGE, page * PER_PAGE);

  const refresh = () => {
    setState('loading');
    readServices().then(
      (rows) => {
        setAll(rows);
        setState('ready');
      },
      (e: unknown) => {
        setError(e);
        setState('error');
      },
    );
  };

  const remove = async (r: Service) => {
    const ok = await confirmDialog({
      title: `Delete ${r.name}?`,
      body: 'Its replicas stop and its routes go. This cannot be undone.',
      confirmLabel: 'Delete service',
      tone: 'danger',
      requireText: r.name,
    });
    if (!ok) return;
    setAll((rows) => rows.filter((x) => x.name !== r.name));
    notice.success(`Deleted ${r.name}`);
  };

  const columns: Column<Service>[] = [
    {
      key: 'name',
      header: 'Name',
      flex: true,
      render: (r) => <NameCell name={r.name} sub={r.env} />,
    },
    { key: 'state', header: 'State', width: '9rem', render: (r) => <StatusTag state={r.state} /> },
    {
      key: 'replicas',
      header: 'Replicas',
      width: '6rem',
      align: 'right',
      render: (r) => r.replicas,
    },
    {
      key: 'actions',
      header: <span className="sr-only">Actions</span>,
      width: '3rem',
      align: 'right',
      render: (r) => (
        <Menu
          size="icon-sm"
          variant="ghost"
          aria-label={`Actions for ${r.name}`}
          icon={<MoreHorizontal aria-hidden className="h-4 w-4" />}
          align="end"
          items={[
            { label: 'Restart', onSelect: () => {} },
            { label: 'Scale…', onSelect: () => {} },
            'separator',
            {
              label: 'Delete…',
              onSelect: () => {
                void remove(r);
              },
              tone: 'danger',
            },
          ]}
        />
      ),
    },
  ];

  return (
    <div className="space-y-3">
      <PageHeading title="Services" action={<Button variant="primary">Create a service</Button>} />
      <div className="flex items-center gap-3">
        <Input
          type="search"
          aria-label="Filter services"
          placeholder="Filter by name"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setPage(1);
          }}
          prefix={<Search aria-hidden className="h-4 w-4" />}
          containerClassName="w-64"
        />
        <Button className="ml-auto" variant="secondary" size="sm" busy={state === 'loading'} onClick={refresh}>
          Refresh
        </Button>
      </div>
      <DataTable<Service>
        caption="Services"
        columns={columns}
        rows={shown}
        rowKey={(r) => r.name}
        rowHref={(r) => `/services/${r.name}`}
        onRowClick={(r) => setOpened(r.name)}
        state={state === 'ready' && matches.length === 0 ? 'empty' : state}
        error={error}
        onRetry={refresh}
        empty={
          query ? (
            <StateMessage kind="empty-filtered" compact onClear={() => setQuery('')} />
          ) : (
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
          )
        }
      />
      {state !== 'error' && matches.length > PER_PAGE && (
        <Pager page={page} totalPages={pages} onChange={setPage} />
      )}
      {opened && <p className="text-small text-ink-muted">Your router opens /services/{opened}.</p>}
    </div>
  );
}
