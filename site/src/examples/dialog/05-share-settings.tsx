import { useState } from 'react';
import { Button, CopyButton, Dialog, Field, FormSection, Input, Radio, SegmentedControl } from '@iluisa/strata/kit';

export default function ShareSettings() {
  const [open, setOpen] = useState(false);
  const [access, setAccess] = useState('comment');
  const [link, setLink] = useState('invited');
  const close = () => setOpen(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>Share report</Button>
      <Dialog
        open={open}
        title="Share the Q3 report"
        onClose={close}
        footer={(
          <>
            <CopyButton variant="text" size="md" label="Copy link" value="https://example.com/reports/q3" />
            <Button variant="primary" onClick={close}>Share</Button>
          </>
        )}
      >
        <div className="space-y-4">
          <SegmentedControl
            label="Access"
            value={access}
            onChange={setAccess}
            segments={[{ value: 'view', label: 'View' }, { value: 'comment', label: 'Comment' }, { value: 'edit', label: 'Edit' }]}
          />
          <Field label="People">
            <Input type="email" placeholder="ada@example.com" />
          </Field>
          <FormSection title="Who the link works for">
            <Radio label="Anyone with the link" checked={link === 'anyone'} onChange={() => setLink('anyone')} />
            <Radio label="Only people invited" checked={link === 'invited'} onChange={() => setLink('invited')} />
          </FormSection>
        </div>
      </Dialog>
    </>
  );
}
