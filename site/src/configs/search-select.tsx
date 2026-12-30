import { useState } from 'react';
import { SearchSelect, type PickerOption } from '@iluisa/strata/kit';
import { component, lit, opt, type ConfiguratorConfig, type PropValues } from './types';

/** The one list the preview renders and the snippet prints. */
const REPOS: PickerOption[] = [
  { value: 'r-1', label: 'payments', sublabel: 'acme/payments' },
  { value: 'r-2', label: 'invoices', sublabel: 'acme/invoices' },
  { value: 'r-3', label: 'web-console', sublabel: 'acme/web-console' },
  { value: 'r-4', label: 'billing-worker', sublabel: 'acme/billing-worker' },
];

function Preview({ v }: { v: PropValues }) {
  const [repo, setRepo] = useState('');
  return (
    <div className="w-72">
      <SearchSelect
        value={repo}
        onChange={setRepo}
        options={REPOS}
        ariaLabel="Repository"
        placeholder={opt(v.placeholder)}
        loading={v.loading === true}
        allowCustom={v.allowCustom === true}
      />
    </div>
  );
}

export const config: ConfiguratorConfig = {
  slug: 'search-select',
  tag: 'SearchSelect',
  imports: "import { useState } from 'react';\nimport { SearchSelect, type PickerOption } from '@iluisa/strata/kit';",
  controls: [
    { name: 'placeholder', kind: 'text', default: 'Find a repository…' },
    { name: 'loading', kind: 'boolean', default: false },
    { name: 'allowCustom', kind: 'boolean', default: false },
  ],
  fixed: ['value={repo}', 'onChange={setRepo}', 'options={repos}', 'ariaLabel="Repository"'],
  render: (v) => <Preview v={v} />,
  wrap: (jsx) => component('PickRepository', jsx, {
    before: [`const repos: PickerOption[] = ${lit(REPOS)};`],
    hooks: ["const [repo, setRepo] = useState('');"],
  }),
};
