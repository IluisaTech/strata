import { NotAvailable } from '@iluisa/strata/kit';
import { opt, type ConfiguratorConfig } from './types';

export const config: ConfiguratorConfig = {
  slug: 'not-available',
  tag: 'NotAvailable',
  imports: "import { NotAvailable } from '@iluisa/strata/kit';",
  controls: [
    { name: 'feature', kind: 'text', default: 'Health' },
    { name: 'canAct', kind: 'boolean', default: false },
    { name: 'compact', kind: 'boolean', default: false },
  ],
  fixed: ['gate={gate}'],
  wrap: (jsx) => [
    "const gate = {",
    "  reason: 'Health needs a compute connection.',",
    "  needs: [{ what: 'A compute connection', who: 'platform admin', where: '/settings/compute' }],",
    "};",
    '',
    'export default function Health() {',
    `  return ${jsx.split('\n').join('\n  ')};`,
    '}',
  ].join('\n'),
  render: (v) => (
    <div className="w-full max-w-md">
      <NotAvailable
        feature={opt(v.feature)}
        canAct={v.canAct === true}
        compact={v.compact === true}
        gate={{ reason: 'Health needs a compute connection.', needs: [{ what: 'A compute connection', who: 'platform admin', where: '/settings/compute' }] }}
      />
    </div>
  ),
};
