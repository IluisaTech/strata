import { AsyncRegion, StateMessage } from '@iluisa/strata/kit';
import { opt, type ConfiguratorConfig, type PropValues } from './types';

type ReadState = 'data' | 'loading' | 'error' | 'empty';

/** Each read state as the preview passes it and the snippet writes it. */
const RESOURCES: Record<ReadState, { value: { data: string[] | undefined; error: unknown; loading: boolean }; code: string }> = {
  data: {
    value: { data: ['Ada Lovelace', 'Grace Hopper', 'Lee Wong'], error: null, loading: false },
    code: "{ data: ['Ada Lovelace', 'Grace Hopper', 'Lee Wong'], error: null, loading: false }",
  },
  loading: { value: { data: undefined, error: null, loading: true }, code: '{ data: undefined as string[] | undefined, error: null, loading: true }' },
  error: {
    value: { data: undefined, error: new Error('The users could not be read.'), loading: false },
    code: "{ data: undefined as string[] | undefined, error: new Error('The users could not be read.'), loading: false }",
  },
  empty: { value: { data: [], error: null, loading: false }, code: '{ data: [] as string[], error: null, loading: false }' },
};
const resourceOf = (v: PropValues) => RESOURCES[v.read as ReadState];

const ROW = 'flex h-9 items-center border-b border-edge text-sm text-ink last:border-b-0';
const CHILDREN = [
  '{(users) => (',
  '  <ul>',
  '    {users.map((u) => (',
  `      <li key={u} className="${ROW}">`,
  '        {u}',
  '      </li>',
  '    ))}',
  '  </ul>',
  ')}',
].join('\n');

export const config: ConfiguratorConfig = {
  slug: 'async-region',
  tag: 'AsyncRegion',
  imports: "import { AsyncRegion, StateMessage } from '@iluisa/strata/kit';",
  controls: [
    { name: 'read', label: 'read state', kind: 'enum', options: ['data', 'loading', 'error', 'empty'], default: 'data', inCode: false },
    { name: 'label', kind: 'text', default: 'Users' },
  ],
  fixed: ['resource={resource}', 'onRetry={() => {}}', 'empty={<StateMessage kind="empty" compact what="No users yet" />}'],
  render: (v) => (
    <div className="w-full max-w-md">
      <AsyncRegion resource={resourceOf(v).value} onRetry={() => {}} empty={<StateMessage kind="empty" compact what="No users yet" />} label={opt(v.label)}>
        {(users) => (
          <ul>
            {users.map((u) => <li key={u} className={ROW}>{u}</li>)}
          </ul>
        )}
      </AsyncRegion>
    </div>
  ),
  wrap: (jsx, v) => [
    'export default function Users() {',
    `  const resource = ${resourceOf(v).code};`,
    '  return (',
    `${jsx.replace(/\s*\/>$/, `>\n${CHILDREN.split('\n').map((l) => `  ${l}`).join('\n')}\n</AsyncRegion>`)}`.split('\n').map((l) => `    ${l}`).join('\n'),
    '  );',
    '}',
  ].join('\n'),
};
