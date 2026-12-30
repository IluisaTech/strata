import { useEffect, useState } from 'react';
import { Button, Drawer, confirmDialog } from '@iluisa/strata/kit';

export default function AConfirmOverIt() {
  const [open, setOpen] = useState(false);
  const [state, setState] = useState('Running');
  // The drawer shows the service live: its request rate refreshes every second while it is open.
  const [rate, setRate] = useState(412);
  useEffect(() => {
    if (!open || state === 'Disabled') return undefined;
    const timer = setInterval(() => setRate((r) => (r >= 440 ? 412 : r + 4)), 1000);
    return () => clearInterval(timer);
  }, [open, state]);
  const disable = async () => {
    const ok = await confirmDialog({
      title: 'Disable the payments service?',
      body: 'It stops taking requests until it is enabled again.',
      confirmLabel: 'Disable',
      tone: 'danger',
    });
    if (ok) setState('Disabled');
  };
  return (
    <>
      <Button onClick={() => setOpen(true)}>Open the service</Button>
      <Drawer open={open} title="payments" description={state === 'Disabled' ? state : `${state}, ${rate} requests a minute`} onClose={() => setOpen(false)}>
        <Button variant="danger" onClick={disable} disabled={state === 'Disabled'} disabledReason="It is disabled already">Disable the service…</Button>
      </Drawer>
    </>
  );
}
