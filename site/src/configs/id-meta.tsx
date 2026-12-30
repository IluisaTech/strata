import { IdMeta } from '@iluisa/strata/kit';
import type { ConfiguratorConfig } from './types';

export const config: ConfiguratorConfig = {
  slug: 'id-meta',
  tag: 'IdMeta',
  imports: "import { IdMeta } from '@iluisa/strata/kit';",
  controls: [
    { name: 'value', required: true, kind: 'text', default: '7f3c9a2e-41b8-4d0e-9c55-2a6e1f0b8d13' },
    { name: 'label', kind: 'text', default: 'Copy' },
    { name: 'wrap', kind: 'boolean', default: false },
  ],
  render: (v) => (
    <div className="w-64">
      <IdMeta value={String(v.value)} label={String(v.label)} wrap={Boolean(v.wrap)} />
    </div>
  ),
};
