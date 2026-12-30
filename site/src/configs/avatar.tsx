import { Avatar, type AvatarSize } from '@iluisa/strata/kit';
import type { ConfiguratorConfig } from './types';

export const config: ConfiguratorConfig = {
  slug: 'avatar',
  tag: 'Avatar',
  imports: "import { Avatar } from '@iluisa/strata/kit';",
  controls: [
    { name: 'size', kind: 'enum', options: ['xs', 'sm', 'md', 'lg', 'xl'], default: 'md' },
    { name: 'labelled', kind: 'boolean', default: false },
  ],
  fixed: ["person={{ id: 'u-41', name: 'Lee Wong' }}"],
  render: (v) => <Avatar person={{ id: 'u-41', name: 'Lee Wong' }} size={v.size as AvatarSize} labelled={v.labelled === true} />,
};
