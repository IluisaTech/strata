import { Button, PageHeading } from '@iluisa/strata/kit';
import { opt, type ConfiguratorConfig } from './types';

export const config: ConfiguratorConfig = {
  slug: 'page-heading',
  tag: 'PageHeading',
  imports: "import { Button, PageHeading } from '@iluisa/strata/kit';",
  controls: [
    { name: 'title', required: true, kind: 'text', default: 'Buckets' },
    { name: 'description', kind: 'text', default: 'Object storage for this organization.' },
    { name: 'action', label: 'action (primary button)', kind: 'boolean', default: false, inCode: false },
  ],
  fixed: (v) => (v.action ? ['action={<Button variant="primary">New bucket</Button>}'] : []),
  render: (v) => (
    <div className="w-full">
      <PageHeading
        title={String(v.title)}
        description={opt(v.description)}
        as="h2"
        action={v.action ? <Button variant="primary">New bucket</Button> : undefined}
      />
    </div>
  ),
};
