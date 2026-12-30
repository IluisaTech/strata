import { useState } from 'react';
import { Button, List, type ListItem } from '@iluisa/strata/kit';

const ROWS = [
  { id: 'cert', title: 'shop.acme.dev', meta: 'Certificate expires tomorrow', fix: 'Renew' },
  { id: 'deploy', title: 'payments v1.4.2', meta: 'Waiting on an approval', fix: 'Approve' },
];

// The row's action runs the fix in place; the row leaves the list when it is done.
export default function AFixInOneCall() {
  const [open, setOpen] = useState(ROWS.map((r) => r.id));
  const [busy, setBusy] = useState<string | null>(null);
  const fix = (id: string) => {
    setBusy(id);
    // Stands in for the call that fixes it.
    window.setTimeout(() => {
      setBusy(null);
      setOpen((ids) => ids.filter((x) => x !== id));
    }, 800);
  };
  const items: ListItem[] = ROWS.filter((r) => open.includes(r.id)).map((r) => ({
    id: r.id,
    tone: 'warning',
    title: r.title,
    meta: r.meta,
    action: <Button size="sm" busy={busy === r.id} onClick={() => fix(r.id)}>{r.fix}</Button>,
  }));
  return <List label="Needs you" preset="attention" items={items} empty="Nothing needs you." />;
}
