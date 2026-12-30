import { useState } from 'react';
import { Button, Dialog, FormSection, Radio } from '@iluisa/strata/kit';

export default function Visibility() {
  const [open, setOpen] = useState(false);
  const [visibility, setVisibility] = useState('internal');
  return (
    <>
      <Button onClick={() => setOpen(true)}>Change visibility</Button>
      <Dialog
        open={open}
        title="Change the visibility of payments"
        onClose={() => setOpen(false)}
        footer={(
          <>
            <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
            <Button variant="primary" onClick={() => setOpen(false)}>Save</Button>
          </>
        )}
      >
        <FormSection title="Visibility">
          <Radio label="Private" help="Only its members." checked={visibility === 'private'} onChange={() => setVisibility('private')} />
          <Radio label="Internal" help="Everyone in the organization." checked={visibility === 'internal'} onChange={() => setVisibility('internal')} />
          <Radio label="Public" help="Anyone, signed in or not." checked={visibility === 'public'} onChange={() => setVisibility('public')} />
        </FormSection>
      </Dialog>
    </>
  );
}
