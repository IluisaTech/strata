import { Callout, type Tone } from '@iluisa/strata/kit';
import { opt, type ConfiguratorConfig } from './types';

export const config: ConfiguratorConfig = {
  slug: 'callout',
  tag: 'Callout',
  imports: "import { Callout } from '@iluisa/strata/kit';",
  controls: [
    { name: 'tone', kind: 'enum', options: ['neutral', 'info', 'success', 'warning', 'danger'], default: 'neutral' },
    { name: 'title', kind: 'text', default: '' },
    { name: 'dismissible', label: 'onDismiss', kind: 'boolean', default: false, inCode: false },
    { name: 'children', label: 'text', kind: 'text', default: 'Changes apply to new runs only.', children: true },
  ],
  fixed: (v) => (v.dismissible === true ? ['onDismiss={() => {}}'] : []),
  render: (v) => (
    <div className="w-full max-w-md">
      <Callout
        tone={v.tone as Tone}
        title={opt(v.title)}
        onDismiss={v.dismissible === true ? () => {} : undefined}
      >
        {String(v.children)}
      </Callout>
    </div>
  ),
};
