import { Kbd, type KbdProps } from '@iluisa/strata/kit';
import { UNSET, opt, type ConfiguratorConfig } from './types';

export const config: ConfiguratorConfig = {
  slug: 'kbd',
  tag: 'Kbd',
  imports: "import { Kbd } from '@iluisa/strata/kit';",
  controls: [
    { name: 'keys', kind: 'text', default: 'mod+k', required: true },
    { name: 'platform', kind: 'enum', options: [UNSET, 'mac', 'other'], default: UNSET },
  ],
  render: (v) => <Kbd keys={String(v.keys)} platform={opt<NonNullable<KbdProps['platform']>>(v.platform)} />,
};
