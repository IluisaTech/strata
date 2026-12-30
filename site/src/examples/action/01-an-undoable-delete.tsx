import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { Button, DataTable, NameCell } from '@iluisa/strata/kit';
import { useAction } from '@iluisa/strata/kit/state';

type Key = { id: string; name: string; created: string };
const KEYS: Key[] = [
  { id: 'k1', name: 'ci-deploy', created: '2026-10-02' },
  { id: 'k2', name: 'analytics-read', created: '2026-09-18' },
  { id: 'k3', name: 'backup-writer', created: '2026-08-30' },
];

// Your API call.
const deleteKey = (id: string) => new Promise<void>((done) => window.setTimeout(() => done(), 400 + id.length));

// Delete takes the row away at once and offers Undo, instead of asking first.
// The request is held while the toast is up (`deferred`): Undo just puts the
// row back, and the delete is sent when the toast leaves any other way. A
// failure puts the row back and raises the kit's failure toast.
export default function AnUndoableDelete() {
  const [keys, setKeys] = useState(KEYS);
  const remove = useAction((k: Key) => deleteKey(k.id), {
    deferred: true,
    success: (_, k) => `Key ${k.name} deleted`,
    optimistic: (k) => {
      setKeys((all) => all.filter((x) => x.id !== k.id));
      return () => setKeys((all) => (all.some((x) => x.id === k.id) ? all : [...all, k].sort((a, b) => a.id.localeCompare(b.id))));
    },
  });
  return (
    <div className="page-content-read">
      <DataTable
        caption="API keys"
        rows={keys}
        rowKey={(k) => k.id}
        empty="No keys."
        columns={[
          { key: 'name', header: 'Key', flex: true, render: (k) => <NameCell name={k.name} /> },
          { key: 'created', header: 'Created', width: '8rem', mono: true, render: (k) => k.created },
          {
            key: 'delete', header: <span className="sr-only">Delete</span>, width: '3rem', align: 'right',
            render: (k) => (
              <Button size="icon-sm" variant="ghost" aria-label={`Delete ${k.name}`} onClick={() => { void remove.run(k); }}>
                <Trash2 aria-hidden className="h-4 w-4" />
              </Button>
            ),
          },
        ]}
      />
    </div>
  );
}
