import { Skeleton } from '@iluisa/strata/kit';
import type { ConfiguratorConfig } from './types';

export const config: ConfiguratorConfig = {
  slug: 'skeleton',
  tag: 'Skeleton',
  imports: "import { Skeleton } from '@iluisa/strata/kit';",
  controls: [
    { name: 'rows', kind: 'enum', options: ['1', '3', '5', '8'], default: '5', expr: true },
  ],
  render: (v) => (
    <div className="w-full max-w-md">
      <Skeleton rows={Number(v.rows)} />
    </div>
  ),
};
