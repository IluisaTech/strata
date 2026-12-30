import { Button, Tooltip } from '@iluisa/strata/kit';
import type { ConfiguratorConfig } from './types';

export const config: ConfiguratorConfig = {
  slug: 'tooltip',
  tag: 'Tooltip',
  imports: "import { Button, Tooltip } from '@iluisa/strata/kit';",
  controls: [
    { name: 'content', required: true, kind: 'text', default: 'Copies the address' },
    { name: 'side', kind: 'enum', options: ['bottom', 'top'], default: 'bottom' },
    { name: 'align', kind: 'enum', options: ['start', 'end'], default: 'start' },
  ],
  render: (v) => (
    <Tooltip content={String(v.content)} side={v.side as 'top' | 'bottom'} align={v.align as 'start' | 'end'}>
      <Button>Copy link</Button>
    </Tooltip>
  ),
  wrap: (jsx) => jsx.replace(/\s*\/>$/, '>\n  <Button>Copy link</Button>\n</Tooltip>'),
};
