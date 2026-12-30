import { Button, Section, type SectionWeight } from '@iluisa/strata/kit';
import { opt, stateExtras, stateOf, type ConfiguratorConfig } from './types';

const extras = (v: string | boolean | undefined) => stateExtras(v, 'members', 'Invite someone');

export const config: ConfiguratorConfig = {
  slug: 'section',
  tag: 'Section',
  imports: "import { Button, Section, StateMessage } from '@iluisa/strata/kit';",
  controls: [
    { name: 'title', required: true, kind: 'text', default: 'Members' },
    { name: 'description', kind: 'text', default: 'People who can open this project.' },
    { name: 'weight', kind: 'enum', options: ['page-section', 'group', 'legend'], default: 'page-section' },
    { name: 'state', kind: 'enum', options: ['ready', 'loading', 'refreshing', 'stale', 'empty', 'error', 'denied'], default: 'ready', componentDefault: 'ready' },
    { name: 'actions', label: 'actions (a button)', kind: 'boolean', default: true, inCode: false },
    { name: 'children', label: 'body', kind: 'text', default: 'Ada Lovelace, Grace Hopper and Lee Wong.', children: true },
  ],
  fixed: (v) => [...(v.actions ? ['actions={<Button size="sm">Invite</Button>}'] : []), ...extras(v.state).attrs],
  render: (v) => (
    <div className="w-full max-w-2xl">
      <Section
        title={String(v.title)}
        description={opt(v.description)}
        weight={v.weight as SectionWeight}
        state={stateOf(v.state)}
        {...extras(v.state).props}
        actions={v.actions ? <Button size="sm">Invite</Button> : undefined}
      >
        {String(v.children)}
      </Section>
    </div>
  ),
};
