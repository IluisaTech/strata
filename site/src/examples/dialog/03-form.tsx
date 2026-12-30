import { useState } from 'react';
import { Button, Dialog, Field, Input } from '@iluisa/strata/kit';

export default function Form() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>New token</Button>
      <Dialog
        open={open}
        title="New token"
        onClose={() => setOpen(false)}
        footer={(
          <>
            <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
            <Button variant="primary" onClick={() => setOpen(false)}>Create token</Button>
          </>
        )}
      >
        <Field label="Name">
          <Input placeholder="ci-deploy" />
        </Field>
      </Dialog>
    </>
  );
}
