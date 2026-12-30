import { CommandBlock } from '@iluisa/strata/kit';
import { opt, type ConfiguratorConfig } from './types';

export const config: ConfiguratorConfig = {
  slug: 'command-block',
  tag: 'CommandBlock',
  imports: "import { CommandBlock } from '@iluisa/strata/kit';",
  controls: [
    { name: 'command', required: true, kind: 'text', default: 'acme login --org payments' },
    { name: 'label', kind: 'text', default: 'Run this in a terminal' },
    { name: 'note', kind: 'text', default: '' },
    { name: 'copyLabel', kind: 'text', default: 'Copy command' },
    { name: 'copy', kind: 'boolean', default: true },
    { name: 'wrap', kind: 'boolean', default: true },
  ],
  render: (v) => (
    <div className="w-[28rem]">
      <CommandBlock
        command={String(v.command)}
        label={opt(v.label)}
        note={opt(v.note)}
        copyLabel={String(v.copyLabel)}
        copy={Boolean(v.copy)}
        wrap={Boolean(v.wrap)}
      />
    </div>
  ),
};
