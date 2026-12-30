import { useState } from 'react';
import { Button, Dialog } from '@iluisa/strata/kit';

export default function AConfirm() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="danger" onClick={() => setOpen(true)}>Revoke token…</Button>
      <Dialog
        open={open}
        kind="confirm"
        tone="danger"
        title="Revoke the deploy token?"
        body="CI jobs that use it stop at their next request. This cannot be undone."
        confirmLabel="Revoke token"
        onConfirm={() => setOpen(false)}
        onClose={() => setOpen(false)}
      />
    </>
  );
}
