import { useState } from 'react';
import { Button, Dialog, Field, Input } from '@iluisa/strata/kit';

export default function ADialogWithFields() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>New bucket</Button>
      <Dialog
        open={open}
        kind="form"
        title="New bucket"
        onClose={() => setOpen(false)}
        footer={(
          <>
            <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
            <Button variant="primary" onClick={() => setOpen(false)}>Create bucket</Button>
          </>
        )}
      >
        <Field label="Name" htmlFor="bucket-name" help="Lowercase letters, digits and dashes.">
          <Input id="bucket-name" placeholder="training-data" />
        </Field>
      </Dialog>
    </>
  );
}
