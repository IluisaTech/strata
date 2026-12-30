import { CopyButton } from '@iluisa/strata/kit';
import { opt, type ConfiguratorConfig } from './types';

export const config: ConfiguratorConfig = {
  slug: 'copy-button',
  tag: 'CopyButton',
  imports: "import { CopyButton } from '@iluisa/strata/kit';",
  controls: [
    { name: 'value', required: true, kind: 'text', default: 'cl_7f3a92c1' },
    { name: 'what', kind: 'text', default: 'the cluster id' },
    { name: 'variant', kind: 'enum', options: ['icon', 'text'], default: 'icon' },
    { name: 'size', kind: 'enum', options: ['sm', 'md'], default: 'sm' },
    { name: 'label', kind: 'text', default: '' },
  ],
  // Beside the value it copies, as it sits in a page; the snippet carries the same line.
  render: (v) => (
    <span className="inline-flex items-center gap-1.5">
      <span className="font-mono text-sm text-ink">{String(v.value)}</span>
      <CopyButton value={String(v.value)} what={opt(v.what)} variant={v.variant as 'icon' | 'text'} size={v.size as 'sm' | 'md'} label={opt(v.label)} />
    </span>
  ),
  wrap: (jsx, v) => `<span className="inline-flex items-center gap-1.5">\n  <span className="font-mono text-sm text-ink">${String(v.value)}</span>\n${jsx.split('\n').map((l) => `  ${l}`).join('\n')}\n</span>`,
};
