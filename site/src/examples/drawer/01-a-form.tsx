import { useState } from 'react';
import { Button, Drawer, Field, Input } from '@iluisa/strata/kit';

export default function AForm() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>Edit variables</Button>
      <Drawer
        open={open}
        title="Environment variables"
        description="Changes apply on the next deploy."
        onClose={() => setOpen(false)}
        footer={(
          <>
            <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
            <Button variant="primary" onClick={() => setOpen(false)}>Save</Button>
          </>
        )}
      >
        <div className="space-y-4">
          <Field label="LOG_LEVEL"><Input defaultValue="info" /></Field>
          <Field label="REGION"><Input defaultValue="us-east" /></Field>
        </div>
      </Drawer>
    </>
  );
}
