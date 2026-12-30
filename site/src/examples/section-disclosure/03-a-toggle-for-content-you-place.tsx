import { useState } from 'react';
import { DisclosureToggle, Field, Input } from '@iluisa/strata/kit';

export default function AToggleForContentYouPlace() {
  const [open, setOpen] = useState(false);
  return (
    <div className="page-content-read space-y-3">
      <Field label="Name" htmlFor="env-name">
        <Input id="env-name" defaultValue="staging" />
      </Field>
      <DisclosureToggle open={open} onOpenChange={setOpen} aria-controls="more-settings">
        2 more settings
      </DisclosureToggle>
      <div id="more-settings" hidden={!open} className="space-y-3">
        <Field label="Region" htmlFor="env-region">
          <Input id="env-region" defaultValue="us-east" />
        </Field>
        <Field label="Idle timeout" htmlFor="env-idle">
          <Input id="env-idle" defaultValue="15 min" />
        </Field>
      </div>
    </div>
  );
}
