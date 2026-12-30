import { useState } from 'react';
import { Button, Dialog } from '@iluisa/strata/kit';

export default function TypeToConfirm() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="danger" onClick={() => setOpen(true)}>Delete cluster…</Button>
      <Dialog
        open={open}
        kind="confirm"
        tone="danger"
        title="Delete rack-07?"
        body="Its 4 nodes are drained and released. This cannot be undone."
        confirmLabel="Delete cluster"
        requireText="rack-07"
        onConfirm={() => setOpen(false)}
        onClose={() => setOpen(false)}
      />
    </>
  );
}
