import { useState } from 'react';
import { SliderField } from '@iluisa/strata/kit';
import { opt, type ConfiguratorConfig, type PropValues } from './types';

function Preview({ v }: { v: PropValues }) {
  const [value, setValue] = useState(4);
  return (
    <div className="w-72">
      <SliderField label={String(v.label)} value={value} onChange={setValue} min={1} max={8} help={opt(v.help)}
        variant={(opt(v.variant) ?? 'field') as 'field' | 'compact'} marks={v.marks !== false} disabled={v.disabled === true} />
    </div>
  );
}

export const config: ConfiguratorConfig = {
  slug: 'slider',
  tag: 'SliderField',
  imports: "import { useState } from 'react';\nimport { SliderField } from '@iluisa/strata/kit';",
  controls: [
    { name: 'label', required: true, kind: 'text', default: 'GPUs per node' },
    { name: 'help', kind: 'text', default: '' },
    { name: 'variant', kind: 'enum', options: ['field', 'compact'], default: 'field', componentDefault: 'field' },
    { name: 'marks', kind: 'boolean', default: true, componentDefault: true },
    { name: 'disabled', kind: 'boolean', default: false, reason: { prop: 'help', text: 'Only a project owner can resize.' } },
  ],
  fixed: ['value={value}', 'onChange={setValue}', 'min={1}', 'max={8}'],
  wrap: (jsx) => `export default function Example() {\n  const [value, setValue] = useState(4);\n  return (\n${jsx.split('\n').map((l) => `    ${l}`).join('\n')}\n  );\n}`,
  render: (v) => <Preview v={v} />,
};
