import { useState } from 'react';
import { Field, NumberInput } from '@iluisa/strata/kit';
import { opt, type ConfiguratorConfig, type PropValues } from './types';

const START: Record<string, number> = { duration: 3600, bytes: 1024 ** 3, percent: 50, cores: 4 };

function Preview({ v }: { v: PropValues }) {
  const [value, setValue] = useState<number | null>(START[String(v.unit)]);
  return (
    <div className="w-72">
      <Field label="Value">
        <NumberInput value={value} onChange={setValue} unit={opt(v.unit)} commit={v.commit as 'snap'} stepper={v.stepper !== false} min={0} />
      </Field>
    </div>
  );
}

export const config: ConfiguratorConfig = {
  slug: 'number-input',
  tag: 'NumberInput',
  imports: "import { useState } from 'react';\nimport { Field, NumberInput } from '@iluisa/strata/kit';",
  controls: [
    { name: 'unit', kind: 'enum', options: ['duration', 'bytes', 'percent', 'cores'], default: 'duration', required: true },
    { name: 'commit', kind: 'enum', options: ['snap', 'validate'], default: 'snap' },
    { name: 'stepper', kind: 'boolean', default: true },
  ],
  fixed: ['value={value}', 'onChange={setValue}', 'min={0}'],
  wrap: (jsx, v) => `export default function Example() {\n  const [value, setValue] = useState<number | null>(${START[String(v.unit)]});\n  return (\n    <Field label="Value">\n${jsx.split('\n').map((l) => `      ${l}`).join('\n')}\n    </Field>\n  );\n}`,
  render: (v) => <Preview key={String(v.unit)} v={v} />,
};
