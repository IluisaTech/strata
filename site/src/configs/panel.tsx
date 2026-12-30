import { Button, Panel, StatusTag } from '@iluisa/strata/kit';
import { opt, type ConfiguratorConfig } from './types';

export const config: ConfiguratorConfig = {
  slug: 'panel',
  tag: 'Panel',
  imports: "import { Button, Panel, StatusTag } from '@iluisa/strata/kit';",
  controls: [
    { name: 'title', kind: 'text', default: 'Run' },
    { name: 'status', kind: 'text', default: '' },
    { name: 'tag', label: 'tag (StatusTag)', kind: 'boolean', default: false, inCode: false },
    { name: 'actions', label: 'actions (a button)', kind: 'boolean', default: false, inCode: false },
    { name: 'children', label: 'body', kind: 'text', default: 'Running on 17 of 20 nodes.', children: true },
  ],
  fixed: (v) => [
    ...(v.tag ? ['tag={<StatusTag state="running" />}'] : []),
    ...(v.actions ? ['actions={<Button size="sm">Stop run</Button>}'] : []),
  ],
  render: (v) => (
    <Panel
      className="w-96"
      title={opt(v.title)}
      status={opt(v.status)}
      tag={v.tag ? <StatusTag state="running" /> : undefined}
      actions={v.actions ? <Button size="sm">Stop run</Button> : undefined}
    >
      {String(v.children)}
    </Panel>
  ),
};
