import { useState } from 'react';
import { SectionBand, Surface, type SectionNavItem } from '@iluisa/strata/kit';
import { component, lit, type ConfiguratorConfig, type PropValues } from './types';

/** The one list the preview renders and the snippet prints. */
const ITEMS: SectionNavItem[] = [
  { id: 'general', label: 'General', group: 'Organization' },
  { id: 'members', label: 'Members', group: 'Organization' },
  { id: 'keys', label: 'Access keys', group: 'Security' },
];

function Preview({ v }: { v: PropValues }) {
  const [section, setSection] = useState('members');
  return (
    <Surface flush className="flex h-64 w-full overflow-hidden">
      <SectionBand
        basePath="/settings"
        items={ITEMS}
        active={section}
        onSectionChange={setSection}
        title={String(v.title)}
        navLabel={String(v.navLabel)}
        hideBand={v.hideBand === true}
      >
        <div className="p-4 text-sm text-ink-muted">The {section} section.</div>
      </SectionBand>
    </Surface>
  );
}

export const config: ConfiguratorConfig = {
  slug: 'section-band',
  tag: 'SectionBand',
  imports: "import { useState } from 'react';\nimport { SectionBand, Surface, type SectionNavItem } from '@iluisa/strata/kit';",
  controls: [
    { name: 'title', required: true, kind: 'text', default: 'Organization' },
    { name: 'navLabel', required: true, kind: 'text', default: 'Manage' },
    { name: 'hideBand', kind: 'boolean', default: false },
  ],
  fixed: ['basePath="/settings"', 'items={items}', 'active={section}', 'onSectionChange={setSection}'],
  render: (v) => <Preview v={v} />,
  wrap: (jsx) => {
    const band = jsx.replace(/\s*\/>$/, '>\n  <div className="p-4 text-sm text-ink-muted">The {section} section.</div>\n</SectionBand>');
    return component('Settings', `<Surface flush className="flex h-64 overflow-hidden">\n${band.split('\n').map((l) => `  ${l}`).join('\n')}\n</Surface>`, {
      before: [`const items: SectionNavItem[] = ${lit(ITEMS)};`],
      hooks: ["const [section, setSection] = useState('members');"],
    });
  },
};
