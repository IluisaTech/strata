import { useState } from 'react';
import { SegmentedControl, type Segment } from '@iluisa/strata/kit';
import { opt, type ConfiguratorConfig, type PropValues } from './types';

const SETS: Record<string, Segment<string>[]> = {
  two: [{ value: 'list', label: 'List' }, { value: 'map', label: 'Map' }],
  three: [{ value: 'day', label: 'Day' }, { value: 'week', label: 'Week' }, { value: 'month', label: 'Month' }],
};

function segmentsOf(v: PropValues): Segment<string>[] {
  const base = SETS[String(v.segments)];
  return v.disabledOption === true
    ? [...base, { value: 'all', label: 'All time', disabled: true, disabledReason: 'Kept for 90 days only' }]
    : base;
}

const literal = (segs: Segment<string>[]) =>
  `[${segs.map((s) => `{ value: '${s.value}', label: '${s.label}'${s.disabled ? `, disabled: true, disabledReason: '${s.disabledReason}'` : ''} }`).join(', ')}]`;

function Preview({ v }: { v: PropValues }) {
  const segs = segmentsOf(v);
  const [value, setValue] = useState(segs[0].value);
  return <SegmentedControl label={opt(v.label)} value={segs.some((s) => s.value === value) ? value : segs[0].value} onChange={setValue} segments={segs} />;
}

export const config: ConfiguratorConfig = {
  slug: 'segmented-control',
  tag: 'SegmentedControl',
  imports: "import { useState } from 'react';\nimport { SegmentedControl } from '@iluisa/strata/kit';",
  controls: [
    { name: 'label', required: true, kind: 'text', default: 'View' },
    { name: 'segments', label: 'segments', kind: 'enum', options: ['two', 'three'], default: 'two', inCode: false },
    { name: 'disabledOption', label: 'a disabled segment', kind: 'boolean', default: false, inCode: false },
  ],
  fixed: (v) => ['value={value}', 'onChange={setValue}', `segments={${literal(segmentsOf(v))}}`],
  wrap: (jsx, v) => `export default function Example() {\n  const [value, setValue] = useState('${segmentsOf(v)[0].value}');\n  return (\n${jsx.split('\n').map((l) => `    ${l}`).join('\n')}\n  );\n}`,
  render: (v) => <Preview key={`${v.segments}-${v.disabledOption}`} v={v} />,
};
