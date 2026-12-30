import { useState } from 'react';
import { Button, Dialog } from '@iluisa/strata/kit';

export default function Confirm() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>Restart service</Button>
      <Dialog
        open={open}
        kind="confirm"
        title="Restart payments?"
        body="Each replica restarts in turn; requests keep being served."
        confirmLabel="Restart"
        onConfirm={() => setOpen(false)}
        onClose={() => setOpen(false)}
      />
    </>
  );
}
