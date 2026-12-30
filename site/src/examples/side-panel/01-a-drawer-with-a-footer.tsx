import { useState } from 'react';
import { Button, Drawer, Field, Input } from '@iluisa/strata/kit';

export default function ADrawerWithAFooter() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>Edit connection</Button>
      <Drawer
        open={open}
        title="Edit connection"
        description="Changes apply to new requests."
        onClose={() => setOpen(false)}
        footer={
          <>
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" onClick={() => setOpen(false)}>
              Save changes
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Field label="Host" htmlFor="conn-host">
            <Input id="conn-host" defaultValue="db.internal" />
          </Field>
          <Field label="Port" htmlFor="conn-port">
            <Input id="conn-port" defaultValue="5432" />
          </Field>
        </div>
      </Drawer>
    </>
  );
}
