import { useState } from 'react';
import { Button, Drawer, KeyValue, KeyValues, StatusTag } from '@iluisa/strata/kit';

export default function AWideReadout() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>Open delivery</Button>
      <Drawer open={open} size="lg" title="Delivery 4f1e" onClose={() => setOpen(false)}>
        <KeyValues variant="rows">
          <KeyValue label="State"><StatusTag state="failed" /></KeyValue>
          <KeyValue label="Endpoint">https://hooks.acme.dev/build</KeyValue>
          <KeyValue label="Attempts">3 of 5</KeyValue>
        </KeyValues>
      </Drawer>
    </>
  );
}
