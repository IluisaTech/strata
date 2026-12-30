import { useState } from 'react';
import { StatusBar, type StatusBarSegment } from '@iluisa/strata/kit';
import { component, lit, type ConfiguratorConfig, type PropValues } from './types';

/** The one rollout the preview renders and the snippet prints; the zero segment shows what `showZero` does. */
const SEGMENTS: StatusBarSegment[] = [
  { state: 'up_to_date', count: 12, label: 'Up to date' },
  { state: 'upgrading', count: 1, label: 'Upgrading' },
  { state: 'blocked', count: 2, label: 'Blocked' },
  { state: 'pinned', count: 1, label: 'Pinned' },
  { state: 'failed', count: 0, label: 'Failed' },
];

function Preview({ v }: { v: PropValues }) {
  const [selected, setSelected] = useState<string | null>(null);
  return (
    <div className="w-full max-w-xl">
      <StatusBar
        total={16}
        segments={SEGMENTS}
        selected={selected}
        onSelect={setSelected}
        label={String(v.label)}
        size={v.size as 'sm' | 'md'}
        legend={v.legend === true}
        showZero={v.showZero === true}
      />
    </div>
  );
}

export const config: ConfiguratorConfig = {
  slug: 'status-bar',
  tag: 'StatusBar',
  imports: "import { useState } from 'react';\nimport { StatusBar, type StatusBarSegment } from '@iluisa/strata/kit';",
  controls: [
    { name: 'label', required: true, kind: 'text', default: 'Rollout of 16 products' },
    { name: 'size', kind: 'enum', options: ['sm', 'md'], default: 'md' },
    { name: 'legend', kind: 'boolean', default: true },
    { name: 'showZero', kind: 'boolean', default: false },
  ],
  fixed: ['total={16}', 'segments={segments}', 'selected={selected}', 'onSelect={setSelected}'],
  render: (v) => <Preview v={v} />,
  wrap: (jsx) => component('Rollout', jsx, {
    before: [`const segments: StatusBarSegment[] = ${lit(SEGMENTS)};`],
    hooks: ['const [selected, setSelected] = useState<string | null>(null);'],
  }),
};
