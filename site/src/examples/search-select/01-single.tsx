import { useState } from 'react';
import { Field, SearchSelect, type PickerOption } from '@iluisa/strata/kit';

const REPOS: PickerOption[] = [
  { value: 'r-1', label: 'payments', sublabel: 'acme/payments' },
  { value: 'r-2', label: 'invoices', sublabel: 'acme/invoices' },
  { value: 'r-3', label: 'web-store', sublabel: 'acme/web-store' },
  { value: 'r-4', label: 'billing-worker', sublabel: 'acme/billing-worker' },
];

export default function Single() {
  const [repo, setRepo] = useState('r-1');
  return (
    <div className="page-content-read">
      <Field label="Repository">
        <SearchSelect
          value={repo}
          onChange={setRepo}
          options={REPOS}
          placeholder="Find a repository…"
        />
      </Field>
    </div>
  );
}
