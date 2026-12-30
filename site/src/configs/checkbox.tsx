import { useState } from 'react';
import { Checkbox } from '@iluisa/strata/kit';
import { opt, type ConfiguratorConfig, type PropValues } from './types';

function Preview({ v }: { v: PropValues }) {
  const [checked, setChecked] = useState(false);
  return (
    <Checkbox
      checked={checked}
      onChange={setChecked}
      label={String(v.label)}
      help={opt(v.help)}
      disabled={v.disabled === true}
      indeterminate={v.indeterminate === true}
    />
  );
}

export const config: ConfiguratorConfig = {
  slug: 'checkbox',
  tag: 'Checkbox',
  imports: "import { useState } from 'react';\nimport { Checkbox } from '@iluisa/strata/kit';",
  controls: [
    { name: 'label', required: true, kind: 'text', default: 'Require a review' },
    { name: 'help', kind: 'text', default: '' },
    { name: 'disabled', kind: 'boolean', default: false, reason: { prop: 'help', text: 'Only a project owner can change this.' } },
    { name: 'indeterminate', kind: 'boolean', default: false },
  ],
  fixed: ['checked={checked}', 'onChange={setChecked}'],
  wrap: (jsx) => `export default function Example() {\n  const [checked, setChecked] = useState(false);\n  return (\n${jsx.split('\n').map((l) => `    ${l}`).join('\n')}\n  );\n}`,
  render: (v) => <Preview v={v} />,
};
