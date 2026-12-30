import { Stepper } from '@iluisa/strata/kit';
import type { ConfiguratorConfig } from './types';

const STEPS = [{ id: 'source', label: 'Source' }, { id: 'details', label: 'Details' }, { id: 'review', label: 'Review' }];

export const config: ConfiguratorConfig = {
  slug: 'stepper',
  tag: 'Stepper',
  imports: "import { Stepper } from '@iluisa/strata/kit';",
  controls: [
    { name: 'current', required: true, kind: 'enum', options: ['source', 'details', 'review'], default: 'details' },
    { name: 'variant', kind: 'enum', options: ['row', 'rail', 'segments'], default: 'row' },
  ],
  fixed: ['label="New environment"', "steps={[{ id: 'source', label: 'Source' }, { id: 'details', label: 'Details' }, { id: 'review', label: 'Review' }]}"],
  render: (v) => (
    <div className="w-[28rem]">
      <Stepper label="New environment" steps={STEPS} current={String(v.current)} variant={v.variant as 'row' | 'rail' | 'segments'} />
    </div>
  ),
};
