import { useState } from 'react';
import { Button, SidePanel } from '@iluisa/strata/kit';
import { opt, type ConfiguratorConfig, type PropValues } from './types';

function Preview({ v }: { v: PropValues }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>Open drawer</Button>
      <SidePanel
        open={open}
        title={String(v.title)}
        description={opt(v.description)}
        width={v.width as 'md' | 'lg' | 'xl'}
        onClose={() => setOpen(false)}
      >
        <p className="text-sm text-ink">The connection's settings go here.</p>
      </SidePanel>
    </>
  );
}

export const config: ConfiguratorConfig = {
  slug: 'side-panel',
  tag: 'SidePanel',
  imports: "import { useState } from 'react';\nimport { Button, SidePanel } from '@iluisa/strata/kit';",
  controls: [
    { name: 'title', required: true, kind: 'text', default: 'Edit connection' },
    { name: 'description', kind: 'text', default: '' },
    { name: 'width', kind: 'enum', options: ['md', 'lg', 'xl'], default: 'md' },
  ],
  fixed: ['open={open}', 'onClose={() => setOpen(false)}'],
  render: (v) => <Preview v={v} />,
  wrap: (jsx) => {
    const element = `${jsx.replace(/\s*\/>$/, '>')}\n  <p className="text-sm text-ink">The connection's settings go here.</p>\n</SidePanel>`;
    return [
      'export default function EditConnection() {',
      '  const [open, setOpen] = useState(false);',
      '  return (',
      '    <>',
      '      <Button onClick={() => setOpen(true)}>Open drawer</Button>',
      ...element.split('\n').map((l) => `      ${l}`),
      '    </>',
      '  );',
      '}',
    ].join('\n');
  },
};
