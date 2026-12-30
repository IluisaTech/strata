import { useState } from 'react';
import { Button, Dialog, Field, Input, Menu } from '@iluisa/strata/kit';

export default function FromAMenu() {
  const [rename, setRename] = useState(false);
  return (
    <>
      <Menu label="Report actions" items={[{ label: 'Rename', onSelect: () => setRename(true) }, { label: 'Duplicate', onSelect: () => {} }]} />
      <Dialog
        open={rename}
        title="Rename the report"
        onClose={() => setRename(false)}
        footer={(
          <>
            <Button variant="ghost" onClick={() => setRename(false)}>Cancel</Button>
            <Button variant="primary" onClick={() => setRename(false)}>Rename</Button>
          </>
        )}
      >
        <Field label="Name">
          <Input defaultValue="Q3 report" />
        </Field>
      </Dialog>
    </>
  );
}
