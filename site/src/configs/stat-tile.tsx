import { StatTile, type Tone } from '@iluisa/strata/kit';
import { opt, UNSET, type ConfiguratorConfig } from './types';

export const config: ConfiguratorConfig = {
  slug: 'stat-tile',
  tag: 'StatTile',
  imports: "import { StatTile } from '@iluisa/strata/kit';",
  controls: [
    { name: 'label', required: true, kind: 'text', default: 'Uptime, 30 days' },
    { name: 'value', required: true, kind: 'text', default: '99.95%' },
    { name: 'subtext', kind: 'text', default: '' },
    { name: 'unit', kind: 'text', default: '' },
    { name: 'size', kind: 'enum', options: ['md', 'sm'], default: 'md' },
    { name: 'tone', kind: 'enum', options: [UNSET, 'success', 'warning', 'danger', 'info'], default: UNSET },
    { name: 'muted', kind: 'boolean', default: false },
  ],
  render: (v) => (
    <div className="w-56">
      <StatTile
        label={String(v.label)}
        value={String(v.value)}
        subtext={opt(v.subtext)}
        unit={opt(v.unit)}
        size={v.size as 'sm' | 'md'}
        tone={opt<Tone>(v.tone)}
        muted={Boolean(v.muted)}
      />
    </div>
  ),
};
