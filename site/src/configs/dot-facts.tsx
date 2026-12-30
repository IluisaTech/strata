import { DotFacts, StatusTag } from '@iluisa/strata/kit';
import { type ConfiguratorConfig, type PropValues } from './types';

const FACTS = ['eu-west-1', '3 replicas', 'v1.4.2', 'deployed 4 min ago'];

const itemsOf = (v: PropValues) => (v.status === true ? [<StatusTag key="s" state="running" />, ...FACTS] : FACTS);
const itemsCode = (v: PropValues) => `[${[...(v.status === true ? ['<StatusTag key="s" state="running" />'] : []), ...FACTS.map((f) => `'${f}'`)].join(', ')}]`;

export const config: ConfiguratorConfig = {
  slug: 'dot-facts',
  tag: 'DotFacts',
  imports: "import { DotFacts, StatusTag } from '@iluisa/strata/kit';",
  controls: [
    { name: 'status', label: 'a leading status', kind: 'boolean', default: false, inCode: false },
    { name: 'wrap', kind: 'boolean', default: false },
  ],
  fixed: (v) => [`items={${itemsCode(v)}}`],
  render: (v) => (
    <div className="max-w-[16rem] text-small text-ink-muted">
      <DotFacts items={itemsOf(v)} wrap={v.wrap === true} />
    </div>
  ),
};
