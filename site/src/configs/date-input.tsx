import { useState } from 'react';
import { Field } from '@iluisa/strata/kit';
import { DateInput } from '@iluisa/strata/kit/datetime';
import { type ConfiguratorConfig, type PropValues } from './types';

function Preview({ v }: { v: PropValues }) {
  const [value, setValue] = useState('2026-06-15');
  return (
    <div className="w-72">
      <Field label="Expires">
        <DateInput value={value} onChange={setValue} calendar={v.calendar === false ? false : undefined} required={v.required === true} />
      </Field>
    </div>
  );
}

export const config: ConfiguratorConfig = {
  slug: 'date-input',
  tag: 'DateInput',
  imports: "import { useState } from 'react';\nimport { Field } from '@iluisa/strata/kit';\nimport { DateInput } from '@iluisa/strata/kit/datetime';",
  controls: [
    { name: 'calendar', kind: 'boolean', default: true, componentDefault: true },
    { name: 'required', kind: 'boolean', default: false },
  ],
  fixed: ['value={value}', 'onChange={setValue}'],
  wrap: (jsx) => `export default function Example() {\n  const [value, setValue] = useState('2026-06-15');\n  return (\n    <Field label="Expires">\n${jsx.split('\n').map((l) => `      ${l}`).join('\n')}\n    </Field>\n  );\n}`,
  render: (v) => <Preview v={v} />,
};
