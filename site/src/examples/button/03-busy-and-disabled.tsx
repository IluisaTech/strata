import { useState } from 'react';
import { Button } from '@iluisa/strata/kit';

export default function BusyAndDisabled() {
  const [saving, setSaving] = useState(false);
  const save = () => {
    setSaving(true);
    window.setTimeout(() => setSaving(false), 1500);
  };
  // A disabled button's reason sits just before it, so each one ends its own row.
  return (
    <div className="space-y-3">
      <Button busy={saving} onClick={save}>
        Save draft
      </Button>
      <div className="flex justify-end">
        <Button disabled disabledReason="Nothing to discard yet">
          Discard
        </Button>
      </div>
      <div className="flex justify-end">
        <Button variant="primary" disabled disabledReason="Name the environment first">
          Create environment
        </Button>
      </div>
    </div>
  );
}
