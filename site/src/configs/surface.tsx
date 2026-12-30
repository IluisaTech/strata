import { Button, Surface, type SurfaceFrame } from '@iluisa/strata/kit';
import { opt, stateExtras, stateOf, type ConfiguratorConfig } from './types';

const extras = (v: string | boolean | undefined) => stateExtras(v, 'replicas', 'Add a replica');

export const config: ConfiguratorConfig = {
  slug: 'surface',
  tag: 'Surface',
  imports: "import { Button, StateMessage, Surface } from '@iluisa/strata/kit';",
  controls: [
    { name: 'frame', kind: 'enum', options: ['bordered', 'sunken', 'none'], default: 'bordered' },
    { name: 'title', kind: 'text', default: 'Replicas' },
    { name: 'state', kind: 'enum', options: ['ready', 'loading', 'refreshing', 'stale', 'empty', 'error', 'denied'], default: 'ready', componentDefault: 'ready' },
    { name: 'selected', kind: 'boolean', default: false },
    { name: 'actions', label: 'actions (a button)', kind: 'boolean', default: false, inCode: false },
    { name: 'children', label: 'body', kind: 'text', default: '3 of 3 running in us-east.', children: true },
  ],
  fixed: (v) => [...(v.actions ? ['actions={<Button size="sm">Scale</Button>}'] : []), ...extras(v.state).attrs],
  render: (v) => (
    <Surface
      className="w-96"
      frame={v.frame as SurfaceFrame}
      title={opt(v.title)}
      state={stateOf(v.state)}
      {...extras(v.state).props}
      selected={v.selected === true}
      actions={v.actions ? <Button size="sm">Scale</Button> : undefined}
    >
      {String(v.children)}
    </Surface>
  ),
};
