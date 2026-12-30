import { UnitGrid, type Unit } from '@iluisa/strata/kit';
import { type ConfiguratorConfig } from './types';

// The demo data, written into the snippet as the same consts.
const rack: Unit[] = Array.from({ length: 16 }, (_, i) => ({
  id: `n${i + 1}`,
  label: String(i + 1),
  name: `Node ${i + 1}`,
  state: i === 6 ? 'failed' : i === 4 ? 'checking' : i < 12 ? 'ready' : i === 12 ? 'empty' : 'other',
}));
const DATA = `const rack: Unit[] = Array.from({ length: 16 }, (_, i) => ({
  id: \`n\${i + 1}\`,
  label: String(i + 1),
  name: \`Node \${i + 1}\`,
  state: i === 6 ? 'failed' : i === 4 ? 'checking' : i < 12 ? 'ready' : i === 12 ? 'empty' : 'other',
}));`;

export const config: ConfiguratorConfig = {
  slug: 'unit-grid',
  tag: 'UnitGrid',
  imports: "import { UnitGrid, type Unit } from '@iluisa/strata/kit';",
  controls: [
    { name: 'label', required: true, kind: 'text', default: 'Rack 12' },
    { name: 'size', kind: 'enum', options: ['strip', 'cell'], default: 'cell' },
    { name: 'legend', kind: 'boolean', default: true },
  ],
  fixed: ['units={rack}'],
  render: (v) => (
    <div className="w-[28rem]">
      <UnitGrid units={rack} label={String(v.label)} size={v.size as 'strip' | 'cell'} legend={v.legend === true} />
    </div>
  ),
  wrap: (jsx) => `${DATA}\n\nexport default function Rack() {\n  return (\n${jsx.split('\n').map((l) => `    ${l}`).join('\n')}\n  );\n}`,
};
