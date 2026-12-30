import { Button, EmptyState } from '@iluisa/strata/kit';
import { opt, type ConfiguratorConfig } from './types';

export const config: ConfiguratorConfig = {
  slug: 'empty-state',
  tag: 'EmptyState',
  imports: "import { Button, EmptyState } from '@iluisa/strata/kit';",
  controls: [
    { name: 'message', required: true, kind: 'text', default: 'No repositories yet.' },
    { name: 'hint', kind: 'text', default: 'A repository is where code lives.' },
    { name: 'compact', kind: 'boolean', default: false },
    { name: 'withAction', label: 'action', kind: 'boolean', default: true, inCode: false },
  ],
  fixed: (v) => (v.withAction === true ? ['action={createButton}'] : []),
  wrap: (jsx, v) => {
    const el = jsx.split('\n').map((l) => `    ${l}`).join('\n');
    const button = v.withAction === true
      ? '  const createButton = <Button variant="primary" size="sm">Create repository</Button>;\n'
      : '';
    return `export default function Repositories() {\n${button}  return (\n${el}\n  );\n}`;
  },
  render: (v) => (
    <div className="w-full max-w-md">
      <EmptyState
        message={String(v.message)}
        hint={opt(v.hint)}
        compact={v.compact === true}
        action={v.withAction === true ? <Button variant="primary" size="sm">Create repository</Button> : undefined}
      />
    </div>
  ),
};
