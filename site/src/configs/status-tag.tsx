import { StatusTag } from '@iluisa/strata/kit';
import { opt, type ConfiguratorConfig } from './types';

type State = Parameters<typeof StatusTag>[0]['state'];

export const config: ConfiguratorConfig = {
  slug: 'status-tag',
  tag: 'StatusTag',
  imports: "import { StatusTag } from '@iluisa/strata/kit';",
  controls: [
    { name: 'state', required: true, kind: 'enum', options: ['ready', 'running', 'pending', 'deploying', 'joining', 'degraded', 'failed', 'disabled', 'queued', 'unknown'], default: 'ready' },
    { name: 'label', kind: 'text', default: '' },
    { name: 'spinning', kind: 'boolean', default: false },
    { name: 'hollow', kind: 'boolean', default: false },
    { name: 'inline', kind: 'boolean', default: false },
    { name: 'midSentence', kind: 'boolean', default: false, shownWhen: 'inline' },
  ],
  render: (v) => (
    <StatusTag
      state={v.state as State}
      label={opt(v.label)}
      spinning={v.spinning === true}
      hollow={v.hollow === true}
      inline={v.inline === true}
      midSentence={v.midSentence === true}
    />
  ),
};
