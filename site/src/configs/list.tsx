import { List, type ListItem, type ListPreset } from '@iluisa/strata/kit';
import { UNSET, component, lit, opt, stateExtras, stateOf, type ConfiguratorConfig } from './types';

const extras = (v: string | boolean | undefined) => stateExtras(v, 'checks', 'Run the pipeline');

/** The one list the preview renders and the snippet prints. */
const ITEMS: ListItem[] = [
  { id: '1', title: 'Build', meta: '1 min 12 s', tone: 'success', check: 'passed', change: 'added', actor: 'Ada', at: '4 min ago' },
  { id: '2', title: 'Secret scan', meta: '1 finding', tone: 'danger', check: 'failed', change: 'changed', actor: 'Grace', at: '1 h ago' },
  { id: '3', title: 'Deploy to staging', meta: 'waiting on approval', tone: 'warning', check: 'waiting', change: 'removed', actor: 'Lee', at: 'yesterday' },
];

export const config: ConfiguratorConfig = {
  slug: 'list',
  tag: 'List',
  imports: "import { Button, List, StateMessage, type ListItem } from '@iluisa/strata/kit';",
  controls: [
    { name: 'label', required: true, kind: 'text', default: 'Pipeline' },
    { name: 'preset', kind: 'enum', options: [UNSET, 'attention', 'checks', 'diff', 'feed'], default: 'checks' },
    { name: 'state', kind: 'enum', options: ['ready', 'loading', 'refreshing', 'stale', 'empty', 'error', 'denied'], default: 'ready', componentDefault: 'ready' },
    { name: 'dense', kind: 'boolean', default: false },
  ],
  fixed: (v) => ['items={items}', ...extras(v.state).attrs],
  wrap: (jsx) => component('Pipeline', jsx, { before: [`const items: ListItem[] = ${lit(ITEMS)};`] }),
  render: (v) => (
    <div className="w-full max-w-md">
      <List label={String(v.label)} items={ITEMS} preset={opt<ListPreset>(v.preset)} state={stateOf(v.state)} {...extras(v.state).props} dense={v.dense === true} />
    </div>
  ),
};
