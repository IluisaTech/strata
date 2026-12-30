import { Button, SectionTitle } from '@iluisa/strata/kit';
import { opt, type ConfiguratorConfig } from './types';

export const config: ConfiguratorConfig = {
  slug: 'section-title',
  tag: 'SectionTitle',
  imports: "import { Button, SectionTitle } from '@iluisa/strata/kit';",
  controls: [
    { name: 'title', required: true, kind: 'text', default: 'Branch protection' },
    { name: 'description', kind: 'text', default: '' },
    { name: 'action', label: 'action (a button)', kind: 'boolean', default: false, inCode: false },
  ],
  fixed: (v) => (v.action ? ['action={<Button size="sm">Add rule</Button>}'] : []),
  render: (v) => (
    <div className="w-full max-w-2xl">
      <SectionTitle
        title={String(v.title)}
        description={opt(v.description)}
        action={v.action ? <Button size="sm">Add rule</Button> : undefined}
      />
    </div>
  ),
};
