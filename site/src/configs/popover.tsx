import { Button, Popover } from '@iluisa/strata/kit';
import { type ConfiguratorConfig } from './types';

const NOTE = 'Compute is billed per second while an instance runs.';
const CHILDREN = [
  '  {(close) => (',
  '    <div className="space-y-3">',
  `      <p className="text-sm text-ink">${NOTE}</p>`,
  '      <Button size="sm" onClick={close}>Done</Button>',
  '    </div>',
  '  )}',
].join('\n');

export const config: ConfiguratorConfig = {
  slug: 'popover',
  tag: 'Popover',
  imports: "import { Button, Popover } from '@iluisa/strata/kit';",
  controls: [
    { name: 'label', required: true, kind: 'text', default: 'How billing works' },
    { name: 'variant', kind: 'enum', options: ['secondary', 'ghost', 'link'], default: 'secondary' },
    { name: 'chevron', kind: 'boolean', default: false },
    { name: 'align', kind: 'enum', options: ['start', 'end'], default: 'start' },
  ],
  fixed: ['panelClassName="w-64 p-3"'],
  render: (v) => (
    <Popover
      panelClassName="w-64 p-3"
      label={String(v.label)}
      variant={v.variant as 'secondary' | 'ghost' | 'link'}
      chevron={v.chevron === true}
      align={v.align as 'start' | 'end'}
    >
      {(close) => (
        <div className="space-y-3">
          <p className="text-sm text-ink">{NOTE}</p>
          <Button size="sm" onClick={close}>Done</Button>
        </div>
      )}
    </Popover>
  ),
  wrap: (jsx) => jsx.replace(/\s*\/>$/, `>\n${CHILDREN}\n</Popover>`),
};
