import { KeyValue, KeyValues } from '@iluisa/strata/kit';
import { opt, UNSET, type ConfiguratorConfig } from './types';

const ROWS = [['Region', 'us-east'], ['Created', '12 Oct 2026'], ['Owner', 'Platform team'], ['Replicas', '3 of 3']] as const;

export const config: ConfiguratorConfig = {
  slug: 'key-values',
  tag: 'KeyValues',
  imports: "import { KeyValue, KeyValues } from '@iluisa/strata/kit';",
  controls: [
    { name: 'variant', kind: 'enum', options: [UNSET, 'grid', 'rows'], default: UNSET },
  ],
  render: (v) => (
    <div className="w-[28rem]">
      <KeyValues variant={opt<'rows' | 'grid'>(v.variant)}>
        {ROWS.map(([k, val]) => <KeyValue key={k} label={k}>{val}</KeyValue>)}
      </KeyValues>
    </div>
  ),
  // The element is generated self-closing; the facts go in as children.
  wrap: (jsx) => jsx.replace(/\s*\/>$/, `>\n${ROWS.map(([k, val]) => `  <KeyValue label="${k}">${val}</KeyValue>`).join('\n')}\n</KeyValues>`),
};
