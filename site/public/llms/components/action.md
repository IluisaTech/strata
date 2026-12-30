# useAction

> Every save, delete and run the same way: one at a time, optimistic with rollback, the kit's toasts, and Undo.

Import: `import { useAction } from '@iluisa/strata/kit/state';` · Specialist component: reach for the core set first. · Category: Actions.

## When to use it
- Any button that changes something on the server.
- Offer Undo (deferred: true) instead of a confirm for a delete that can be reversed.
- failure: 'inline' for a form, so the error sits beside the field.

## Use something else when
- For reading data; that is your data layer's.
- For a delete that cannot be undone; confirm it, with the name typed. → `Dialog` ([card](dialog.md))

## It replaces
- a busy flag, a try/catch and a toast per handler: each one words success, failure and double clicks differently.

## Variants
- `success`: The toast's sentence, naming the thing done: "Run deleted".
- `optimistic`: Change the screen now; return the rollback, called on failure or Undo.
- `undo`: Undo on the success toast reverses a finished action.
- `deferred`: Hold the action while its Undo toast is up (Undo Send); it is sent when the toast leaves any other way, the component unmounts or the page is hidden.
- `failure: 'inline'`: Leave `error` for an `InlineError` beside the control instead of a toast.
- `confirm`: Ask with the kit's confirm dialog first; prefer Undo for a reversible delete.

## States
- idle
- pending (busy, further runs ignored)
- succeeded (toast)
- failed (rolled back, toast or inline)
- held (deferred, Undo up)
- undone

## Do
- Spread `buttonProps` on the button that runs it, so it shows busy while in flight.
- Offer Undo instead of a confirm for a delete that can be reversed.

## Don't
- Raise your own toast beside it: the hook raises the one toast for the action.
- Use `deferred` for an action that must reach the server even if the tab closes at once; send it with `keepalive` or do not defer it.

## Accessibility
- Success and failure are said once: through the toast region, or the kit announcer when no region is mounted.
- Undo is a named button in the toast and says "Undone" when done.

## Functions
- `useAction(fn: (...args: A) => R | Promise<R>, options?: ActionOptions<A, R>): ActionHandle<A, R>`: Runs a save, delete or run the kit's way: one at a time, toasts, rollback, Undo.

## Props

| Component | Prop | Type | Default | Notes |
|---|---|---|---|---|
| useAction() | `run` | `(...args: A) => Promise<R \| undefined>` |  | Runs the action. Resolves the result, or `undefined` when it was ignored, cancelled, deferred or failed. |
| useAction() | `pending` | `boolean` |  | The action is in flight. |
| useAction() | `error` | `unknown` |  | The last failure, until the next run or `reset()`. |
| useAction() | `reset` | `() => void` |  |  |
| useAction() | `buttonProps` | `{ busy: boolean; }` |  | Spread on the button that runs it: `busy` while in flight. |

## Example

The code the site runs on its useAction page (`#/action`), which has 1 more.

```tsx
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
```
