import { useState } from 'react';
import { Field, Listbox } from '@iluisa/strata/kit';

export default function WithHints() {
  const [roleset, setRoleset] = useState('owner');
  return (
    <div className="page-content-read">
      <Field label="Roleset">
        <Listbox
          value={roleset}
          onChange={setRoleset}
          options={[
            { value: 'owner', label: 'Owner', hint: '4 roles' },
            { value: 'editor', label: 'Editor', hint: '3 roles' },
            { value: 'viewer', label: 'Viewer', hint: '1 role' },
            { value: 'billing', label: 'Billing', hint: 'Needs an owner', disabled: true },
          ]}
        />
      </Field>
    </div>
  );
}
