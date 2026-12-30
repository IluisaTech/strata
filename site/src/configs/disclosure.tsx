import { Disclosure } from '@iluisa/strata/kit';
import { type ConfiguratorConfig } from './types';

export const config: ConfiguratorConfig = {
  slug: 'disclosure',
  tag: 'Disclosure',
  imports: "import { Disclosure } from '@iluisa/strata/kit';",
  controls: [
    { name: 'summary', kind: 'text', default: 'How billing is counted', componentDefault: 'More about this' },
    { name: 'heading', kind: 'boolean', default: false, componentDefault: false },
    { name: 'defaultOpen', kind: 'boolean', default: false, componentDefault: false },
    { name: 'children', label: 'body', kind: 'text', default: 'Each replica is billed per minute while it runs.', children: true },
  ],
  render: (v) => (
    <div className="w-96" key={String(v.defaultOpen)}>
      <Disclosure summary={String(v.summary || 'More about this')} heading={v.heading === true} defaultOpen={v.defaultOpen === true}>
        {String(v.children)}
      </Disclosure>
    </div>
  ),
};
