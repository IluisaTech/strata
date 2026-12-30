import { List, PageHeading, PageShell } from '@iluisa/strata/kit';
import { opt, type ConfiguratorConfig } from './types';

// A page, not a sentence about one: its heading and the content it is for.
const USERS = [{ id: '1', title: 'ada@example.com', meta: 'Owner' }, { id: '2', title: 'grace@example.com', meta: 'Admin' }];
const CHILDREN = `  <PageHeading title="Users" description="Everyone who can sign in." />\n  <List\n    label="Users"\n    items={[\n      { id: '1', title: 'ada@example.com', meta: 'Owner' },\n      { id: '2', title: 'grace@example.com', meta: 'Admin' },\n    ]}\n  />`;

export const config: ConfiguratorConfig = {
  slug: 'page-shell',
  tag: 'PageShell',
  imports: "import { List, PageHeading, PageShell } from '@iluisa/strata/kit';",
  controls: [
    { name: 'label', kind: 'text', default: 'Users page' },
    { name: 'srTitle', kind: 'text', default: '' },
  ],
  fixed: ['className="space-y-4"'],
  render: (v) => (
    <PageShell className="space-y-4" label={opt(v.label)} srTitle={opt(v.srTitle)}>
      <PageHeading title="Users" description="Everyone who can sign in." />
      <List label="Users" items={USERS} />
    </PageShell>
  ),
  wrap: (jsx) => jsx.replace(/\s*\/>$/, `>\n${CHILDREN}\n</PageShell>`),
};
