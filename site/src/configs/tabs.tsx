import { useState } from 'react';
import { TabPanel, Tabs } from '@iluisa/strata/kit';
import type { ConfiguratorConfig, PropValues } from './types';

/** Each tab's panel: a tab row with no panels is navigation, and that is a different pattern. */
const PANELS = [['code', 'The files.'], ['pulls', 'Three open.'], ['runs', 'The last run passed.']] as const;

function Preview({ v }: { v: PropValues }) {
  const [tab, setTab] = useState('code');
  return (
    <div className="w-96">
      <Tabs
        label="Repository"
        value={tab}
        onChange={setTab}
        size={v.size as 'sm' | 'md'}
        rule={v.rule === true}
        idPrefix="repository"
        tabs={[{ value: 'code', label: 'Code' }, { value: 'pulls', label: 'Pull requests', count: 3 }, { value: 'runs', label: 'Runs' }]}
      />
      {PANELS.map(([value, text]) => (
        <TabPanel key={value} value={value} active={tab} idPrefix="repository" className="pt-3 text-sm text-ink-muted">{text}</TabPanel>
      ))}
    </div>
  );
}

export const config: ConfiguratorConfig = {
  slug: 'tabs',
  tag: 'Tabs',
  imports: "import { useState } from 'react';\nimport { TabPanel, Tabs } from '@iluisa/strata/kit';",
  controls: [
    { name: 'size', kind: 'enum', options: ['sm', 'md'], default: 'md' },
    { name: 'rule', kind: 'boolean', default: false },
  ],
  fixed: [
    'label="Repository"',
    'value={tab}',
    'onChange={setTab}',
    'idPrefix="repository"',
    "tabs={[\n    { value: 'code', label: 'Code' },\n    { value: 'pulls', label: 'Pull requests', count: 3 },\n    { value: 'runs', label: 'Runs' },\n  ]}",
  ],
  wrap: (jsx) => `export default function Example() {\n  const [tab, setTab] = useState('code');\n  return (\n    <>\n${[...jsx.split('\n'), ...PANELS.map(([value, text]) => `<TabPanel value="${value}" active={tab} idPrefix="repository" className="pt-3 text-sm text-ink-muted">${text}</TabPanel>`)].map((l) => `      ${l}`).join('\n')}\n    </>\n  );\n}`,
  render: (v) => <Preview v={v} />,
};
