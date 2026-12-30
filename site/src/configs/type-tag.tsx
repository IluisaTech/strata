import { TypeTag } from '@iluisa/strata/kit';
import { opt, type ConfiguratorConfig } from './types';

export const config: ConfiguratorConfig = {
  slug: 'type-tag',
  tag: 'TypeTag',
  imports: "import { TypeTag } from '@iluisa/strata/kit';",
  controls: [
    { name: 'title', kind: 'text', default: '' },
    { name: 'children', label: 'text', kind: 'text', default: 'repository', children: true },
  ],
  render: (v) => <TypeTag title={opt(v.title)}>{String(v.children)}</TypeTag>,
};
