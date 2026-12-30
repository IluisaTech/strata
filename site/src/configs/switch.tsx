import { useState } from 'react';
import { Switch } from '@iluisa/strata/kit';
import { opt, type ConfiguratorConfig, type PropValues } from './types';

function Preview({ v }: { v: PropValues }) {
  const [checked, setChecked] = useState(false);
  return <Switch checked={checked} onChange={setChecked} label={String(v.label)} help={opt(v.help)} disabled={v.disabled === true} />;
}

export const config: ConfiguratorConfig = {
  slug: 'switch',
  tag: 'Switch',
  imports: "import { useState } from 'react';\nimport { Switch } from '@iluisa/strata/kit';",
  controls: [
    { name: 'label', required: true, kind: 'text', default: 'Sleep when idle' },
    { name: 'help', kind: 'text', default: 'Takes effect immediately.' },
    { name: 'disabled', kind: 'boolean', default: false, reason: { prop: 'help', text: 'Only a project owner can change this.' } },
  ],
  fixed: ['checked={checked}', 'onChange={setChecked}'],
  wrap: (jsx) => `export default function Example() {\n  const [checked, setChecked] = useState(false);\n  return (\n${jsx.split('\n').map((l) => `    ${l}`).join('\n')}\n  );\n}`,
  render: (v) => <Preview v={v} />,
};
