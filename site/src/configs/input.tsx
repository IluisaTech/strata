import { Search } from 'lucide-react';
import { Field, Input } from '@iluisa/strata/kit';
import { indent, opt, type ConfiguratorConfig } from './types';

const PLACEHOLDER: Record<string, string> = { text: 'payments', number: '3', date: '', search: 'Filter by name', email: 'ops@example.com' };

export const config: ConfiguratorConfig = {
  slug: 'input',
  tag: 'Input',
  imports: "import { Search } from 'lucide-react';\nimport { Field, Input } from '@iluisa/strata/kit';",
  controls: [
    { name: 'type', kind: 'enum', options: ['text', 'number', 'date', 'search', 'email'], default: 'text' },
    { name: 'placeholder', kind: 'text', default: 'payments' },
    { name: 'label', label: 'Field label', kind: 'text', default: 'Service name', inCode: false },
  ],
  // An Input is labelled by its Field; the snippet writes the pair.
  wrap: (jsx, v) => {
    const input = v.type === 'search' ? jsx.replace(/\s*\/>$/, ' prefix={<Search aria-hidden className="h-4 w-4" />} />') : jsx;
    return `export default function Example() {\n  return (\n    <Field label="${String(v.label)}">\n${indent(input, 6)}\n    </Field>\n  );\n}`;
  },
  render: (v) => (
    <div className="w-72">
      <Field label={String(v.label)}>
        <Input
          type={String(v.type)}
          placeholder={opt(v.placeholder) ?? PLACEHOLDER[String(v.type)]}
          prefix={v.type === 'search' ? <Search aria-hidden className="h-4 w-4" /> : undefined}
        />
      </Field>
    </div>
  ),
};
