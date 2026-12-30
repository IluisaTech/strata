import { useState } from 'react';
import { FormSection, Radio } from '@iluisa/strata/kit';
import { type ConfiguratorConfig, type PropValues } from './types';

interface Choice { value: string; label: string; help: string }

const CHOICES: Choice[] = [
  { value: 'private', label: 'Private', help: 'Only people you add.' },
  { value: 'internal', label: 'Internal', help: 'Everyone in the organization.' },
  { value: 'public', label: 'Public', help: 'Anyone with the link.' },
];
/** A disabled choice always says why (T-36). */
const OFF = 'Turned off by your organization.';

/** One radio's props as the preview passes them and the code writes them. */
function radioOf(c: Choice, v: PropValues) {
  const off = v.lockPublic === true && c.value === 'public';
  return { label: c.label, help: off ? OFF : v.help === true ? c.help : undefined, disabled: off || undefined };
}

function Preview({ v }: { v: PropValues }) {
  const [visibility, setVisibility] = useState('private');
  return (
    <FormSection title="Visibility" className="max-w-sm">
      <div className="space-y-3">
        {CHOICES.map((c) => (
          <Radio key={c.value} checked={visibility === c.value} onChange={() => setVisibility(c.value)} {...radioOf(c, v)} />
        ))}
      </div>
    </FormSection>
  );
}

/** One attribute per line, so the snippet reads without a sideways scroll. */
const radioCode = (c: Choice, v: PropValues, pad: string) => {
  const r = radioOf(c, v);
  const attrs = [
    `checked={visibility === '${c.value}'}`,
    `onChange={() => setVisibility('${c.value}')}`,
    `label="${r.label}"`,
    ...(r.help ? [`help="${r.help}"`] : []),
    ...(r.disabled ? ['disabled'] : []),
  ];
  return [`${pad}<Radio`, ...attrs.map((x) => `${pad}  ${x}`), `${pad}/>`].join('\n');
};

export const config: ConfiguratorConfig = {
  slug: 'radio',
  tag: 'Radio',
  imports: "import { useState } from 'react';\nimport { FormSection, Radio } from '@iluisa/strata/kit';",
  controls: [
    { name: 'help', label: 'help under each choice', kind: 'boolean', default: true, inCode: false },
    { name: 'lockPublic', label: 'a disabled choice', kind: 'boolean', default: false, inCode: false },
  ],
  render: (v) => <Preview v={v} />,
  // A group is several radios, so the snippet writes each one from the same props.
  wrap: (_jsx, v) => [
    'export default function Visibility() {',
    "  const [visibility, setVisibility] = useState('private');",
    '  return (',
    '    <FormSection title="Visibility">',
    '      <div className="space-y-3">',
    ...CHOICES.map((c) => radioCode(c, v, '        ')),
    '      </div>',
    '    </FormSection>',
    '  );',
    '}',
  ].join('\n'),
};
