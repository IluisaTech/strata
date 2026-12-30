import { InlineError } from '@iluisa/strata/kit';
import type { ConfiguratorConfig } from './types';

export const config: ConfiguratorConfig = {
  slug: 'inline-error',
  tag: 'InlineError',
  imports: "import { InlineError } from '@iluisa/strata/kit';",
  controls: [
    { name: 'message', label: 'error message', kind: 'text', default: 'A bucket with that name already exists.', inCode: false },
    { name: 'retry', label: 'onRetry', kind: 'boolean', default: false, inCode: false },
  ],
  fixed: (v) => [
    `error={new Error(${JSON.stringify(String(v.message))})}`,
    ...(v.retry === true ? ['onRetry={() => {}}'] : []),
  ],
  render: (v) => (
    <div className="w-full max-w-md">
      <InlineError error={new Error(String(v.message))} onRetry={v.retry === true ? () => {} : undefined} />
    </div>
  ),
};
