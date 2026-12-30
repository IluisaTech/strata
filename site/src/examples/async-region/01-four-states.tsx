import { useState } from 'react';
import { AsyncRegion, SegmentedControl, StateMessage } from '@iluisa/strata/kit';

type State = 'loading' | 'error' | 'empty' | 'data';

const RESOURCES: Record<State, { data: string[] | undefined; error: unknown; loading: boolean }> = {
  loading: { data: undefined, error: null, loading: true },
  error: { data: undefined, error: new Error('The users could not be read.'), loading: false },
  empty: { data: [], error: null, loading: false },
  data: { data: ['Ada Lovelace', 'Grace Hopper', 'Lee Wong'], error: null, loading: false },
};

export default function FourStates() {
  const [state, setState] = useState<State>('data');
  return (
    <div className="page-content-read space-y-4">
      <SegmentedControl
        label="Read state"
        value={state}
        onChange={setState}
        segments={[
          { value: 'loading', label: 'Loading' },
          { value: 'error', label: 'Error' },
          { value: 'empty', label: 'Empty' },
          { value: 'data', label: 'Data' },
        ]}
      />
      <AsyncRegion
        resource={RESOURCES[state]}
        onRetry={() => setState('data')}
        empty={<StateMessage kind="empty" compact what="No users yet" />}
      >
        {(users) => (
          <ul>
            {users.map((u) => (
              <li
                key={u}
                className="flex h-9 items-center border-b border-edge text-sm text-ink last:border-b-0"
              >
                {u}
              </li>
            ))}
          </ul>
        )}
      </AsyncRegion>
    </div>
  );
}
