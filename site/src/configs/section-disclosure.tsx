import { KeyValue, KeyValues, SectionDisclosure } from '@iluisa/strata/kit';
import { type ConfiguratorConfig } from './types';

const CHILDREN = '  <KeyValues>\n    <KeyValue label="Runner">Shared runner</KeyValue>\n    <KeyValue label="Queue time">12 seconds</KeyValue>\n  </KeyValues>';

export const config: ConfiguratorConfig = {
  slug: 'section-disclosure',
  tag: 'SectionDisclosure',
  imports: "import { KeyValue, KeyValues, SectionDisclosure } from '@iluisa/strata/kit';",
  controls: [
    { name: 'title', required: true, kind: 'text', default: 'Build diagnostics' },
    { name: 'defaultOpen', kind: 'boolean', default: false },
    { name: 'hang', kind: 'boolean', default: false },
  ],
  render: (v) => (
    <div className="w-full max-w-md">
      <SectionDisclosure key={String(v.defaultOpen)} title={String(v.title)} defaultOpen={v.defaultOpen === true} hang={v.hang === true}>
        <KeyValues>
          <KeyValue label="Runner">Shared runner</KeyValue>
          <KeyValue label="Queue time">12 seconds</KeyValue>
        </KeyValues>
      </SectionDisclosure>
    </div>
  ),
  wrap: (jsx) => jsx.replace(/\s*\/>$/, `>\n${CHILDREN}\n</SectionDisclosure>`),
};
