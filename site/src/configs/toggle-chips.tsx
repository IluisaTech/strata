import { useState } from 'react';
import { ToggleChips } from '@iluisa/strata/kit';
import type { ConfiguratorConfig, PropValues } from './types';

const OPTIONS = [{ value: 'error', label: 'Errors' }, { value: 'warn', label: 'Warnings' }, { value: 'info', label: 'Info' }];

function Preview({ v }: { v: PropValues }) {
  const [value, setValue] = useState<string[]>(['error']);
  return <ToggleChips label="Level" options={OPTIONS} value={value} onChange={setValue} single={v.single === true} />;
}

export const config: ConfiguratorConfig = {
  slug: 'toggle-chips',
  tag: 'ToggleChips',
  imports: "import { useState } from 'react';\nimport { ToggleChips } from '@iluisa/strata/kit';",
  controls: [{ name: 'single', kind: 'boolean', default: false }],
  fixed: [
    'label="Level"',
    'value={value}',
    'onChange={setValue}',
    "options={[\n    { value: 'error', label: 'Errors' },\n    { value: 'warn', label: 'Warnings' },\n    { value: 'info', label: 'Info' },\n  ]}",
  ],
  wrap: (jsx) => `export default function Example() {\n  const [value, setValue] = useState<string[]>(['error']);\n  return (\n${jsx.split('\n').map((l) => `    ${l}`).join('\n')}\n  );\n}`,
  render: (v) => <Preview key={String(v.single)} v={v} />,
};
