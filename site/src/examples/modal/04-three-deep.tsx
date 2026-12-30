import { useState } from 'react';
import { Button, Dialog, Field, Input, confirmDialog } from '@iluisa/strata/kit';

export default function ThreeDeep() {
  const [settings, setSettings] = useState(false);
  const [transfer, setTransfer] = useState(false);
  const [owner, setOwner] = useState('');
  const [ownerNow, setOwnerNow] = useState('Ada Lovelace');
  const confirm = async () => {
    const to = owner.trim() || 'Grace Hopper';
    const ok = await confirmDialog({
      title: `Transfer payments-api to ${to}?`,
      body: 'You stay on the project as an editor.',
      confirmLabel: 'Transfer',
    });
    if (ok) { setOwnerNow(to); setTransfer(false); }
  };
  return (
    <>
      <Button onClick={() => setSettings(true)}>Project settings</Button>
      <Dialog
        open={settings}
        title="Project settings"
        onClose={() => setSettings(false)}
        footer={<Button onClick={() => setSettings(false)}>Done</Button>}
      >
        <div className="space-y-4">
          <Field label="Name">
            <Input defaultValue="payments-api" />
          </Field>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-ink-muted">Owner: {ownerNow}</p>
            <Button size="sm" onClick={() => setTransfer(true)}>Transfer ownership…</Button>
          </div>
        </div>
      </Dialog>
      <Dialog
        open={transfer}
        title="Transfer ownership"
        onClose={() => setTransfer(false)}
        footer={(
          <>
            <Button variant="ghost" onClick={() => setTransfer(false)}>Cancel</Button>
            <Button variant="primary" onClick={confirm}>Transfer…</Button>
          </>
        )}
      >
        <Field label="New owner">
          <Input value={owner} onChange={(e) => setOwner(e.target.value)} placeholder="Name or email" />
        </Field>
      </Dialog>
    </>
  );
}
