import { useState } from 'react';
import { Button, Drawer, Field, Input } from '@iluisa/strata/kit';
import { component, opt, type ConfiguratorConfig, type PropValues } from './types';

function Preview({ v }: { v: PropValues }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>Edit variables</Button>
      <Drawer
        open={open}
        onClose={() => setOpen(false)}
        footer={(
          <>
            <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
            <Button variant="primary" onClick={() => setOpen(false)}>Save</Button>
          </>
        )}
        title={String(v.title)}
        description={opt(v.description)}
        side={v.side as 'right' | 'left'}
        size={v.size as 'md' | 'lg' | 'xl'}
      >
        <div className="space-y-4">
          <Field label="LOG_LEVEL"><Input defaultValue="info" /></Field>
          <Field label="REGION"><Input defaultValue="us-east" /></Field>
        </div>
      </Drawer>
    </>
  );
}

const FOOTER = [
  'footer={(',
  '  <>',
  '    <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>',
  '    <Button variant="primary" onClick={() => setOpen(false)}>Save</Button>',
  '  </>',
  ')}',
].join('\n  ');
const BODY = [
  '  <div className="space-y-4">',
  '    <Field label="LOG_LEVEL"><Input defaultValue="info" /></Field>',
  '    <Field label="REGION"><Input defaultValue="us-east" /></Field>',
  '  </div>',
].join('\n');

export const config: ConfiguratorConfig = {
  slug: 'drawer',
  tag: 'Drawer',
  imports: "import { useState } from 'react';\nimport { Button, Drawer, Field, Input } from '@iluisa/strata/kit';",
  controls: [
    { name: 'title', required: true, kind: 'text', default: 'Environment variables' },
    { name: 'description', kind: 'text', default: 'Changes apply on the next deploy.' },
    { name: 'side', kind: 'enum', options: ['right', 'left'], default: 'right' },
    { name: 'size', kind: 'enum', options: ['md', 'lg', 'xl'], default: 'md' },
  ],
  fixed: ['open={open}', 'onClose={() => setOpen(false)}', FOOTER],
  render: (v) => <Preview v={v} />,
  wrap: (jsx) => {
    const drawer = jsx.replace(/\s*\/>$/, `>\n${BODY}\n</Drawer>`);
    return component('EditVariables', `<>\n  <Button onClick={() => setOpen(true)}>Edit variables</Button>\n${drawer.split('\n').map((l) => `  ${l}`).join('\n')}\n</>`, {
      hooks: ['const [open, setOpen] = useState(false);'],
    });
  },
};
