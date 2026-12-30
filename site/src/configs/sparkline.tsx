import { Sparkline } from '@iluisa/strata/kit';
import { UNSET, opt, type ConfiguratorConfig } from './types';

// The demo data, written into the snippet as the same consts.
const checkpoints = [1, 2, 3, 4, 5, 6, 7, 8, 9];
const scores = [14.2, 18.5, 21.0, 23.8, 25.6, 27.1, 28.9, 30.2, 31.4];
const DATA = `const checkpoints = [1, 2, 3, 4, 5, 6, 7, 8, 9];
const scores = [14.2, 18.5, 21.0, 23.8, 25.6, 27.1, 28.9, 30.2, 31.4];`;

export const config: ConfiguratorConfig = {
  slug: 'sparkline',
  tag: 'Sparkline',
  imports: "import { Sparkline } from '@iluisa/strata/kit';",
  controls: [
    { name: 'title', required: true, kind: 'text', default: 'Score by checkpoint' },
    { name: 'layout', kind: 'enum', options: [UNSET, 'row', 'stack'], default: 'row' },
    { name: 'last', kind: 'boolean', default: true },
    { name: 'points', kind: 'boolean', default: false },
  ],
  fixed: ['x={checkpoints}', 'xKind="linear"', 'values={scores}'],
  render: (v) => (
    <div className="w-72">
      <Sparkline
        title={String(v.title)}
        x={checkpoints}
        xKind="linear"
        values={scores}
        layout={opt<'row' | 'stack'>(v.layout)}
        last={v.last === true}
        points={v.points === true}
      />
    </div>
  ),
  wrap: (jsx) => `${DATA}\n\nexport default function Scores() {\n  return (\n${jsx.split('\n').map((l) => `    ${l}`).join('\n')}\n  );\n}`,
};
