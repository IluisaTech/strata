import { Button, StateMessage, type StateMessageKind } from '@iluisa/strata/kit';
import { opt, type ConfiguratorConfig } from './types';

export const config: ConfiguratorConfig = {
  slug: 'state-message',
  tag: 'StateMessage',
  imports: "import { Button, StateMessage } from '@iluisa/strata/kit';",
  controls: [
    { name: 'kind', required: true, kind: 'enum', options: ['empty', 'empty-filtered', 'denied', 'unconfigured', 'off'], default: 'empty' },
    { name: 'what', kind: 'text', default: 'No buckets yet.' },
    { name: 'why', kind: 'text', default: 'Buckets hold the objects this organization stores.' },
    { name: 'compact', kind: 'boolean', default: false },
    { name: 'withAction', label: 'action', kind: 'boolean', default: true, inCode: false },
  ],
  fixed: (v) => (v.withAction === true ? ['action={createButton}'] : []),
  wrap: (jsx, v) => {
    const el = jsx.split('\n').map((l) => `    ${l}`).join('\n');
    const button = v.withAction === true ? '  const createButton = <Button variant="primary" size="sm">Create bucket</Button>;\n' : '';
    return `export default function Buckets() {\n${button}  return (\n${el}\n  );\n}`;
  },
  render: (v) => (
    <div className="w-full max-w-md">
      <StateMessage
        kind={v.kind as StateMessageKind}
        what={opt(v.what)}
        why={opt(v.why)}
        compact={v.compact === true}
        action={v.withAction === true ? <Button variant="primary" size="sm">Create bucket</Button> : undefined}
      />
    </div>
  ),
};
