import { useState } from 'react';
import { Listbox, type ListboxOption } from '@iluisa/strata/kit';
import { component, lit, type ConfiguratorConfig, type PropValues } from './types';

/** The one list the preview renders and the snippet prints. */
const OPTIONS: ListboxOption[] = [
  { value: 'owner', label: 'Owner', hint: '4 roles' },
  { value: 'editor', label: 'Editor', hint: '3 roles' },
  { value: 'viewer', label: 'Viewer', hint: '1 role' },
  { value: 'billing', label: 'Billing', hint: 'Needs an owner', disabled: true },
];

function Preview({ v }: { v: PropValues }) {
  const [roleset, setRoleset] = useState('owner');
  return (
    <div className="w-64">
      <Listbox value={roleset} onChange={setRoleset} options={OPTIONS} ariaLabel="Roleset" compact={v.compact === true} quiet={v.quiet === true} />
    </div>
  );
}

export const config: ConfiguratorConfig = {
  slug: 'listbox',
  tag: 'Listbox',
  imports: "import { useState } from 'react';\nimport { Listbox, type ListboxOption } from '@iluisa/strata/kit';",
  controls: [
    { name: 'compact', kind: 'boolean', default: false },
    { name: 'quiet', kind: 'boolean', default: false },
  ],
  fixed: ['value={roleset}', 'onChange={setRoleset}', 'options={options}', 'ariaLabel="Roleset"'],
  render: (v) => <Preview v={v} />,
  wrap: (jsx) => component('PickRoleset', jsx, {
    before: [`const options: ListboxOption[] = ${lit(OPTIONS)};`],
    hooks: ["const [roleset, setRoleset] = useState('owner');"],
  }),
};
