import { useState } from 'react';
import { Button, Modal } from '@iluisa/strata/kit';
import type { ConfiguratorConfig, PropValues } from './types';

function Preview({ v }: { v: PropValues }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>Open dialog</Button>
      <Modal open={open} title={String(v.title)} size={v.size as 'md' | 'lg' | 'xl'} onClose={() => setOpen(false)}>
        <p className="text-sm text-ink">{String(v.body)}</p>
      </Modal>
    </>
  );
}

export const config: ConfiguratorConfig = {
  slug: 'modal',
  tag: 'Modal',
  imports: "import { useState } from 'react';\nimport { Button, Modal } from '@iluisa/strata/kit';",
  controls: [
    { name: 'title', required: true, kind: 'text', default: 'New bucket' },
    { name: 'size', kind: 'enum', options: ['md', 'lg', 'xl'], default: 'md' },
    { name: 'body', label: 'body text', kind: 'text', default: 'Buckets hold objects for this organization.', inCode: false },
  ],
  fixed: ['open={open}', 'onClose={() => setOpen(false)}'],
  render: (v) => <Preview v={v} />,
  wrap: (jsx, v) => {
    const open = jsx.replace(/\s*\/>$/, '>');
    const body = String(v.body).replace(/[{}<>]/g, '');
    const element = `${open}\n  <p className="text-sm text-ink">${body}</p>\n</Modal>`;
    return [
      'export default function NewBucket() {',
      '  const [open, setOpen] = useState(false);',
      '  return (',
      '    <>',
      '      <Button onClick={() => setOpen(true)}>Open dialog</Button>',
      ...element.split('\n').map((l) => `      ${l}`),
      '    </>',
      '  );',
      '}',
    ].join('\n');
  },
};
