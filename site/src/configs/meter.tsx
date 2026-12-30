import { Meter } from '@iluisa/strata/kit';
import type { ConfiguratorConfig } from './types';

export const config: ConfiguratorConfig = {
  slug: 'meter',
  tag: 'Meter',
  imports: "import { Meter } from '@iluisa/strata/kit';",
  controls: [
    { name: 'label', required: true, kind: 'text', default: 'Memory' },
    { name: 'value', label: 'value (of 16)', kind: 'enum', options: ['2', '8', '13', '15'], default: '8', inCode: false },
    { name: 'warnAt', kind: 'enum', options: ['0.5', '0.8', '0.9'], default: '0.8', expr: true },
  ],
  fixed: (v) => [`value={${v.value}}`, 'max={16}', `valueText="${v.value}Gi of 16Gi"`],
  render: (v) => (
    <div className="w-72">
      <Meter label={String(v.label)} value={Number(v.value)} max={16} valueText={`${v.value}Gi of 16Gi`} warnAt={Number(v.warnAt)} />
    </div>
  ),
};
