import { useState } from 'react';
import { Button, Dialog, KeyValue, KeyValues } from '@iluisa/strata/kit';

export default function Large() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>View release notes</Button>
      <Dialog
        open={open}
        kind="form"
        size="lg"
        title="Release 0.1.220"
        onClose={() => setOpen(false)}
        footer={<Button onClick={() => setOpen(false)}>Close</Button>}
      >
        <KeyValues variant="rows">
          <KeyValue label="Published">2026-10-30 14:05</KeyValue>
          <KeyValue label="Commit">7f3a9c2</KeyValue>
          <KeyValue label="Changes">
            Faster cold starts; the Pager reads page numbers aloud.
          </KeyValue>
        </KeyValues>
      </Dialog>
    </>
  );
}
