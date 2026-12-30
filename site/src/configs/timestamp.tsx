import { Timestamp, type TimestampFormat } from '@iluisa/strata/kit';
import { UNSET, opt, type ConfiguratorConfig } from './types';

export const config: ConfiguratorConfig = {
  slug: 'timestamp',
  tag: 'Timestamp',
  imports: "import { Timestamp } from '@iluisa/strata/kit';",
  controls: [
    { name: 'format', kind: 'enum', options: ['relative', 'date', 'datetime', 'time'], default: 'relative' },
    { name: 'seconds', kind: 'boolean', default: false },
    { name: 'zone', kind: 'enum', options: [UNSET, 'UTC', 'Europe/Madrid'], default: UNSET },
  ],
  fixed: ['value="2026-06-15T10:27:00Z"'],
  render: (v) => <Timestamp value="2026-06-15T10:27:00Z" format={v.format as TimestampFormat} seconds={v.seconds === true} zone={opt(v.zone)} />,
};
