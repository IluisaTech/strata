import { ErrorState } from '@iluisa/strata/kit';
import { opt, type ConfiguratorConfig } from './types';

export const config: ConfiguratorConfig = {
  slug: 'error-state',
  tag: 'ErrorState',
  imports: "import { ErrorState } from '@iluisa/strata/kit';",
  controls: [
    { name: 'message', label: 'error message', kind: 'text', default: 'The bucket could not be read: permission denied.', inCode: false },
    { name: 'lead', kind: 'text', default: '' },
    { name: 'retry', label: 'onRetry', kind: 'boolean', default: true, inCode: false },
    { name: 'framed', kind: 'boolean', default: false },
  ],
  fixed: (v) => [
    `error={new Error(${JSON.stringify(String(v.message))})}`,
    ...(v.retry === true ? ['onRetry={() => {}}'] : []),
  ],
  render: (v) => (
    <div className="w-full max-w-md">
      <ErrorState
        error={new Error(String(v.message))}
        lead={opt(v.lead)}
        framed={v.framed === true}
        onRetry={v.retry === true ? () => {} : undefined}
      />
    </div>
  ),
};
