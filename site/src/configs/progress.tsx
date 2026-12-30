import { Progress } from '@iluisa/strata/kit';
import { opt, UNSET, type ConfiguratorConfig } from './types';

export const config: ConfiguratorConfig = {
  slug: 'progress',
  tag: 'Progress',
  imports: "import { Progress } from '@iluisa/strata/kit';",
  controls: [
    { name: 'label', kind: 'text', default: 'Importing repository' },
    { name: 'value', kind: 'enum', options: [UNSET, '10', '42', '88', '100'], default: '42', expr: true },
    { name: 'shape', kind: 'enum', options: ['bar', 'spinner'], default: 'bar' },
    { name: 'eta', kind: 'text', default: 'about 2 min left' },
    { name: 'hideLabel', kind: 'boolean', default: false },
  ],
  render: (v) => (
    <div className="w-full max-w-sm">
      <Progress
        label={opt(v.label)}
        value={opt(v.value) === undefined ? undefined : Number(v.value)}
        shape={v.shape as 'bar' | 'spinner'}
        eta={opt(v.eta)}
        hideLabel={v.hideLabel === true}
      />
    </div>
  ),
};
